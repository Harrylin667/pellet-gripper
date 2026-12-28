"""Mini V, nominal CAD in mm. This script only writes into its own folder."""
from __future__ import annotations

import json
import math
import sys
from dataclasses import dataclass
from pathlib import Path

import cadquery as cq

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))

from fingers import Finger, export, pose, solids, variants


@dataclass(frozen=True)
class Mini(Finger):
    name: str = "mini"
    inner: float = 8.8
    flank: float = 30.0
    root_inner: float = 14.6
    root_outer: float = 21.2

    @property
    def mount_x(self):
        return (self.root_outer + self.root_inner) / 2

    @property
    def side_wall(self):
        return (self.root_outer - self.root_inner - self.recess) / 2

    @property
    def clear_circle(self):
        # Diameter tangent to all four opposed lines at closure.
        return 2 * self.inner * math.cos(math.radians(self.flank))

    def check(self):
        super().check()
        assert self.name == HERE.name
        assert self.flank > 0 and self.side_wall > 0
        assert self.mount_x + self.recess / 2 < self.outside < self.root_outer
        assert self.clear_circle / 2 * math.sin(math.radians(self.flank)) < self.reach - self.center
        assert self.clear_circle < 16
        for legacy in variants():
            assert math.isclose(self.mount_x, legacy.mount_x)
            for key in ("holes_z", "bore", "recess", "recess_depth", "floor",
                        "root_top", "root_start", "root_end", "pivot", "opening"):
                assert getattr(self, key) == getattr(legacy, key)

    def volume(self):
        # The base calculation includes the inboard widening and both stepped holes.
        return super().volume() + (self.root_outer - self.outside) * (
            self.root_end - self.root_start) * (self.root_top - self.floor)


def build(p):
    # The V2 generator cuts the bores at mount_x and fuses the head with the
    # inboard part of the stem. Extend only the stem outboard of X = 20.4.
    _, right = solids(p)
    cheek = cq.Solid.makeBox(p.root_outer - p.outside, p.root_top - p.floor,
                             p.root_end - p.root_start, (p.outside, p.floor, p.root_start))
    solid = right.fuse(cheek).clean().Solids()
    assert len(solid) == 1
    return [solid[0].mirror("YZ"), solid[0]]


def check_section(p, finger, sign):
    # Probe the re-imported STEP at both holes and on both sides of the wall.
    def inside(x, y, z):
        return finger.isInside((sign * x, y, z), 1e-6)
    for z in p.holes_z:
        for y, radius in [(p.floor + 0.05, p.recess / 2),
                          (p.floor + p.recess_depth - 0.01, p.recess / 2),
                          (p.floor + p.recess_depth + 0.01, p.bore / 2),
                          (p.root_top - 0.05, p.bore / 2)]:
            assert not inside(p.mount_x, y, z)
            for s in (-1, 1):
                assert not inside(p.mount_x + s * (radius - .001), y, z)
                assert inside(p.mount_x + s * (radius + .001), y, z)
                x = p.root_inner if s < 0 else p.root_outer
                assert inside(x - .001 * s, y, z)
                assert not inside(x + .001 * s, y, z)
    for z in (p.rear + 3, p.center, p.reach - 3):
        x = p.inner - abs(z - p.center) * p.slope
        for edge, s in ((x, 1), (p.outside, -1)):
            assert inside(edge + s * .001, 8, z)
            assert not inside(edge - s * .001, 8, z)


def small_targets(p, right):
    """Bracket first contact in CAD for the three 16 mm targets."""
    radius = 16 / math.sqrt(3)
    corners = [(radius * math.cos(math.radians(a)), p.center + radius * math.sin(math.radians(a)))
               for a in range(30, 360, 60)]
    targets = {
        "box": cq.Solid.makeBox(16, 16, 16, (-8, 0, p.center - 8)),
        "cylinder": cq.Solid.makeCylinder(8, 16, (0, 0, p.center), (0, 1, 0)),
        "hex": cq.Workplane("XZ").polyline(corners).close().extrude(-16).val(),
    }
    angles = {}
    for name, target in targets.items():
        low, high = 0, p.opening
        assert pose(right, p.pivot, high).distance(target) > 0
        assert right.intersect(target).Volume() > 0
        # Find the boundary between solid overlap and a strictly positive gap.
        for _ in range(22):
            trial = (low + high) / 2
            if pose(right, p.pivot, trial).distance(target) > 1e-6:
                high = trial
            else:
                low = trial
        assert pose(right, p.pivot, low - .01).intersect(target).Volume() > 0
        assert pose(right, p.pivot, high + .01).distance(target) > 1e-5
        angles[name] = round(high, 4)
    return angles


def main():
    p = Mini()
    parts = build(p)
    report = export(p, parts)
    checked = sorted(cq.importers.importStep(str(HERE / "pair.step")).solids().vals(),
                     key=lambda item: item.Center().x)
    for hand, finger in zip([-1, 1], checked):
        check_section(p, finger, hand)
    report["first_touch_16_mm_deg"] = small_targets(p, checked[1])
    report["closed_tangent_diameter_mm"] = round(p.clear_circle, 6)
    report["stem_width_mm"] = round(p.root_outer - p.root_inner, 6)
    report["recess_web_mm"] = round(p.holes_z[1] - p.holes_z[0] - p.recess, 6)
    report["minimum_recess_end_wall_mm"] = round(min(
        p.holes_z[0] - p.root_start, p.root_end - p.holes_z[1]) - p.recess / 2, 6)
    report["step_section_probes_passed"] = True
    report["nominal_axis_match"] = True
    print("First contact, 16 mm", report["first_touch_16_mm_deg"])
    print("Minimum closed gap", report["nearest_gap_mm_by_deg"][0])
    (HERE / "verification.json").write_text(json.dumps({p.name: report}, indent=2) + "\n",
                                            encoding="utf-8")
    from sheet import draw
    draw(HERE / "mini.pdf", p, checked, report)


if __name__ == "__main__":
    main()
