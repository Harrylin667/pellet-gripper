"""Check the full replay matrix at half the integration timestep."""
import argparse
from concurrent.futures import ProcessPoolExecutor
import csv
import json
from pathlib import Path

from simulate import CASES, HZ, ROOT, trial


def compare(reference, check):
    def status(row):
        if row["delivered"]:
            return "delivered"
        if row["arrived"]:
            return "arrived"
        if row["lifted"]:
            return "lifted"
        return "missed"

    return dict(
        **{k: reference[k] for k in ("module", "object", "width", "mu")},
        result4000=status(reference), result8000=status(check),
        penetration4000mm=reference["maxPenetrationMm"],
        penetration8000mm=check["maxPenetrationMm"],
        finalError4000mm=reference["finalErrorMm"],
        finalError8000mm=check["finalErrorMm"],
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=ROOT / "sensitivity.csv")
    parser.add_argument("--jobs", type=int, default=2)
    args = parser.parse_args()
    archive = json.loads((ROOT / "runs.json").read_text())
    references = archive["runs"]
    keys = tuple((r["module"], r["object"], r["width"], r["mu"]) for r in references)
    if keys != CASES or archive["hz"] != HZ or HZ != 4000:
        raise ValueError("Expected the complete 4000 Hz reference archive in runs.json")
    with ProcessPoolExecutor(max_workers=args.jobs) as pool:
        checks = pool.map(trial, CASES, [2 * HZ] * len(CASES))
        rows = [compare(a, b) for a, b in zip(references, checks)]
    with args.out.open("w", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=list(rows[0]), lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)
    sensitive = [r for r in rows if r["result4000"] != r["result8000"]]
    print(f"Checkpoint agreement in {len(rows)-len(sensitive)}/{len(rows)} cases")
    for row in sensitive:
        print(row)


if __name__ == "__main__":
    main()
