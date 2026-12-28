"""V2 interchangeable finger study. Run from any directory. Units mm and degrees."""
from __future__ import annotations

import json
import math
import sys
from dataclasses import asdict, dataclass
from pathlib import Path

import cadquery as cq

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent))
from scoops import Design as Scoop, check_mesh  # reuse V1 interface and STL tests


@dataclass(frozen=True)
class Finger:
    name: str
    inner: float
    flank: float
    outside: float = 20.4
    rear: float = 40
    reach: float = 64
    floor: float = 1
    crown: float = 17.2
    root_inner: float = 15.4
    root_start: float = 26
    root_end: float = 42
    root_top: float = 20.2
    holes_z: tuple[float, float] = (30, 36)
    bore: float = 2.2
    recess: float = 4.2
    recess_depth: float = 2
    pivot: float = 10
    opening: float = 24

    @property
    def center(self):
        return (self.reach + self.rear) / 2

    @property
    def mount_x(self):
        return (self.outside + self.root_inner) / 2

    @property
    def side_wall(self):
        return (self.outside - self.root_inner - self.recess) / 2

    @property
    def slope(self):
        return math.tan(math.radians(self.flank))

    @property
    def tip(self):
        return self.inner - (self.reach - self.rear) * self.slope / 2

    def check(self):
        reference = Scoop()
        assert math.isclose(self.mount_x, reference.pad_x)
        assert self.holes_z == reference.holes_z
        assert math.isclose(self.root_top, reference.top + reference.pad_h)
        assert self.bore == reference.bore and self.pivot == reference.pivot_x
        assert 0 < self.tip <= self.inner < self.root_inner < self.outside
        assert self.floor < self.floor + self.recess_depth < self.crown < self.root_top
        assert self.root_start < self.rear < self.root_end < self.center < self.reach
        assert 0 < self.bore < self.recess < self.outside - self.root_inner
        a, b = self.holes_z
        assert b - a > self.recess
        assert a - self.recess/2 > self.root_start and b + self.recess/2 < self.rear
        assert 0 < self.opening < 90

    def volume(self):
        # Exact extrusion volumes minus the shared root/head strip and stepped holes.
        length = self.reach - self.rear
        head = length * (self.crown - self.floor) * (self.outside - (self.inner + self.tip) / 2)
        root_area = (self.outside - self.root_inner) * (self.root_end - self.root_start)
        root = root_area * (self.root_top - self.floor)
        shared = (self.outside - self.root_inner)*(self.root_end - self.rear)*(self.crown-self.floor)
        cut = len(self.holes_z)*math.pi/4 * (
            self.bore**2 * (self.root_top-self.floor-self.recess_depth)
            + self.recess**2 * self.recess_depth)
        return head + root - shared - cut


def variants():
    return [Finger('flat', 9.6, 0), Finger('groove', 11.807746, 35)]


def solids(p):
    p.check()
    face = [(p.tip, p.rear)]
    if p.flank:
        face.append((p.inner, p.center))
    face.extend([(p.tip, p.reach), (p.outside, p.reach), (p.outside, p.rear)])
    head = (cq.Workplane('XZ', origin=(0, p.floor, 0)).polyline(face)
            .close().extrude(p.floor - p.crown).val())
    root = cq.Solid.makeBox(p.outside - p.root_inner, p.root_top - p.floor,
                            p.root_end - p.root_start, (p.root_inner, p.floor, p.root_start))
    right = root.fuse(head)
    for z in p.holes_z:
        base = (p.mount_x, p.floor, z)
        right = right.cut(cq.Solid.makeCylinder(p.bore/2, p.root_top-p.floor, base, (0, 1, 0)))
        right = right.cut(cq.Solid.makeCylinder(p.recess/2, p.recess_depth, base, (0, 1, 0)))
    right = right.clean()
    assert len(right.Solids()) == 1
    right = right.Solids()[0]
    return [right.mirror("YZ"), right]


