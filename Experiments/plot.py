"""Build the figure from published MuJoCo trial rows only. Requires matplotlib."""

from pathlib import Path
import csv
from statistics import mean
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.colors import LinearSegmentedColormap


def read(name):
    with Path(name).open(encoding="utf-8") as f:
        return [
            {k: v if k == "design" else float(v) for k, v in row.items()}
            for row in csv.DictReader(f)
        ]


rows = read("trials.csv") + read("checks.csv") + read("sensitivity.csv")
ink = "#162f3f"
soft = "#536879"
pool = "#047564"
sand = "#d46129"
grid = "#d7e1e6"
blue = "#325ea0"
plt.rcParams.update(
    {
        "font.family": "DejaVu Sans",
        "font.size": 11,
        "text.color": ink,
        "xtick.color": soft,
        "ytick.color": ink,
    }
)
fig = plt.figure(figsize=(14, 7.1), facecolor="white")
fig.text(
    0.044,
    0.918,
    "PELLET GRIPPER      /      MUJOCO   3.3.7      /      SIMULATION ONLY",
    color=pool,
    size=10,
    weight="bold",
)
fig.text(0.044, 0.844, "What reaches the receiving tray?", size=25, weight="bold")
fig.text(
    0.044,
    0.79,
    "132 spheres per run   •   6 mm diameter   •   32° opening per jaw   •   Paired initial layouts",
    size=12,
    color=soft,
)
fig.text(0.044, 0.695, "01   Mean counts across five layouts", weight="bold", size=14)
fig.text(
    0.044,
    0.645,
    "Seed 42–46   /   Maximum 132   /   Finer-step check excluded",
    color=soft,
)
ax = fig.add_axes([0.18, 0.22, 0.385, 0.38])
groups = [
    ("V1", "Baseline"),
    ("V2", "Taller guards"),
    ("V3", "Wider floors"),
    ("V4", "Longer floors"),
    ("inset", "3 mm inset"),
    ("no-guard", "No end guards"),
    ("wide-gap", "6.6 mm gap"),
]
for i, (design, label) in enumerate(groups):
    group = [r for r in rows if r["design"] == design and r["hz"] == 4000]
    assert len(group) == 5
    d, a, p = [mean(r[k] for r in group) for k in ["delivered", "arrived", "pickup"]]
    ax.barh(i, d, color=pool, height=0.5)
    ax.barh(i, a - d, color=blue, height=0.5, left=d)
    ax.barh(i, p - a, color=sand, height=0.5, left=a)
    ax.text(p + 1, i, f"{d:.1f} / {p:.1f}", va="center", weight="bold", size=10)
ax.set_xlim(0, 66)
ax.set_xticks([0, 10, 20, 30, 40, 50])
ax.set_yticks(range(len(groups)), [g[1] for g in groups])
ax.invert_yaxis()
ax.grid(axis="x", color=grid, lw=0.7)
ax.set_axisbelow(True)
ax.spines[:].set_visible(False)
ax.tick_params(length=0, pad=8)
for x, c, t in [
    (0.044, pool, "Delivered"),
    (0.163, blue, "Arrived, undelivered"),
    (0.34, sand, "Lost in transit"),
]:
    fig.text(x, 0.12, "■", size=13, color=c)
    fig.text(x + 0.018, 0.12, t, size=10)
fig.text(
    0.044,
    0.065,
    "Labels show delivered / lifted. Control cases change one baseline feature.",
    size=10,
    color=soft,
)
fig.text(0.609, 0.695, "02   Mean delivered per run", weight="bold", size=14)
fig.text(0.609, 0.645, "Seeds 42–44   /   V1 geometry with varying gap", color=soft)
ax = fig.add_axes([0.686, 0.22, 0.255, 0.38])
griddata = []
for mu in [0.15, 0.3, 0.45]:
    cells = []
    for gap in [5.4, 5.8, 6.6]:
        group = [
            r["delivered"]
            for r in rows
            if r["seed"] <= 44
            and r["hz"] == 4000
            and r["design"] in ["V1", "wide-gap", "friction-gap"]
            and r["friction"] == mu
            and r["gap"] == gap
        ]
        assert len(group) == 3
        cells.append(mean(group))
    griddata.append(cells)
ax.imshow(
    griddata,
    aspect="auto",
    cmap=LinearSegmentedColormap.from_list("sea", ["#edf4f3", pool]),
    vmin=0,
    vmax=40,
)
for i, line in enumerate(griddata):
    for j, m in enumerate(line):
        ax.text(
            j,
            i,
            f"{m:.1f}",
            ha="center",
            va="center",
            weight="bold",
            size=17,
            color="white" if m >= 21 else ink,
        )
for s in [0.5, 1.5]:
    ax.axhline(s, color="white", lw=3)
    ax.axvline(s, color="white", lw=3)
ax.set_xticks(range(3), ["5.4", "5.8", "6.6"])
ax.set_yticks(range(3), ["0.15", "0.30", "0.45"])
ax.set_ylabel("Sliding friction  μ", labelpad=10)
ax.set_xlabel("Closed gap (mm)", labelpad=9)
ax.tick_params(length=0, pad=9)
ax.spines[:].set_visible(False)
fig.text(
    0.609,
    0.065,
    "Assumed geometry and contact properties. No hardware calibration.",
    size=10,
    color=soft,
)
fig.savefig("comparison.png", dpi=150)
