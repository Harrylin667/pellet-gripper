"""V2.1 fixed geometry and placement checks, supplementing the 36 original cases."""
import argparse
from concurrent.futures import ProcessPoolExecutor
import csv
from itertools import product
import json

from simulate import EVENTS, FPS, HZ, MINI, RADIUS, ROOT, TARGET, mj, trial
from sensitivity import compare

# Reuse the original centered runs unmodified. Add centered Mini first, then
# compare all three sets of fingers at the same two lateral placement errors.
EXTRA = tuple(
    (m, obj, w, mu, dx)
    for dx, m, obj, w, mu in product((0, -2, 2), ("flat", "groove", "mini"),
                                      ("box", "cylinder", "hex"), (16, 20, 24), (.15, .65))
    if dx or m == "mini"
)


def simulate(case):
    *args, dx = case
    reference = trial(args, offset=dx)
    check = trial(args, hz=2 * HZ, offset=dx)
    reference["offset"] = dx
    result = compare(reference, check)
    params = {k: result.pop(k) for k in ("module", "object", "width", "mu")}
    return reference, dict(**params, offset=dx, **result)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--jobs", type=int, default=2)
    args = parser.parse_args()
    with ProcessPoolExecutor(max_workers=args.jobs) as pool:
        traces, rows = zip(*pool.map(simulate, EXTRA))
    archive = dict(dt=1/FPS, target=TARGET, radius=RADIUS, events=EVENTS, runs=traces,
                   hz=HZ, mujoco=mj.__version__, mini=dict(inner=MINI[0], flank=MINI[1], stem=6.6))
    (ROOT / 'extension.json').write_text(json.dumps(archive, separators=(',', ':'), allow_nan=False)+'\n')
    with (ROOT / 'extension.csv').open('w', newline='') as stream:
        writer = csv.DictWriter(stream, fieldnames=list(rows[0]), lineterminator='\n')
        writer.writeheader()
        writer.writerows(rows)
    for r in rows:
        if (r['result4000'] != r['result8000'] or
                max(r['penetration4000mm'], r['penetration8000mm']) > .25):
            print('Review', *r.values())
    print(len(traces), 'additional traces at', HZ, 'Hz, rechecked at', 2*HZ, 'Hz')


if __name__ == "__main__":
    main()
