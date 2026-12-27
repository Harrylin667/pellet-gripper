"""SI-unit MuJoCo experiments with a prescribed, mirrored pair of rigid scoops."""

import argparse
import csv
import json
import math
import statistics
from dataclasses import asdict, dataclass, replace
from pathlib import Path
from concurrent.futures import ProcessPoolExecutor

import mujoco as mj
import numpy as np


# Public configuration: mm, degrees, seconds, and SI acceleration.
@dataclass(frozen=True)
class Config:
    design: str = "V1"
    seed: int = 42
    count: int = 132
    diameter: float = 6
    gravity: float = 9.81
    friction: float = 0.30
    angle: float = 32
    close: float = 0.36
    gap: float = 5.4
    width: float = 16
    length: float = 56
    guard: float = 10
    offset: float = 0
    hz: int = 4000
    setback: float = 0
    transfer: float = 0.52


PRESETS = {"V1": {}, "V2": {"guard": 15}, "V3": {"width": 20}, "V4": {"length": 64}}
FPS = 25
LIFT = 45
TRANSFER = 140


def validate(c):
    # The chosen ranges keep the boxes away from the source walls and each other.
    ranges = dict(
        count=(1, 400),
        diameter=(4, 8),
        gravity=(1, 15),
        friction=(0.02, 1),
        angle=(5, 35),
        close=(0.2, 1),
        gap=(1, 8),
        width=(10, 20),
        length=(36, 64),
        guard=(0, 20),
        offset=(-6, 6),
        hz=(3000, 8000),
        seed=(0, 2**32 - 1),
        setback=(0, 6),
        transfer=(0.24, 1),
    )
    for key, (lo, hi) in ranges.items():
        if not lo <= getattr(c, key) <= hi:
            raise ValueError(f"{key} must be in [{lo}, {hi}]")
    if c.hz % FPS:
        raise ValueError(f"hz must be a multiple of {FPS}")
    if any(abs(round(t * FPS) - t * FPS) > 1e-8 for t in (c.close, c.transfer)):
        raise ValueError("close and transfer must be a multiple of 0.04 s")
    a = math.radians(c.angle)
    reach = (
        10 + (c.width + c.gap / 2 - 10) * math.cos(a) + (12 + c.length) * math.sin(a)
    )
    near_z = 12 * math.cos(a) - (c.width + c.gap / 2 - 10) * math.sin(a)
    if max(reach, abs(c.offset) + reach) >= 60 or near_z <= -10:
        raise ValueError(
            "Jaw sweep could intersect tray. Reduce angle, length or offset."
        )


def initial_positions(c):
    rng = np.random.default_rng(c.seed)
    d = c.diameter
    pitch = 1.04 * d
    a = math.radians(c.angle)
    slots = []
    for z in np.arange(40 - int((50 - d * 0.55) / pitch) * pitch, 90 - d * 0.55, pitch):
        for x in np.arange(-int((60 - d * 0.55) / pitch) * pitch, 60 - d * 0.55, pitch):
            x1, z1 = np.array([x, z]) + rng.uniform(-0.018, 0.018, 2) * d
            # Keep the largest preset's downward path clear, including a small buffer.
            for s in [-1, 1]:
                lateral = s * (x1 - c.offset) - 10
                u = lateral * math.cos(a) - z1 * math.sin(a)
                v = lateral * math.sin(a) + z1 * math.cos(a)
                if (
                    min(2.7, c.gap / 2) - 10 - 0.57 * d
                    < u
                    < max(12.7, c.gap / 2 + c.width - 10) + 0.57 * d
                    and 12 - 0.57 * d < v < 76 + 0.57 * d
                ):
                    break
            else:
                slots.append([x1, 0.52 * d, z1])
    if len(slots) < c.count:
        raise ValueError(f"Monolayer supports {len(slots)} pellets for these settings.")
    return rng.permutation(slots)[: c.count]


def metres(*values):
    return " ".join(f"{v / 1000:.12g}" for v in values)


def box(x, y, z, w, h, l):
    return f'<geom type="box" pos="{metres(x, y, z)}" size="{metres(w / 2, h / 2, l / 2)}"/>'


