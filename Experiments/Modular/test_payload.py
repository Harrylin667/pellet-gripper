"""Independent checks for the fixed-mass sweep, distinct from the density archive."""
from itertools import product
import json
import math
import unittest

import numpy as np

from simulate import ROOT, make_model, trial
from test_extension import checkpoints, status  # NumPy checks from positions, independent of classify()


MASSES_G = (4, 6, 8, 10, 12, 16)
SHAPES = ("box", "cylinder", "hex")
WIDTHS = (16, 20, 24)
CASES = set(product(("flat", "groove", "mini"), SHAPES, WIDTHS, (.15, .65), (-2, 0, 2)))


def key(run):
    return run["module"], run["object"], run["width"], run["mu"], run["offset"]


def read_group(grams):
    return json.loads((ROOT / f"payload-{grams}.json").read_text())


class PayloadModel(unittest.TestCase):
    def test_invalid_mass(self):
        for grams in (0, -1, math.nan, math.inf):
            with self.subTest(grams=grams), self.assertRaises(ValueError):
                make_model("mini", "cylinder", 20, .15, mass_g=grams)

    def test_only_part_mass_and_inertia_scale(self):
        for shape, width in product(SHAPES, WIDTHS):
            args = ("mini", shape, width, .15)
            reference, _ = make_model(*args, offset=-2)
            part = reference.body("part").id
            for grams in MASSES_G:
                with self.subTest(shape=shape, width=width, grams=grams):
                    model, _ = make_model(*args, offset=-2, mass_g=grams)
                    expected = reference.body_mass.copy()
                    expected[part] = grams / 1000
                    inertia = reference.body_inertia.copy()
                    inertia[part] *= expected[part] / reference.body_mass[part]
                    np.testing.assert_allclose(model.body_mass, expected, rtol=1e-7)
                    np.testing.assert_allclose(model.body_inertia, inertia, rtol=1e-6, atol=1e-14)
                    for attr in ("qpos0", "geom_size", "geom_friction", "actuator_forcerange"):
                        np.testing.assert_array_equal(getattr(model, attr), getattr(reference, attr))


class PayloadReplays(unittest.TestCase):
    def test_grid_and_traces(self):
        baseline = json.loads((ROOT / "runs.json").read_text())
        path = np.asarray(baseline["runs"][0]["frames"])[:, :2]
        for grams in MASSES_G:
            group = read_group(grams)
            with self.subTest(grams=grams):
                self.assertEqual(group["massG"], grams)
                for field in ("dt", "hz", "target", "radius", "events", "mujoco"):
                    self.assertEqual(group[field], baseline[field], field)
                self.assertEqual(len(group["runs"]), len(CASES))
                self.assertEqual({key(r) for r in group["runs"]}, CASES)
            for run in group["runs"]:
                with self.subTest(grams=grams, case=key(run)):
                    self.assertEqual(run["massG"], grams)
                    self.assertEqual(run["torqueNm"], .024)
                    self.assertTrue(0 < run["maxTorqueNm"] <= .024)
                    f = np.asarray(run["frames"], dtype=float)
                    self.assertEqual(f.shape, (88, 10))
                    self.assertTrue(np.isfinite(f).all())
                    np.testing.assert_array_equal(f[:, :2], path)
                    np.testing.assert_allclose(f[0], [0, 0, 24, run["offset"], 8, 52, 0, 0, 0, 1])
                    np.testing.assert_allclose(np.linalg.norm(f[:, 6:], axis=1), 1, atol=2e-6)
                    self.assertEqual(checkpoints(f), (run["lifted"], run["arrived"], run["delivered"]))
                    self.assertAlmostEqual(run["peakLiftMm"], f[:, 4].max() - 8, delta=.00051)
                    error = math.hypot(f[-1, 3] - 96, f[-1, 5] - 52)
                    self.assertAlmostEqual(run["finalErrorMm"], error, delta=.00051)
                    check = run["check"]
                    self.assertIn(check["result"], ("missed", "lifted", "arrived", "delivered"))
                    for value in (run["maxPenetrationMm"], check["penetrationMm"], check["finalErrorMm"]):
                        self.assertTrue(0 <= value < math.inf)

    def test_light_and_heavy_at_both_rates(self):
        case = ("mini", "cylinder", 20, .15, 0)
        for grams in (4, 16):
            run = next(r for r in read_group(grams)["runs"] if key(r) == case)
            for hz in (4000, 8000):
                with self.subTest(grams=grams, hz=hz):
                    fresh = trial(case[:4], hz, offset=case[4], mass_g=grams)
                    self.assertEqual(fresh["massG"], grams)
                    if hz == 4000:
                        np.testing.assert_allclose(fresh["frames"], run["frames"], atol=.02)
                        penetration = run["maxPenetrationMm"]
                    else:
                        check = run["check"]
                        self.assertEqual(status(checkpoints(np.asarray(fresh["frames"]))), check["result"])
                        self.assertAlmostEqual(fresh["finalErrorMm"], check["finalErrorMm"], delta=.02)
                        penetration = check["penetrationMm"]
                    self.assertAlmostEqual(fresh["maxPenetrationMm"], penetration, delta=.002)


if __name__ == "__main__":
    unittest.main()
