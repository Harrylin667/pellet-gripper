"""Build and check the nine Z-up calibration parts in millimetres."""
from collections import defaultdict
from itertools import product
import json
import math
from pathlib import Path
import struct
import sys

import cadquery as cq

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parents[1]))
from scoops import check_mesh  # oriented edges and signed volume from binary STL

DENSITY_KG_M3 = 1600
HEIGHT = 16
WIDTHS = (16, 20, 24)
SHAPES = ("box", "cylinder", "hex")


def design(shape, width):
    plane = cq.Workplane("XY")
    if shape == "box":
        depth = 16
        area = width * depth
        profile = plane.rect(width, depth)
    elif shape == "cylinder":
        depth = width
        area = math.pi * (width / 2) ** 2
        profile = plane.circle(width / 2)
    elif shape == "hex":
        # The side faces at X = ±width/2 have normals parallel to X.
        depth = 2 * width / math.sqrt(3)
        area = math.sqrt(3) * width ** 2 / 2
        profile = plane.polyline([(width / 2, depth / 4), (0, depth / 2),
                                  (-width / 2, depth / 4), (-width / 2, -depth / 4),
                                  (0, -depth / 2), (width / 2, -depth / 4)]).close()
    else:
        raise ValueError(shape)
    part = profile.extrude(HEIGHT).val()
    volume = area * HEIGHT
    assert part.isValid() and len(part.Solids()) == 1
    assert math.isclose(part.Volume(), volume, abs_tol=1e-6)
    assert (part.Center() - cq.Vector(0, 0, HEIGHT / 2)).Length < 1e-7
    return part, depth, volume


def validate(path, shape, width, depth, volume):
    triangle_count = check_mesh(path, volume)
    graph = defaultdict(set)
    signed_volume = 0.0
    for face in struct.iter_unpack("<12fH", path.read_bytes()[84:]):
        triangle = (face[3:6], face[6:9], face[9:12])
        for a, b in zip(triangle, triangle[1:] + triangle[:1]):
            graph[a].add(b)
        a, b, c = map(cq.Vector, triangle)
        normal = (b - a).cross(c - a)
        assert normal.Length > 1e-9
        assert normal.dot(a - cq.Vector(0, 0, HEIGHT / 2)) > 0
        signed_volume += a.dot(b.cross(c)) / 6

    # Check a single connected, closed triangulated shell with Euler number 2.
    remaining = set(graph)
    stack = [remaining.pop()]
    while stack:
        neighbours = graph[stack.pop()] & remaining
        stack.extend(neighbours)
        remaining.difference_update(neighbours)
    assert not remaining
    assert len(graph) - sum(map(len, graph.values())) // 2 + triangle_count == 2
    assert math.isclose(signed_volume, volume, rel_tol=1e-4)

    nominal = ((-width / 2, width / 2), (-depth / 2, depth / 2), (0, HEIGHT))
    dimensions = []
    for n, (low, high) in enumerate(nominal):
        coords = [v[n] for v in graph]
        assert abs(min(coords) - low) < 1e-5 and abs(max(coords) - high) < 1e-5
        dimensions.append(round(max(coords) - min(coords), 6))

    data = dict(
        shape=shape, width_mm=width, stl_xyz_mm=dimensions,
        nominal_volume_mm3=round(volume, 6), stl_volume_mm3=round(signed_volume, 6),
        relative_volume_error=round(abs(signed_volume / volume - 1), 9),
        simulation_mass_g=round(volume * DENSITY_KG_M3 / 1e6, 5),
        triangles=triangle_count, closed_oriented_shell=True,
    )
    ring = {(x, y) for x, y, z in graph if z == 0}
    if shape == "hex":
        assert len(ring) == 6
        for s in (-1, 1):
            assert sum(x == s * width / 2 for x, _ in ring) == 2
            assert any(x == 0 and abs(y - s * depth / 2) < 1e-5 for x, y in ring)
    if shape == "cylinder":
        # Measure the actual chordal deficit of the STL, including float rounding.
        radius = width / 2
        assert all(abs(math.hypot(x, y) - radius) < 1e-5 for x, y, _ in graph)
        assert ring == {(x, y) for x, y, z in graph if z == HEIGHT}
        perimeter = sorted(ring, key=lambda pt: math.atan2(pt[1], pt[0]))
        errors = []
        for (x, y), (u, v) in zip(perimeter, perimeter[1:] + perimeter[:1]):
            distance = abs(x * v - y * u) / math.hypot(x - u, y - v)
            errors.append(abs(radius - distance))
        assert max(errors) < .01
        data.update(segments=len(ring), max_chord_error_mm=round(max(errors), 8))
    return data


def main():
    files = {}
    for shape, width in product(SHAPES, WIDTHS):
        solid, depth, volume = design(shape, width)
        stl = ROOT / f"{shape}-{width}.stl"
        # About one degree per chord, with quadrantal vertices in the pinned exporter.
        assert solid.exportStl(str(stl), tolerance=.005,
                               angularTolerance=4 * math.pi / 359.5, relative=False)
        files[stl.name] = validate(stl, shape, width, depth, volume)
        print(stl.name, files[stl.name]["stl_xyz_mm"], files[stl.name]["triangles"], "PASS")
    report = dict(units="mm", up="Z", base_z_mm=0, centre_xy_mm=[0, 0],
                  simulation_density_kg_m3=DENSITY_KG_M3, files=files)
    (ROOT / "check.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
