"""V2 swappable fingers, frictional grasps on a prescribed X/Y carriage.

Run from any directory. Geometry and public output use millimetres, seconds,
degrees and grams. MJCF, angular controller and integration use SI.
"""
import argparse
from concurrent.futures import ProcessPoolExecutor
from itertools import product
import json
import math
from pathlib import Path

import mujoco as mj
import numpy as np

ROOT = Path(__file__).resolve().parent
FPS = 25
HZ = 4000
EVENTS = dict(start=0, close=15, lift=30, arrive=50, lower=65, release=77, end=87)
TARGET = (96, 0, 52)
RADIUS = 18
LIFT = 36
OPEN = math.radians(24)
TORQUE = .024
DENSITY = 1600
# X at the valley (mm) and flank angle relative to Z (degrees).
MINI = (8.8, 30)
CASES = tuple(product(("flat", "groove"), ("box", "cylinder", "hex"), (16, 20, 24), (.15, .65)))


def metres(*xyz):
    return " ".join(f"{v / 1000:.12g}" for v in xyz)


def prism(name, outline, bottom, top):
    """Convex extrusion, outline is a sequence of X,Z coordinates."""
    points = " ".join(metres(x, y, z) for y in (bottom, top) for x, z in outline)
    return f'<mesh name="{name}" vertex="{points}"/>'


def make_model(module, shape, width, mu, hz=HZ, *, offset=0, profile=MINI, mass_g=None):
    assets = []
    fingers = []
    for sign, name in ((-1, "left"), (1, "right")):
        # Same local coordinates as the Three.js rotors. The stem overlaps
        # the head in the CAD union; both geoms are on one rigid body.
        stem = 3.3 if module == "mini" else 2.5
        geoms = [f'<geom type="box" pos="{metres(sign*7.9,10.6,34)}" size="{metres(stem,9.6,8)}"/>']
        if module == "flat":
            geoms.append(f'<geom type="box" pos="{metres(sign*5,9.1,52)}" size="{metres(5.4,8.1,12)}"/>')
        elif module in ("groove", "mini"):
            inner, degrees = profile if module == "mini" else (11.807746, 35)
            for z in (40, 64):
                lip = inner - 12 * math.tan(math.radians(degrees))
                if lip <= 0 or inner >= 20.4:
                    raise ValueError("Invalid contact profile")
                corners = [(inner, 52), (20.4, 52), (20.4, z), (lip, z)]
                mesh = name + str(z)
                assets.append(prism(mesh, [(sign*(x-10), t) for x, t in corners], 1, 17.2))
                geoms.append(f'<geom type="mesh" mesh="{mesh}"/>')
        else:
            raise ValueError(module)
        # Fixed equivalent arm + tool inertia; no double counting of overlaps.
        fingers.append(f"""
          <body name="{name}" pos="{metres(sign*10,0,0)}">
            <inertial pos="{metres(sign*4,10,40)}" mass=".012" diaginertia=".000004 .000004 .0000015"/>
            <joint name="{name}" type="hinge" axis="0 {sign} 0" range="0 {OPEN}" damping=".0002"/>
            {''.join(geoms)}
          </body>""")

    depth = width
    if shape == "box":
        depth = 16
        obj = f'type="box" size="{metres(width/2,8,depth/2)}"'
    elif shape == "cylinder":
        obj = f'type="cylinder" size="{metres(width/2,8)}" euler="{math.pi/2} 0 0"'
    elif shape == "hex":
        depth = width * 2 / math.sqrt(3)
        angles = [math.radians(30 + 60 * i) for i in range(6)]
        corners = [(depth/2 * math.cos(t), depth/2 * math.sin(t)) for t in angles]
        assets.append(prism("hex", corners, -8, 8))
        obj = 'type="mesh" mesh="hex"'
    else:
        raise ValueError(shape)

    # Setting mass on the sole geom lets MuJoCo scale all principal moments
    # consistently for a homogeneous payload at the chosen weight.
    if mass_g is not None and (not math.isfinite(mass_g) or mass_g <= 0):
        raise ValueError("mass_g must be positive and finite")
    part_mass = (f'density="{DENSITY}"' if mass_g is None
                 else f'mass="{mass_g / 1000:.15g}"')
    xml = f"""<mujoco model="modular-pick">
      <compiler angle="radian"/>
      <option timestep="{1/hz}" gravity="0 -9.81 0" cone="elliptic" impratio="20"
              solver="Newton" iterations="50" tolerance="1e-9">
        <flag multiccd="enable"/>
      </option>
      <default>
        <geom friction="{mu} .00012 .00001" condim="4" solref=".0009 1" solimp=".97 .999 .0002"/>
      </default>
      <asset>{''.join(assets)}</asset>
      <worldbody>
        <geom name="table" type="plane" euler="{-math.pi/2} 0 0" size="0 0 .01" priority="1" friction=".45 .00012 .00001"/>
        <body name="carriage">
          <inertial pos="0 0 0" mass="1" diaginertia=".001 .001 .001"/>
          <joint name="rail" type="slide" axis="1 0 0" armature="100"/>
          <joint name="lift" type="slide" axis="0 1 0" armature="100"/>
          {''.join(fingers)}
        </body>
        <body name="part" pos="{metres(offset,8,52)}">
          <freejoint/>
          <geom name="part" {obj} {part_mass}/>
        </body>
      </worldbody>
      <equality>
        <joint joint1="right" joint2="left" solref=".0008 1" solimp=".999 .9999 .0001"/>
      </equality>
      <actuator>
        <position joint="right" kp="6" kv=".035" forcerange="-{TORQUE} {TORQUE}"/>
      </actuator>
    </mujoco>"""
    return mj.MjModel.from_xml_string(xml), depth


