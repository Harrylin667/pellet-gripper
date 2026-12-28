"""Cross-check the V2.1 compact finger and lateral placement study."""
import csv
from itertools import product
import json
import math
import unittest

import mujoco as mj
import numpy as np

from simulate import MINI, ROOT, make_model, trial


def case_key(row):
    return (row["module"], row["object"], float(row["width"]),
            float(row["mu"]), float(row.get("offset", 0)))


def checkpoints(f):
    """Independent calculation from the 25 Hz exported positions in mm."""
    part = f[:, 3:6]
    lifted = part[:, 1] - 8 >= 32
    centered = np.hypot(part[:, 0] - f[:, 0], part[:, 2] - 52) <= 15
    held = lifted & centered
    arrived = held[30:51].all()
    error = np.hypot(part[:, 0] - 96, part[:, 2] - 52)
    settled = ((error[-6:] <= 18) &
               (np.abs(part[-6:, 1] - 8) <= .5) &
               (np.linalg.norm(part[-6:] - part[-1], axis=1) <= .25))
    return (bool(held[30]), bool(arrived), bool(arrived and settled.all()))


def status(flags):
    return ("missed", "lifted", "arrived", "delivered")[sum(flags)]


class CompactGeometry(unittest.TestCase):
    def test_mirrored_flanks_and_reinforced_stems(self):
        inner, degrees = MINI
        lip = inner - 12 * math.tan(math.radians(degrees))
        self.assertGreater(lip, 0)
        # A centered 16 mm round must meet both flanks before full closure.
        self.assertLess(inner * math.cos(math.radians(degrees)), 8)
        m, _ = make_model("mini", "cylinder", 16, .15)
        d = mj.MjData(m)
        mj.mj_forward(m, d)
        for side, name in ((-1, "left"), (1, "right")):
            stem = m.body(name).geomadr[0]
            np.testing.assert_allclose(d.geom_xpos[stem] * 1000, [side * 17.9, 10.6, 34])
            np.testing.assert_allclose(m.geom_size[stem] * 1000, [3.3, 9.6, 8])
            for gid, end in ((stem + 1, 40), (stem + 2, 64)):
                mesh = m.geom_dataid[gid]
                i = m.mesh_vertadr[mesh]
                v = m.mesh_vert[i:i + m.mesh_vertnum[mesh]]
                xyz = (v @ d.geom_xmat[gid].reshape(3, 3).T + d.geom_xpos[gid]) * 1000
                expected = [(side * x, y, z) for y in (1, 17.2)
                            for z, edge in ((52, inner), (end, lip))
                            for x in (edge, 20.4)]
                self.assertEqual(len(xyz), len(expected))
                for point in expected:
                    self.assertLess(np.linalg.norm(xyz - point, axis=1).min(), .0001)

    def test_offset_moves_only_the_free_part(self):
        for dx in (-2, 0, 2):
            model, _ = make_model("mini", "cylinder", 16, .15, offset=dx)
            self.assertEqual(model.jnt_type[model.body("part").jntadr[0]], mj.mjtJoint.mjJNT_FREE)
            np.testing.assert_allclose(model.qpos0[:7] * 1000, [0, 0, 0, 0, dx, 8, 52])
            np.testing.assert_allclose(model.actuator_forcerange, [[-.024, .024]])


