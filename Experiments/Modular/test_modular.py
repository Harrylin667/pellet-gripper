"""Run with python -m unittest discover -s Experiments/Modular."""
import csv
import json
import math
import unittest

import mujoco as mj
import numpy as np

from simulate import CASES, EVENTS, HZ, ROOT, TORQUE, classify, make_model, trial


class Modular(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.archive = json.loads((ROOT / "runs.json").read_text())
        cls.runs = {(r["module"], r["object"], r["width"], r["mu"]): r
                    for r in cls.archive["runs"]}

    def test_free_payload_and_torque(self):
        m, _ = make_model("flat", "box", 20, .65)
        self.assertEqual(m.jnt_type[m.body("part").jntadr[0]], mj.mjtJoint.mjJNT_FREE)
        self.assertEqual(m.body("part").parentid[0], 0)
        self.assertEqual(m.nu, 1)
        self.assertTrue(m.actuator_forcelimited[0])
        np.testing.assert_allclose(m.actuator_forcerange[0], [-TORQUE, TORQUE])
        self.assertEqual(m.actuator_trnid[0, 0], m.joint("right").id)
        self.assertEqual(m.neq, 1)
        self.assertEqual(m.eq_type[0], mj.mjtEq.mjEQ_JOINT)
        self.assertEqual((m.eq_obj1id[0], m.eq_obj2id[0]),
                         (m.joint("right").id, m.joint("left").id))

    def test_closed_jaw_geometry(self):
        for module in ("flat", "groove"):
            model, _ = make_model(module, "box", 20, .65)
            data = mj.MjData(model)
            mj.mj_forward(model, data)
            for sign, name in ((1, "right"), (-1, "left")):
                stem = model.body(name).geomadr[0]
                np.testing.assert_allclose(data.geom_xpos[stem] * 1000, [sign * 17.9, 10.6, 34])
                np.testing.assert_allclose(model.geom_size[stem] * 1000, [2.5, 9.6, 8])
                if module == "flat":
                    np.testing.assert_allclose(data.geom_xpos[stem+1] * 1000, [sign * 15, 9.1, 52])
                    np.testing.assert_allclose(model.geom_size[stem+1] * 1000, [5.4, 8.1, 12])
                else:
                    for gid, tip in ((stem+1, 40), (stem+2, 64)):
                        mesh = model.geom_dataid[gid]
                        i = model.mesh_vertadr[mesh]
                        vertices = model.mesh_vert[i:i + model.mesh_vertnum[mesh]]
                        rotation = data.geom_xmat[gid].reshape(3, 3)
                        xyz = (vertices @ rotation.T + data.geom_xpos[gid]) * 1000
                        expected = [(sign * x, y, z) for y in (1, 17.2) for z in (tip, 52)
                                    for x in (20.4, 11.807746 - abs(52-z)*math.tan(math.radians(35)))]
                        self.assertEqual(len(xyz), 8)
                        for corner in expected:
                            self.assertLess(np.linalg.norm(xyz - corner, axis=1).min(), .0001)

    def test_matrix_and_trace(self):
        self.assertEqual(self.archive["hz"], HZ)
        self.assertEqual(self.archive["events"], EVENTS)
        self.assertEqual(len(self.archive["runs"]), 36)
        self.assertEqual(tuple(self.runs), CASES)
        for key, run in self.runs.items():
            _, shape, width, _ = key
            area = {"box": width*16, "cylinder": math.pi*width**2/4,
                    "hex": math.sqrt(3)*width**2/2}[shape]
            self.assertAlmostEqual(run["massG"], area*16*.0016, delta=.0001)
            self.assertLessEqual(run["maxTorqueNm"], TORQUE)
            self.assertLess(run["maxSkewDeg"], .001)
            self.assertLess(run["maxPenetrationMm"], .2)
            f = np.asarray(run["frames"])
            self.assertEqual(f.shape, (88, 10))
            self.assertTrue(np.isfinite(f).all())
            np.testing.assert_allclose(f[0], [0, 0, 24, 0, 8, 52, 0, 0, 0, 1])
            np.testing.assert_allclose(f[-1, :3], [96, 0, 24], atol=.001)
            np.testing.assert_allclose(np.linalg.norm(f[:, 6:], axis=1), 1, atol=2e-6)
            self.assertTrue(((0 <= f[:, 2]) & (f[:, 2] <= 24.01)).all())
            for field, value in classify(run["frames"]).items():
                self.assertEqual(value, run[field], (key, field))

    def test_checkpoint_guards(self):
        source = self.runs[("flat", "box", 20, .65)]["frames"]
        self.assertTrue(classify(source)["delivered"])
        # A mid-transfer drop or late drift cannot be masked by a good final pose.
        for index, field, change in ((39, 4, -8), (-2, 3, .5), (-1, 4, 1)):
            frames = [f.copy() for f in source]
            frames[index][field] += change
            self.assertFalse(classify(frames)["delivered"])

    def test_sensitivity_join(self):
        with (ROOT / "sensitivity.csv").open() as stream:
            rows = list(csv.DictReader(stream))
        self.assertEqual(len(rows), len(CASES))
        for key, row in zip(CASES, rows):
            self.assertEqual(key, (row["module"], row["object"], int(row["width"]), float(row["mu"])))
            self.assertEqual(row["result4000"] == "delivered", self.runs[key]["delivered"])
            self.assertEqual(float(row["penetration4000mm"]), self.runs[key]["maxPenetrationMm"])
        self.assertEqual([key for key, r in zip(CASES, rows) if r["result4000"] != r["result8000"]],
                         [("flat", "box", 24, .65)])

    def test_live_replays(self):
        for key in (("flat", "box", 20, .65), ("flat", "cylinder", 20, .15),
                    ("groove", "cylinder", 20, .15), ("groove", "hex", 20, .65)):
            run = trial(key)
            self.assertEqual(run["delivered"], self.runs[key]["delivered"])
            np.testing.assert_allclose(run["frames"], self.runs[key]["frames"], atol=.02)


if __name__ == "__main__":
    unittest.main()