def command(hz, events=EVENTS):
    """Quintic smoothstep motion. Angle is a reference, never a kinematic constraint."""
    if hz < 3000 or hz % FPS:
        raise ValueError("Use at least 3000 Hz and an integer multiple of 25 Hz")
    frames = np.arange(events['end'] * (hz // FPS) + 1) * (FPS / hz)
    def step(start, end):
        u = np.clip((frames-start)/(end-start), 0, 1)
        return u**3 * (10 - 15*u + 6*u**2)
    x = TARGET[0] * step(events["lift"], events["arrive"])
    y = LIFT * (step(events["close"], events["lift"]) - step(events["arrive"], events["lower"]))
    angle = OPEN * (1 - step(2,13) + step(events["lower"], events["release"]))
    return np.column_stack((x / 1000, y / 1000, angle))


def classify(frames, events=EVENTS):
    """Classify from the exported trace, preserving failed drops at each checkpoint."""
    def held(frame):
        x, y, _, u, v, w = frame[:6]
        return v - 8 >= LIFT - 4 and math.hypot(u-x, w-TARGET[2]) <= 15
    def error(frame):
        return math.hypot(frame[3]-TARGET[0], frame[5]-TARGET[2])
    lifted = bool(held(frames[events["lift"]]))
    arrived = lifted and all(held(f) for f in frames[events["lift"]:events["arrive"]+1])
    settled = frames[-6:]
    delivered = arrived and all(error(f) <= RADIUS and 7.5 <= f[4] <= 8.5
                                and math.dist(f[3:6], frames[-1][3:6]) <= .25
                                for f in settled)
    return dict(lifted=lifted, arrived=arrived, delivered=delivered,
                peakLiftMm=round(max(f[4] for f in frames) - 8, 3),
                finalErrorMm=round(error(frames[-1]), 3))


def trial(case, hz=HZ, *, offset=0, profile=MINI, mass_g=None, events=EVENTS):
    module, shape, width, mu = case
    model, depth = make_model(*case, hz=hz, offset=offset, profile=profile, mass_g=mass_g)
    d = mj.MjData(model)
    d.qpos[2:4] = OPEN
    motion = command(hz, events)
    speeds = np.diff(motion[:, :2], axis=0) * hz
    stride = hz // FPS
    frames = []
    worst = peak = skew = 0.
    for n, (x, y, ref) in enumerate(motion):
        d.qpos[:2] = x, y
        if n % stride == 0:
            # Display a single opening angle for the mirrored, coupled pair.
            left, right = d.qpos[2:4]
            angle = math.degrees((left + right) / 2)
            qw, qx, qy, qz = d.qpos[7:]
            frames.append([round(x*1000,3), round(y*1000,3), round(angle,4),
                           *(d.qpos[4:7]*1000).round(3), *np.round([qx,qy,qz,qw], 6)])
            if n == len(motion)-1:
                break
        d.qvel[:2] = speeds[n]
        d.ctrl[0] = ref
        mj.mj_step(model, d)
        if d.ncon:
            worst = max(worst, -d.contact.dist.min()*1000)
        skew = max(skew, abs(d.qpos[2] - d.qpos[3]))
        peak = max(peak, abs(d.actuator_force[0]))
    if any(w.number for w in d.warning) or not np.isfinite(d.qpos).all():
        raise ArithmeticError("MuJoCo warnings or invalid state")
    return dict(module=module, object=shape, width=width, depth=round(depth,5), height=16,
                mu=mu, massG=round(model.body("part").mass[0]*1000,4), torqueNm=TORQUE,
                maxTorqueNm=round(peak,6), maxSkewDeg=round(math.degrees(skew),5),
                maxPenetrationMm=round(worst,5), **classify(frames, events), frames=frames)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=ROOT / 'runs.json')
    parser.add_argument("--jobs", type=int, default=2)
    parser.add_argument("--hz", type=int, default=HZ)
    args = parser.parse_args()
    with ProcessPoolExecutor(max_workers=args.jobs) as pool:
        runs = list(pool.map(trial, CASES, [args.hz]*len(CASES)))
    result = dict(dt=1/FPS, target=TARGET, radius=RADIUS, events=EVENTS, runs=runs,
                  hz=args.hz, mujoco=mj.__version__)
    args.out.write_text(json.dumps(result, separators=(',', ':'), allow_nan=False)+'\n')
    for d in runs:
        print(d['module'],d['object'],d['width'],d['mu'],d['delivered'],d['peakLiftMm'],
              d['finalErrorMm'],d['maxSkewDeg'],d['maxPenetrationMm'])


if __name__=='__main__':
    main()
