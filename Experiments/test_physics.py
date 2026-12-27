"""Run from Experiments with python -m unittest -v test_physics."""

import csv
import json
import unittest
from pathlib import Path

from run import (
    Config,
    PRESETS,
    initial_positions,
    make_model,
    motion,
    np,
    replace,
    simulate,
    in_bin,
    onboard,
    summarize,
    validate,
)


def read_rows(name):
    with Path(name).open(encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    return [{k: v if k == "design" else float(v) for k, v in r.items()} for r in rows]


class TestPhysics(unittest.TestCase):
    def test_layout(self):
        init = initial_positions(Config())
        for cfg in [Config(**d) for d in PRESETS.values()] + [
            Config(gap=6.6),
            Config(setback=3),
        ]:
            np.testing.assert_array_equal(initial_positions(cfg), init)
        d = np.linalg.norm(init[None, :, :] - init[:, None, :], axis=2)
        self.assertGreater((d + 10 * np.eye(len(d))).min(), 6)
        self.assertFalse(np.array_equal(init, initial_positions(Config(seed=43))))

    def test_kinematics(self):
        pose, q, events = motion(Config())
        np.testing.assert_array_equal(q[:, 2], -q[:, 5])
        np.testing.assert_array_equal(q[:, :2], q[:, 3:5])
        self.assertEqual(len(pose) - 1, events["end"] * 160)
        np.testing.assert_allclose(pose[events["pickup"] * 160], [0, 45, 0])
        np.testing.assert_allclose(pose[events["arrive"] * 160], [140, 45, 0])
        c = Config(count=1)
        model = make_model(c)
        self.assertEqual(model.ngeom, 10 + 8 + c.count)
        self.assertEqual(model.nq, 6 + 7 * c.count)
        self.assertEqual(make_model(replace(c, guard=0)).ngeom, model.ngeom - 4)

    def test_invalid(self):
        for kw in [
            dict(close=0.333),
            dict(hz=3001),
            dict(width=7),
            dict(length=64, angle=35),
        ]:
            with self.assertRaises(ValueError):
                validate(Config(**kw))
        with self.assertRaises(ValueError):
            initial_positions(Config(count=400))

    def test_saved_frames(self):
        replay = json.loads(Path("replay.json").read_text())
        c = Config(**replay["config"])
        self.assertEqual(len(replay["frames"]), replay["events"]["end"] + 1)
        for frame in replay["frames"]:
            self.assertEqual(len(frame["balls"]), 3 * c.count)
            self.assertTrue(np.isfinite(frame["balls"]).all())

        def xyz(event):
            f = replay["frames"][replay["events"][event]]
            return np.array(f["balls"]).reshape(-1, 3)

        a = onboard(xyz("pickup"), c, 0)
        b = a & onboard(xyz("arrive"), c, 140)
        d = b & in_bin(xyz("end"))
        self.assertEqual(
            replay["ids"], dict(pickup=sorted(a), arrive=sorted(b), delivered=sorted(d))
        )
        row = read_rows("trials.csv")[0]
        for key, value in (replay["config"] | replay["result"]).items():
            self.assertEqual(value, row[key])

    def test_aggregate(self):
        rows = read_rows("trials.csv")
        self.assertEqual(summarize(rows), json.loads(Path("summary.json").read_text()))
        for r in rows + read_rows("checks.csv") + read_rows("sensitivity.csv"):
            self.assertLessEqual(0, r["delivered"])
            self.assertLessEqual(r["delivered"], r["arrived"])
            self.assertEqual(r["lost"] + r["arrived"], r["pickup"])
            self.assertLessEqual(r["pickup"], r["count"])
        self.assertIsNone(
            summarize([dict(rows[0], pickup=0, arrived=0, delivered=0)])[0]["delivery"]
        )

    def test_actual_solver_repeatable(self):
        c = Config(count=6)
        self.assertEqual(simulate(c), simulate(c))


if __name__ == "__main__":
    unittest.main()
