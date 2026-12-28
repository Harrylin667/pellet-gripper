"""Probe flagged cases at two further timesteps without relabelling the original runs."""
import argparse
import csv
from concurrent.futures import ProcessPoolExecutor
import json
from payload import MASSES
from sensitivity import status
from simulate import ROOT, trial


def flagged():
    for g in MASSES:
        for r in json.loads((ROOT / f"payload-{g}.json").read_text())["runs"]:
            check = r["check"]
            label = status(r)
            if label != check["result"] or max(r["maxPenetrationMm"], check["penetrationMm"]) > .25:
                yield dict(mass_g=g, module=r["module"], object=r["object"], width_mm=r["width"],
                           mu=r["mu"], x_mm=r["offset"], result4000=label, result8000=check["result"],
                           overlap4000=r["maxPenetrationMm"], overlap8000=check["penetrationMm"])


def diagnose(row):
    case = (row["module"], row["object"], row["width_mm"], row["mu"])
    for hz in (12000, 16000):
        run = trial(case, hz, offset=row["x_mm"], mass_g=row["mass_g"])
        row[f"result{hz}"] = status(run)
        row[f"overlap{hz}"] = run["maxPenetrationMm"]
        row[f"lift{hz}"] = run["peakLiftMm"]
    return row


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--jobs", type=int, default=2)
    args = parser.parse_args()
    with ProcessPoolExecutor(max_workers=args.jobs) as pool:
        rows = list(pool.map(diagnose, flagged()))
    if not rows:
        raise SystemExit("No cases to diagnose")
    with (ROOT / "refinement.csv").open("w", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=list(rows[0]), lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)
    print(len(rows), "cases rechecked. The original flags are retained.")
