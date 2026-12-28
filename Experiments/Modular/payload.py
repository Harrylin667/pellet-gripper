"""Generate matched 4 and 8 kHz runs for fixed payload masses in grams."""
import argparse
from concurrent.futures import ProcessPoolExecutor
from itertools import product
import json
from time import monotonic

from simulate import EVENTS, FPS, HZ, RADIUS, ROOT, TARGET, mj, trial
from sensitivity import compare

MASSES = (4, 6, 8, 10, 12, 16)
GRID = tuple(product(("flat", "groove", "mini"), ("box", "cylinder", "hex"),
                     (16, 20, 24), (.15, .65), (-2, 0, 2)))


def sample(job):
    mass, (*case, offset) = job
    base = trial(case, offset=offset, mass_g=mass)
    half = trial(case, hz=2*HZ, offset=offset, mass_g=mass)
    row = compare(base, half)
    base["offset"] = offset
    base["check"] = dict(result=row["result8000"], penetrationMm=row["penetration8000mm"],
                         finalErrorMm=row["finalError8000mm"])
    return base


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--jobs", type=int, default=3)
    parser.add_argument("--masses", type=int, nargs="+", choices=MASSES, default=MASSES)
    args = parser.parse_args()
    start = monotonic()
    with ProcessPoolExecutor(max_workers=args.jobs) as pool:
        for mass in args.masses:
            runs = []
            for run in pool.map(sample, product([mass], GRID)):
                runs.append(run)
                if len(runs) % 27 == 0:
                    print(f"{mass} g | {len(runs)} of {len(GRID)} | {monotonic()-start:.1f}s", flush=True)
            data = dict(dt=1/FPS, target=TARGET, radius=RADIUS, events=EVENTS, runs=runs,
                        hz=HZ, mujoco=mj.__version__, massG=mass)
            out = ROOT / f"payload-{mass}.json"
            out.write_text(json.dumps(data, separators=(",", ":"), allow_nan=False)+"\n")


if __name__ == "__main__":
    main()
