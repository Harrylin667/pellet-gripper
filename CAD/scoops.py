"""Editable study geometry, in mm. Run from any directory with Python 3.12.

The held items are the two printed scoops only. All dimensions are assumptions.
Y points up. Z points towards the free ends. +X is right in the front view.
"""
from collections import Counter
from dataclasses import asdict, dataclass, replace
import json
import math
from pathlib import Path
import struct

import cadquery as cq

ROOT = Path(__file__).resolve().parent


@dataclass(frozen=True)
class Design:
    gap: float = 5.4
    width: float = 16
    length: float = 56
    guard: float = 10
    wall: float = 1.6
    back: float = 16
    floor: float = 1.2
    lip: float = 3.0
    start_z: float = 12
    pad_w: float = 5
    pad_l: float = 14
    pad_h: float = 3
    bore: float = 2.2
    holes_z: tuple[float, float] = (30, 36)
    pivot_x: float = 10
    travel_deg: float = 35
    pellet: float = 6

    @property
    def inner(self):
        return self.gap / 2

    @property
    def outer(self):
        return self.inner + self.width

    @property
    def pad_x(self):
        return self.outer - self.wall / 2

    @property
    def pad_z(self):
        return sum(self.holes_z) / 2

    @property
    def top(self):
        return self.floor + self.back

    def validate(self):
        assert all(v > 0 for k, v in asdict(self).items() if k != 'holes_z')
        assert self.wall + self.lip < self.width
        assert self.length > 2 * self.wall and self.guard <= self.back
        assert self.bore < self.pad_w and self.pad_w / 2 < self.pad_x - self.inner
        pitch = self.holes_z[1] - self.holes_z[0]
        assert pitch > self.bore and self.pad_l > pitch + self.bore
        assert self.pad_z - self.pad_l / 2 > self.start_z + self.wall
        assert self.pad_z + self.pad_l / 2 < self.start_z + self.length - self.wall
        assert 0 < self.inner < self.pivot_x and self.travel_deg < 90

    def volume(self):
        """Independent analytic material envelope for one fully solid scoop."""
        return (self.width * self.length * self.floor
                + self.wall * self.length * self.back
                + 2 * (self.width - self.lip - self.wall) * self.wall * self.guard
                + (self.pad_w * self.pad_l - 2 * math.pi * (self.bore / 2)**2) * self.pad_h)


def designs():
    base = Design()
    return dict(V1=base, V2=replace(base, guard=15),
                V3=replace(base, width=20), V4=replace(base, length=64))


def right_scoop(p):
    """Build analytic solids. The two vertical bores stop at the wall crown."""
    p.validate()
    solid = cq.Solid.makeBox(p.width, p.floor, p.length, (p.inner, 0, p.start_z))
    wall = cq.Solid.makeBox(p.wall, p.back, p.length,
                            (p.outer - p.wall, p.floor, p.start_z))
    guards = [cq.Solid.makeBox(p.width - p.lip, p.guard, p.wall,
                               (p.inner + p.lip, p.floor, z))
              for z in (p.start_z, p.start_z + p.length - p.wall)]
    mount = cq.Solid.makeBox(p.pad_w, p.pad_h, p.pad_l,
                             (p.pad_x - p.pad_w / 2, p.top, p.pad_z - p.pad_l / 2))
    for z in p.holes_z:
        hole = cq.Solid.makeCylinder(p.bore / 2, p.pad_h,
                                     (p.pad_x, p.top, z), (0, 1, 0))
        mount = mount.cut(hole)
    return solid.fuse(wall, mount, *guards).clean().Solids()[0]


def scoops(p, angle=0):
    """Return the handed pair in the requested pose. Angles are in degrees."""
    assert 0 <= angle <= p.travel_deg
    right = right_scoop(p)
    left = right.mirror('YZ')
    return [part.rotate((x, 0, 0), (x, 1, 0), sign * angle)
            for sign, part in [(-1, left), (1, right)] for x in [sign * p.pivot_x]]


