"""Matched mechanism controls and one finer time-step sensitivity run."""

import csv
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from run import Config, simulate


def main():
    configs = [
        Config(design=label, seed=seed, **overrides)
        for label, overrides in [("no-guard", {"guard": 0}), ("wide-gap", {"gap": 6.6})]
        for seed in range(42, 47)
    ]
    configs.append(Config(hz=8000))
    with ProcessPoolExecutor(max_workers=3) as pool:
        rows = list(pool.map(simulate, configs))
    with Path("checks.csv").open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)


if __name__ == "__main__":
    main()