def make_model(c):
    validate(c)
    xml = [
        f"""<mujoco model="pellet-pick">
    <option timestep="{1 / c.hz}" gravity="0 -{c.gravity} 0" solver="Newton"
            cone="elliptic" iterations="25" tolerance="1e-8"/>
    <default><geom friction="{c.friction} .00001 .000001" condim="3"
            solref=".0007 1" solimp=".94 .99 .0003"/></default>
    <worldbody>"""
    ]
    for x in [0, TRANSFER]:
        xml.append(box(x, -1, 40, 124, 2, 104))
        for s in [-1, 1]:
            xml.append(box(x + s * 61, 11, 40, 2, 22, 100))
            xml.append(box(x, 11, 40 + s * 51, 124, 22, 2))
    for s in [-1, 1]:
        # Three generalized coordinates per rigid assembly, about its own gear.
        xml.append(f"""<body pos="{metres(s * 10, 0, 0)}">
            <joint type="slide" axis="1 0 0" armature="100"/>
            <joint type="slide" axis="0 1 0" armature="100"/>
            <joint type="hinge" axis="0 1 0" armature="1"/>""")
        inner = c.gap / 2 - 10
        centre = s * (inner + c.width / 2)
        xml.extend(
            [
                box(centre, 0.6, 12 + c.length / 2, c.width, 1.2, c.length),
                box(
                    s * (inner + c.width - 0.8),
                    9.2,
                    12 + c.length / 2,
                    1.6,
                    16,
                    c.length,
                ),
            ]
        )
        if c.guard:
            for z in [12.8, 12 + c.length - 0.8]:
                xml.append(
                    box(
                        centre + s * (c.setback / 2 - 0.8),
                        1.2 + c.guard / 2,
                        z,
                        c.width - 1.6 - c.setback,
                        c.guard,
                        1.6,
                    )
                )
        xml.append("</body>")
    for p in initial_positions(c):
        xml.append(f"""<body pos="{metres(*p)}"><freejoint/>
            <geom type="sphere" size="{metres(c.diameter / 2)}" density="1400"/>
            </body>""")
    return mj.MjModel.from_xml_string("".join(xml) + "</worldbody></mujoco>")