def check_mesh(path, volume):
    """Check closed oriented edges and signed volume from actual binary STL."""
    raw = path.read_bytes()
    n, = struct.unpack_from('<I', raw, 80)
    assert len(raw) == 84 + n * 50
    edges = Counter()
    signed = 0
    for tri in struct.iter_unpack('<12fH', raw[84:]):
        a, b, c = tri[3:6], tri[6:9], tri[9:12]
        for u, v in [(a, b), (b, c), (c, a)]:
            assert u != v
            edges[(u, v)] += 1
        signed += cq.Vector(a).dot(cq.Vector(b).cross(cq.Vector(c))) / 6
    assert all(count == 1 and edges[v, u] == 1 for (u, v), count in edges.items())
    assert math.isclose(signed, volume, rel_tol=1e-4)
    return n


def verify_glb(path, p):
    """Confirm binary container, two mesh nodes, metric units and Y-up bounds."""
    raw = path.read_bytes()
    assert struct.unpack_from('<4sII', raw) == (b'glTF', 2, len(raw))
    count, kind = struct.unpack_from('<I4s', raw, 12)
    assert kind == b'JSON'
    meta = json.loads(raw[20:20 + count])
    assert len(meta['meshes']) == 2
    for node in meta['nodes']:
        assert not any(key in node for key in ('translation', 'rotation', 'scale', 'matrix')), node
    coords = [meta['accessors'][prim['attributes']['POSITION']]
              for mesh in meta['meshes'] for prim in mesh['primitives']]
    for axis, expected in enumerate([p.pad_x * 2 + p.pad_w, p.top + p.pad_h, p.length]):
        extent = max(c['max'][axis] for c in coords) - min(c['min'][axis] for c in coords)
        assert math.isclose(extent * 1000, expected, abs_tol=1e-4), (axis, extent, expected)


def export(name, p):
    out = ROOT / name
    out.mkdir(exist_ok=True)
    pair = scoops(p)
    asm = cq.Assembly(name='06_Scoops_' + name)
    colors = [cq.Color(.32, .39, .47), cq.Color(.52, .60, .67)]
    meshes = {}
    for label, part, color in zip(['left', 'right'], pair, colors):
        assert len(part.Solids()) == 1 and part.isValid()
        assert math.isclose(part.Volume(), p.volume(), abs_tol=1e-6)
        asm.add(part, name='06_' + label, color=color)
        path = out / (label + '.stl')
        assert part.exportStl(str(path), tolerance=.005, angularTolerance=.08, relative=False)
        meshes[label] = check_mesh(path, p.volume())

    path = out / 'pair.step'
    asm.export(str(path))
    imported = cq.importers.importStep(str(path)).solids().vals()
    assert len(imported) == 2 and all(part.isValid() for part in imported)
    assert all(math.isclose(part.Volume(), p.volume(), abs_tol=1e-5) for part in imported)
    assert math.isclose(imported[0].distance(imported[1]), p.gap, abs_tol=1e-6)

    # Cancel CadQuery's default Z-up conversion. Our data already use Y up.
    # OCCT in this pinned CadQuery version writes raw numbers. Convert mm to m.
    asm = cq.Assembly(name='06_Scoops_' + name)
    for label, part, color in zip(['left', 'right'], pair, colors):
        asm.add(part.scale(.001), name='06_' + label, color=color)
    asm.loc = cq.Location((0, 0, 0), (1, 0, 0), 90)
    path = out / 'pair.glb'
    asm.export(str(path), exportType='GLTF', tolerance=1e-5)
    verify_glb(path, p)
    clearances = {}
    for i in range(8):
        deg = p.travel_deg * i / 7
        left, right = scoops(p, deg)
        rad = math.radians(deg)
        expected = 2 * (p.pivot_x + (p.inner - p.pivot_x) * math.cos(rad)
                        + p.start_z * math.sin(rad))
        distance = left.distance(right)
        assert math.isclose(expected, distance, abs_tol=1e-6)
        clearances[f'{deg:g}'] = round(distance, 5)
    print(name, 'PASS', meshes, 'triangles, one scoop', round(p.volume(), 2), 'mm³')
    return dict(assumed_parameters=asdict(p), solid_volume_each_mm3=round(p.volume(), 5),
                stl_triangles=meshes, nearest_gap_mm_by_angle_deg=clearances)


if __name__ == '__main__':
    from drawing import drawing
    variants = designs()
    results = {name: export(name, p) for name, p in variants.items()}
    (ROOT / 'verification.json').write_text(json.dumps(results, indent=2) + '\n', encoding='utf8')
    drawing(ROOT / 'scoops.pdf', variants, scoops(variants['V1']))
