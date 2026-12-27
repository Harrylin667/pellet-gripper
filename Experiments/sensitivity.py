"""Inspect guard setback, transfer time, and friction × throat-width sensitivity."""

import csv
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from run import Config, simulate


def main():
    configs = [Config(design="inset", seed=i, setback=3) for i in range(42, 47)]
    configs += [
        Config(design="fast", seed=i, guard=h, transfer=0.28)
        for h in [0, 10]
        for i in range(42, 45)
    ]
    # The 0.3 friction and 5.4 / 6.6 mm gap cells already exist in trials and checks.
    configs += [
        Config(design="friction-gap", seed=i, friction=mu, gap=g)
        for mu in [0.15, 0.30, 0.45]
        for g in [5.4, 5.8, 6.6]
        if not (mu == 0.3 and g != 5.8)
        for i in range(42, 45)
    ]
    with ProcessPoolExecutor(max_workers=4) as pool:
        rows = list(pool.map(simulate, configs))
    with Path("sensitivity.csv").open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)


if __name__ == "__main__":
    main()
