"""Paired 0.60 s and 1.20 s vertical lift tests with the original 20 mm cylinder."""
import argparse
from concurrent.futures import ProcessPoolExecutor
import csv
from itertools import product
from math import pi, sqrt

import numpy as np

from sensitivity import compare
from simulate import EVENTS, FPS, HZ, ROOT, command, trial

SLOW = {name: i + (15 if i >= EVENTS["lift"] else 0) for name, i in EVENTS.items()}
CASES = tuple(product(("mini", "groove"), (.15, .65), (-2, 0, 2)))
MASS_G = round(1600 * pi * .010**2 * .016 * 1000, 4)


def verify_motion(hz):
    """Check that only the rising stroke changes, including release timing."""
    stride = hz // FPS
    a, b = command(hz, events=EVENTS), command(hz, events=SLOW)
    start, end = 15 * stride, 30 * stride
    np.testing.assert_allclose(a[:start + 1], b[:start + 1], atol=1e-12)
    np.testing.assert_allclose(a[end:], b[45 * stride:], atol=1e-12)
    np.testing.assert_allclose(a[start:end + 1], b[start:45 * stride + 1:2], atol=1e-12)
    for path, duration in ((a, .6), (b, 1.2)):
        lift = path[start:start + round(hz * duration) + 1, 1]
        peak = np.diff(lift, n=2).max() * hz**2
        np.testing.assert_allclose(peak, 10 * .036 / (sqrt(3) * duration**2), rtol=1e-5)


def run(job):
    (module, mu, dx), events = job
    case = (module, "cylinder", 20, mu)
    ref, check = [trial(case, hz, offset=dx, events=events) for hz in (HZ, 2 * HZ)]
    row = compare(ref, check)
    row.update(offset=dx, massG=MASS_G, liftS=(events["lift"] - events["close"]) / FPS,
               cycleS=events["end"] / FPS)
    for hz, data in ((HZ, ref), (2 * HZ, check)):
        f = np.asarray(data["frames"])
        if (data["massG"] != MASS_G or data["maxTorqueNm"] > .024 or
                len(f) != events["end"] + 1 or not np.isfinite(f).all()):
            raise ValueError(f"Unexpected trajectory in {job} at {hz} Hz")
        # Confirm travel against independent checkpoints in the exported samples.
        i, j = events["lift"], events["arrive"]
        np.testing.assert_allclose(f[[i, j, events["lower"]], :2], [[0, 36], [96, 36], [96, 0]])
        rise = f[i, 4] - 8
        if data["lifted"] != bool(rise >= 32 and np.hypot(f[i, 3], f[i, 5] - 52) <= 15):
            raise ValueError(f"Wrong lift checkpoint in {job} at {hz} Hz")
        row[f"riseAtLift{hz}mm"] = round(rise, 3)
    row["review"] = int(row["result4000"] != row["result8000"] or
                        max(row["penetration4000mm"], row["penetration8000mm"]) > .25)
    return row


def key(row):
    return row["module"], float(row["mu"]), int(row.get("offset", 0))


def check_baseline(rows):
    expected = {}
    for file in ("sensitivity.csv", "extension.csv"):
        with (ROOT / file).open(newline="") as stream:
            for row in csv.DictReader(stream):
                if row["object"] == "cylinder" and row["width"] == "20" and key(row) in CASES:
                    expected[key(row)] = row
    for row in rows:
        if row["liftS"] == .6:
            original = expected.pop(key(row))
            for label in ("result4000", "result8000"):
                if row[label] != original[label]:
                    raise ValueError(f"Baseline checkpoint changed for {key(row)} at {label}")
    if expected:
        raise ValueError("Missing baseline comparisons")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--jobs", type=int, default=2)
    args = parser.parse_args()
    for hz in (HZ, HZ * 2):
        verify_motion(hz)
    with ProcessPoolExecutor(max_workers=args.jobs) as pool:
        rows = list(pool.map(run, product(CASES, (EVENTS, SLOW))))
    check_baseline(rows)
    with (ROOT / "slow_lift.csv").open("w", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=list(rows[0]), lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)
    for duration in (.6, 1.2):
        cases = [r for r in rows if r["liftS"] == duration]
        delivered = sum(r["result4000"] == "delivered" and not r["review"] for r in cases)
        print(duration, "s lift,", delivered, "deliveries,", sum(r["review"] for r in cases), "to review")


if __name__ == "__main__":
    main()