class PlacementStudy(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.base = json.loads((ROOT / "runs.json").read_text())
        cls.extra = json.loads((ROOT / "extension.json").read_text())
        with (ROOT / "extension.csv").open(newline="") as f:
            cls.rows = list(csv.DictReader(f))
        cls.runs = {case_key(r): r for r in cls.extra["runs"]}
        cls.checks = {case_key(r): r for r in cls.rows}

    def test_complete_matrix(self):
        for field in ("hz", "dt", "radius", "target", "events"):
            self.assertEqual(self.base[field], self.extra[field], field)
        self.assertEqual(self.extra["mini"], {"inner": MINI[0], "flank": MINI[1], "stem": 6.6})
        expected = set(product(("flat", "groove", "mini"), ("box", "cylinder", "hex"),
                               (16, 20, 24), (.15, .65), (-2, 0, 2)))
        baseline = {case_key(r) for r in self.base["runs"]}
        self.assertEqual(len(baseline), 36)
        self.assertEqual(len(self.extra["runs"]), 126)
        self.assertEqual(len(self.rows), 126)
        self.assertEqual(set(self.runs), expected - baseline)
        self.assertEqual(set(self.checks), set(self.runs))

    def test_trajectories_and_placement(self):
        path = np.asarray(self.base["runs"][0]["frames"])[:, :2]
        masses = {(r["object"], r["width"]): r["massG"] for r in self.base["runs"]}
        for key, run in self.runs.items():
            with self.subTest(case=key):
                f = np.asarray(run["frames"], dtype=float)
                self.assertEqual(f.shape, (88, 10))
                self.assertTrue(np.isfinite(f).all())
                np.testing.assert_array_equal(f[:, :2], path)
                self.assertEqual(run["massG"], masses[key[1:3]])
                np.testing.assert_allclose(f[0], [0, 0, 24, run["offset"], 8, 52, 0, 0, 0, 1])
                np.testing.assert_allclose(f[-1, :3], [96, 0, 24], atol=.001)
                np.testing.assert_allclose(np.linalg.norm(f[:, 6:], axis=1), 1, atol=2e-6)
                flags = checkpoints(f)
                self.assertEqual(flags, (run["lifted"], run["arrived"], run["delivered"]))
                self.assertAlmostEqual(run["peakLiftMm"], f[:, 4].max() - 8, places=3)
                self.assertAlmostEqual(run["finalErrorMm"], math.hypot(f[-1, 3] - 96, f[-1, 5] - 52),
                                       delta=.00051)
                self.assertLessEqual(run["maxTorqueNm"], .024)
                row = self.checks[key]
                self.assertEqual(float(row["offset"]), run["offset"])
                self.assertEqual(row["result4000"], status(flags))
                self.assertEqual(float(row["penetration4000mm"]), run["maxPenetrationMm"])
                self.assertEqual(float(row["finalError4000mm"]), run["finalErrorMm"])
                self.assertIn(row["result8000"], ("missed", "lifted", "arrived", "delivered"))
                for field in ("penetration8000mm", "finalError8000mm"):
                    self.assertTrue(0 <= float(row[field]) < math.inf)

    def test_review_queue_across_both_archives(self):
        with (ROOT / "sensitivity.csv").open(newline="") as f:
            rows = list(csv.DictReader(f)) + self.rows
        self.assertEqual(len({case_key(r) for r in rows}), 162)
        changed = {case_key(r) for r in rows if r["result4000"] != r["result8000"]}
        deep = {case_key(r) for r in rows if max(float(r["penetration4000mm"]),
                                                float(r["penetration8000mm"])) > .25}
        # Both rates report delivery for one flat-jaw hexagon, yet its 8 kHz
        # contact penetrates by over 2 mm. Comparing labels alone misses it.
        self.assertEqual(deep - changed, {("flat", "hex", 20, .65, 2)})
        self.assertEqual(changed | deep,
                         {("flat", "box", 24, .65, x) for x in (-2, 0, 2)} |
                         {("flat", "hex", 20, .65, x) for x in (-2, 2)})

    def test_live_cases_at_both_rates(self):
        for key in (("mini", "cylinder", 16, .15, 0), ("mini", "hex", 16, .65, -2),
                    ("groove", "box", 16, .15, 2), ("flat", "cylinder", 16, .15, -2)):
            for hz in (4000, 8000):
                with self.subTest(case=key, hz=hz):
                    live = trial(key[:4], hz, offset=key[4])
                    row = self.checks[key]
                    f = np.asarray(live["frames"])
                    self.assertEqual(status(checkpoints(f)), row[f"result{hz}"])
                    self.assertAlmostEqual(live["finalErrorMm"], float(row[f"finalError{hz}mm"]), delta=.02)
                    if hz == 4000:
                        np.testing.assert_allclose(f, self.runs[key]["frames"], atol=.02)


if __name__ == "__main__":
    unittest.main()