def pose(part, pivot, angle):
    return part.rotate((pivot, 0, 0), (pivot, 1, 0), math.copysign(angle, pivot))


def contact_angles(p, finger):
    """Geometric first touch with fixed centred targets, independent of contact dynamics."""
    targets = {
        'box': cq.Solid.makeBox(20, 16, 16, (-10, 0, p.center-8)),
        'cylinder': cq.Solid.makeCylinder(10, 16, (0, 0, p.center), (0, 1, 0))
    }
    angles = {}
    for name, target in targets.items():
        def margin(deg):
            # Transform target into the right finger's coordinate system.
            a = math.radians(deg)
            c, s = math.cos(a), math.sin(a)
            def excess(x, z):
                ux = p.pivot + (x-p.pivot)*c - z*s
                uz = (x-p.pivot)*s + z*c
                return ux + p.slope*abs(uz-p.center) - p.inner
            if name == "box":
                return max(excess(x, z) for x in [-10,10] for z in [p.center-8,p.center+8])
            return excess(0, p.center) + 10 * math.hypot(1, p.slope)
        lo, hi = 0, p.opening
        if margin(0) < 0:
            angles[name] = None
            continue
        assert margin(hi) < 0
        for _ in range(44):
            mid = (lo+hi)/2
            if margin(mid) > 0:
                lo = mid
            else:
                hi = mid
        assert pose(finger, p.pivot, hi+0.01).distance(target) > 1e-5
        assert pose(finger, p.pivot, max(0,lo-0.01)).intersect(target).Volume() > 0
        angles[name] = round(hi, 6)
    return angles


def export(p, parts):
    folder = ROOT / p.name
    folder.mkdir(exist_ok=True)
    assembly = cq.Assembly(name='Modular_' + p.name)
    counts = {}
    for hand, part in zip(['left','right'], parts):
        assert part.isValid() and len(part.Solids()) == 1
        assert math.isclose(part.Volume(), p.volume(), abs_tol=1e-6)
        assembly.add(part, name=p.name+'_'+hand, color=cq.Color(.30, .39, .49))
        f = folder / (hand+'.stl')
        assert part.exportStl(str(f), tolerance=.005, angularTolerance=.10, relative=False)
        counts[hand] = check_mesh(f, p.volume())
    f = folder / 'pair.step'
    assembly.export(str(f))
    imported = sorted(cq.importers.importStep(str(f)).solids().vals(), key=lambda s: s.Center().x)
    assert len(imported) == 2
    for original, part in zip(parts, imported):
        assert part.isValid() and math.isclose(part.Volume(), p.volume(), abs_tol=1e-5)
        assert (part.Center()-original.Center()).Length < 1e-6

    gaps = {}
    for deg in range(int(p.opening)+1):
        rad = math.radians(deg)
        c, s = math.cos(rad), math.sin(rad)
        near = min(p.pivot+(x-p.pivot)*c+z*s for x,z in
                   [(p.tip,p.rear), (p.root_inner,p.root_start)])
        a, b = [pose(solid, pivot, deg) for solid,pivot in zip(imported,[-p.pivot,p.pivot])]
        gap = a.distance(b)
        assert gap > 0 and math.isclose(gap,2*near,abs_tol=1e-5)
        gaps[deg] = round(gap, 6)
    angles = contact_angles(p, imported[1])
    print(p.name, 'PASS', counts, 'volume', round(p.volume(),3), 'angles', angles)
    return dict(parameters_mm_deg=asdict(p), volume_each_mm3=round(p.volume(),6),
                stl_triangles=counts, minimum_recess_wall_mm=round(p.side_wall,6),
                nearest_gap_mm_by_deg=gaps, first_touch_deg=angles)


if __name__ == '__main__':
    generated = [(p, solids(p)) for p in variants()]
    results = {p.name: export(p, pair) for p, pair in generated}
    (ROOT/'verification.json').write_text(json.dumps(results,indent=2)+'\n', encoding='utf8')
    from sheets import sheets
    sheets(ROOT/'modules.pdf', generated, results)

