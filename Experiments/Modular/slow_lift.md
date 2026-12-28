# Does a slower lift help the 20 mm cylinder?

**Simulation result.** Doubling the upward stroke time left the same 9 of 12 cases delivered. The cycle took 4.08 s instead of 3.48 s. For this 8.0425 g cylinder at low friction, try the original V first.

| Finger pair | Assumed μ | 0.60 s lift | 1.20 s lift |
| --- | ---: | ---: | ---: |
| Mini V | 0.15 | 0 / 3 | 0 / 3 |
| Original V | 0.15 | 3 / 3 | 3 / 3 |
| Mini V | 0.65 | 3 / 3 | 3 / 3 |
| Original V | 0.65 | 3 / 3 | 3 / 3 |

Each count covers initial X positions of −2, 0 and +2 mm. These are fixed conditions, with no physical trials. The upright Ø20 × 16 mm cylinder retains the original density of 1,600 kg/m³. We stretched only the 36 mm vertical rise. At 25 Hz the lift checkpoint moves from frame 30 to 45. Transfer, lowering, opening and settling move 15 frames later with unchanged durations. The drive limit stays at 0.024 N·m.

## Why the difference is plausible

A quintic rise through height h in time T has peak acceleration 10h / (√3 T²). Doubling T cuts this from 0.577 to 0.144 m/s². Gravity still accounts for 78.90 mN. Following the carriage without slip would require peak upward forces of **83.54 and 80.06 mN** respectively.

For an ideal centred four-contact grasp, let q be the per-jaw opening and β the flank angle. The part centre lies at distance z forward of the pivot line. With a common horizontal resultant H per side, balancing the drive gives 2 × H × z = τ. Projecting each pair of radial contact normals onto the local closing axis gives a summed normal load per side of H cos(q) / cos(β). If all friction acts vertically, the corresponding support estimate is **μτ cos(q) / (z cos(β))**, with z in metres.

| Geometry at ideal contact | q | z | β | Support at μ = 0.15 |
| --- | ---: | ---: | ---: | ---: |
| Mini V | 3.009° | 52.597 mm | 30° | 78.92 mN |
| Original V | 0.440° | 52.078 mm | 35° | 84.39 mN |

The angles follow from the two symmetric flanks. For valley half-width b in mm, solve (b − 10 + 10 / cos(q) + 52 tan(q)) cos(β) = 10 and z = (52 + 10 sin(q)) / cos(q) in mm. Use b = 8.8 for Mini V and 11.807746 for the original V. This ideal estimate excludes contact compliance, changes in force distribution, servo dynamics and tangential loads in the horizontal plane. The small margins warrant bench tests.

## Numerical checks

The [paired results](slow_lift.csv) cover 24 conditions, each integrated at 4 and 8 kHz. All standard-speed checkpoint labels matched the existing archives. Both rates agreed on all labels, and maximum contact penetration stayed below 0.20 mm. **Failure trajectories still varied.** For centred Mini V at μ = 0.15 and 0.60 s lift, the centre rose 24.397 mm at the lift checkpoint at 4 kHz and 0 mm at 8 kHz. Both miss the 32 mm requirement. Use the classifications cautiously and avoid inferring precise slip distances.

After [installing the simulation dependencies](README.md#reproduce), regenerate the CSV from the repository root with `python Experiments/Modular/slow_lift.py --jobs 2`. The [script](slow_lift.py) checks commanded acceleration, phase alignment, mass, torque, lift classification and baseline agreement before writing.