def motion(c):
    """Prescribed coordinates sampled once per integration step, endpoints on video frames."""
    rows = [np.array([[0.0, LIFT, 0.0]])]
    events = {}
    phases = [
        ("settle", 0.24, 0, LIFT, 0),
        ("open", 0.24, 0, LIFT, c.angle),
        ("lower", 0.28, c.offset, 0.15, c.angle),
        ("close", c.close, c.offset, 0.15, 0),
        ("pickup", 0.32, c.offset, LIFT, 0),
        ("arrive", c.transfer, TRANSFER, LIFT, 0),
        ("release", 0.28, TRANSFER, LIFT, c.angle),
        ("end", 0.40, TRANSFER, LIFT, c.angle),
    ]
    frames = 0
    for key, seconds, x, y, a in phases:
        nf = round(seconds * FPS)
        u = np.linspace(0, 1, nf * (c.hz // FPS) + 1)[1:, None]
        p0 = rows[-1][-1]
        rows.append(p0 + (np.array([x, y, a]) - p0) * (u * u * (3 - 2 * u)))
        frames += nf
        events[key] = frames
    pose = np.vstack(rows)
    right = pose * [0.001, 0.001, math.pi / 180]
    return pose, np.hstack([right * [1, 1, -1], right]), events


def onboard(balls, c, x):
    """Centre inside closed jaw footprint and above the scoop underside."""
    return set(
        np.flatnonzero(
            (np.abs(balls[:, 0] - x) < c.width + c.gap / 2 - 1.6)
            & (balls[:, 2] > 12)
            & (balls[:, 2] < 12 + c.length)
            & (balls[:, 1] > LIFT)
            & (balls[:, 1] < LIFT + 1.2 + max(16, c.guard) + c.diameter / 2)
        )
    )


def in_bin(balls):
    return set(
        np.flatnonzero(
            (np.abs(balls[:, 0] - TRANSFER) < 60)
            & (np.abs(balls[:, 2] - 40) < 50)
            & (balls[:, 1] > 0)
            & (balls[:, 1] < 22)
        )
    )


def simulate(c, record=False):
    model = make_model(c)
    data = mj.MjData(model)
    pose, q, events = motion(c)
    qdot = np.diff(q, axis=0) * c.hz
    frames = []
    stride = c.hz // FPS
    worst = 0.0
    for i, (x, y, angle) in enumerate(pose):
        data.qpos[:6] = q[i]
        if i % stride == 0:
            idx = i // stride
            balls = data.qpos[6:].reshape(-1, 7)[:, :3] * 1000
            if record:
                frames.append(
                    dict(
                        x=round(x, 4),
                        y=round(y, 4),
                        z=0,
                        angle=round(angle, 4),
                        balls=balls.ravel().round(3).tolist(),
                    )
                )
            if idx == events["pickup"]:
                picked = onboard(balls, c, c.offset)
            if idx == events["arrive"]:
                held = picked & onboard(balls, c, TRANSFER)
            if idx == events["end"]:
                delivered = held & in_bin(balls)
                break
        data.qvel[:6] = qdot[i]
        mj.mj_step(model, data)
        if data.ncon:
            worst = max(worst, -data.contact.dist.min() * 1000)
    if any(w.number for w in data.warning) or not np.isfinite(data.qpos).all():
        raise ArithmeticError("Solver warning or invalid state. Discarding this trial.")
    result = dict(
        pickup=len(picked),
        lost=len(picked - held),
        arrived=len(held),
        delivered=len(delivered),
        cycle=events["end"] / FPS,
        maxPenetrationMm=round(float(worst), 4),
    )
    if record:
        ids = {
            k: sorted(map(int, v))
            for k, v in zip(
                ["pickup", "arrive", "delivered"], [picked, held, delivered]
            )
        }
        return dict(
            config=asdict(c),
            result=result,
            dt=1 / FPS,
            diameter=c.diameter,
            events=events,
            ids=ids,
            frames=frames,
        )
    return asdict(c) | result


def summarize(rows):
    """Sample spread across seeds, pooled fractions across pellets."""

    def frac(k, picked):
        return sum(r[k] for r in group) / picked if picked else None

    result = []
    for design in sorted({r["design"] for r in rows}):
        group = [r for r in rows if r["design"] == design]
        p = [r["pickup"] for r in group]
        d = [r["delivered"] for r in group]
        result.append(
            dict(
                design=design,
                n=len(group),
                meanPickup=statistics.mean(p),
                sdPickup=statistics.stdev(p) if len(p) > 1 else None,
                meanLost=statistics.mean(r["lost"] for r in group),
                meanDelivered=statistics.mean(d),
                sdDelivered=statistics.stdev(d) if len(d) > 1 else None,
                retention=frac("arrived", sum(p)),
                delivery=frac("delivered", sum(p)),
                cycle=statistics.mean(r["cycle"] for r in group),
            )
        )
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=Path("output"))
    parser.add_argument(
        "--batch", action="store_true", help="Run all four geometry presets"
    )
    parser.add_argument("--design", choices=PRESETS, default="V1")
    parser.add_argument(
        "--repeat", type=int, default=1, help="Consecutive seeds per design"
    )
    parser.add_argument("--jobs", type=int, default=1)
    for key, value in asdict(Config()).items():
        if key != "design":
            parser.add_argument(
                "--" + key,
                type=int if key in ("count", "seed", "hz") else float,
                help=f"default: {value}",
            )
    args = parser.parse_args()
    if args.repeat < 1 or args.jobs < 1:
        parser.error("Use positive repeat and jobs values.")
    custom = {
        k: v
        for k, v in vars(args).items()
        if k in asdict(Config()) and k != "design" and v is not None
    }
    if args.batch and set(custom).intersection(["width", "length", "guard"]):
        parser.error(
            "These dimensions are varied by --batch. Use a single design for overrides."
        )
    configs = []
    for name in PRESETS if args.batch else [args.design]:
        cfg = Config(design=name, **(PRESETS[name] | custom))
        if set(custom).intersection(["width", "length", "guard", "gap", "setback"]):
            cfg = replace(cfg, design=name + "*")
        configs.extend(replace(cfg, seed=cfg.seed + i) for i in range(args.repeat))
    for cfg in configs:
        validate(cfg)
        initial_positions(cfg)

    replay = simulate(configs[0], True)
    rows = [replay["config"] | replay["result"]]
    args.out.mkdir(parents=True, exist_ok=True)
    (args.out / "replay.json").write_text(
        json.dumps(replay, separators=(",", ":")), encoding="utf-8"
    )
    print(rows[0], flush=True)
    if len(configs) > 1:
        with ProcessPoolExecutor(max_workers=args.jobs) as pool:
            for row in pool.map(simulate, configs[1:]):
                print(row, flush=True)
                rows.append(row)
    with (args.out / "trials.csv").open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)
    summary = summarize(rows)
    (args.out / "summary.json").write_text(
        json.dumps(summary, indent=2) + "\n", encoding="utf-8"
    )
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
