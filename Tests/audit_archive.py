"""Offline v0.1 archive audit. Python standard library only. Does not run MuJoCo."""
import csv
import gzip
import json
import math
from pathlib import Path
from statistics import mean, stdev

DATA = Path(__file__).resolve().parents[1] / "Experiments"
EVENTS = ["settle", "open", "lower", "close", "pickup", "arrive", "release", "end"]


def check(condition, why):
    if not condition:
        raise ValueError(why)


def read_rows(name):
    with (DATA / name).open(encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def ids_from_frame(run, when):
    """Independently classify centers from saved coordinates in mm, rounded to 0.001 mm."""
    cfg = run["config"]
    frame = run["frames"][run["events"][when]]
    points = frame["balls"]
    found = set()
    for i in range(cfg["count"]):
        x, y, z = points[3 * i:3 * i + 3]
        if when == "end":
            inside = abs(x - 140) < 60 and abs(z - 40) < 50 and 0 < y < 22
        else:
            inside = (
                abs(x - frame["x"]) < cfg["width"] + cfg["gap"] / 2 - 1.6
                and 12 < z < 12 + cfg["length"]
                and frame["y"] < y < frame["y"] + 1.2 + max(16, cfg["guard"]) + cfg["diameter"] / 2
            )
        if inside:
            found.add(i)
    return found


def check_run(run, row, label):
    cfg, res, events = run["config"], run["result"], run["events"]
    joined = cfg | res
    check(joined.keys() == row.keys(), f"{label} CSV columns")
    for key, value in joined.items():
        actual = row[key] if key == "design" else float(row[key])
        check(value == actual, f"{label} {key} differs from CSV")
    check(run["diameter"] == cfg["diameter"], f"{label} diameter")
    marks = [events[e] for e in EVENTS]
    check(marks == sorted(set(marks)) and marks[0] > 0, f"{label} event order")
    check(len(run["frames"]) == marks[-1] + 1, f"{label} frame count")
    check(math.isclose(marks[-1] * run["dt"], res["cycle"]), f"{label} duration")
    for i, f in enumerate(run["frames"]):
        check(len(f["balls"]) == 3 * cfg["count"], f"{label} frame {i} length")
        check(all(map(math.isfinite, f["balls"])), f"{label} frame {i} coordinates")
    picked = ids_from_frame(run, "pickup")
    arrived = picked & ids_from_frame(run, "arrive")
    delivered = arrived & ids_from_frame(run, "end")
    for field, cohort, count in (
        ("pickup", picked, "pickup"),
        ("arrive", arrived, "arrived"),
        ("delivered", delivered, "delivered"),
    ):
        check(sorted(cohort) == run["ids"][field], f"{label} {field} IDs. Check rounding at boundaries.")
        check(len(cohort) == res[count], f"{label} {count} count")
    check(len(picked - arrived) == res["lost"], f"{label} lost")


def main():
    with gzip.open(DATA / "runs.json.gz", "rt", encoding="utf-8") as f:
        runs = json.load(f)
    tables = [(name, read_rows(name)) for name in ("trials.csv", "checks.csv", "sensitivity.csv")]
    check([len(rows) for _, rows in tables] == [20, 11, 32], "v0.1 study size")
    check(len(runs) == 63, "v0.1 replay count")
    check(runs[0] == json.loads((DATA / "replay.json").read_text()), "default replay")
    layouts = {}
    index = 0
    for name, rows in tables:
        for line, row in enumerate(rows, 2):
            r = runs[index]
            check_run(r, row, f"{name} line {line}")
            initial = r["frames"][0]["balls"]
            check(layouts.setdefault(row["seed"], initial) == initial, f"layout mismatch at {index}")
            index += 1
    summary = json.loads((DATA / "summary.json").read_text())
    check([d["design"] for d in summary] == ["V1", "V2", "V3", "V4"], "summary versions")
    for item in summary:
        rows = [r for r in tables[0][1] if r["design"] == item["design"]]
        check(sorted(int(r["seed"]) for r in rows) == list(range(42, 47)), "missing or repeated seed")
        def column(key):
            return [float(r[key]) for r in rows]
        p, d = column("pickup"), column("delivered")
        metrics = dict(n=len(rows), meanPickup=mean(p), sdPickup=stdev(p),
                       meanDelivered=mean(d), sdDelivered=stdev(d), meanLost=mean(column("lost")),
                       retention=sum(column("arrived")) / sum(p), delivery=sum(d) / sum(p),
                       cycle=mean(column("cycle")))
        for k, v in metrics.items():
            check(math.isclose(v, item[k]), f"{item['design']} {k}")
        print(f"{item['design']}: mean pickup {mean(p):.1f}, mean delivered {mean(d):.1f}")
    print(f"PASS: {index} replays, {len(layouts)} matched layouts, 4 summaries. No new physics run.")


if __name__ == "__main__":
    main()
