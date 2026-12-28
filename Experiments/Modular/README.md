# V2 · Single-part grasp study

**Simulation only.** Can two interchangeable finger shapes lift a part 36 mm, carry it 96 mm and release it in an 18 mm radius target? The [replays](runs.json) cover both fingers, three shapes, three widths and two sliding friction coefficients. Each combination starts centered and upright once. Counts describe these specific cases. They cannot estimate real-world reliability. The [pellet study](../README.md) uses separate tooling and metrics.

## What changes the outcome?

| Delivered at 4 kHz | Box | Cylinder | Hexagonal prism | Total |
| --- | ---: | ---: | ---: | ---: |
| Flat pads | 2 / 6* | 2 / 6 | 0 / 6 | 4 / 18* |
| V-grooves | 4 / 6 | 3 / 6 | 2 / 6 | 9 / 18 |

\* **One result depends on the timestep.** The [half-step check](sensitivity.csv) repeats all 36 cases at 8 kHz. The flat pads lifted a 24 mm box at μ = 0.65 at both rates. At 8 kHz the box fell during transfer, and maximum numerical penetration reached 2.80248 mm during the cycle. Treat this case as unresolved. All other checkpoint labels agreed. Maximum penetration across the 4 kHz runs was 0.13123 mm. Label agreement alone cannot establish trajectory convergence.

- A 16 mm box fits between fully closed flat faces with 3.2 mm to spare. The V-profile reaches inward at the box corners, gripping it at both friction settings. A centered 16 mm cylinder still clears the grooves. For a centered circle, the closed groove admits a diameter of approximately 2 × 11.807746 × cos(35°) = 19.34 mm.
- At μ = 0.15 a 20 mm cylinder slips out of the flat fingers and completes transfer in the grooves. A rough static check for parallel pads gives a normal load of 0.024 / (2 × 0.052) ≈ 0.23 N per pad at saturation. The combined vertical friction limit is about 0.069 N, below this cylinder's 0.079 N weight. Angled contacts change the normal directions and moment arms. This estimate ignores dynamics and pad rotation.
- Both heads transfer the 20 mm box at μ = 0.65. Only the grooves carry the 20 mm hexagonal prism in that condition. Shape comparisons also change volume and mass.

## Reproduce

From the repository root, in a Python 3.12 environment. Tested with MuJoCo 3.3.7 and NumPy 2.2.6 on Linux, headless. The two generation commands replace the local data files. Use `--out` to write a separate copy. The sensitivity script always reads the shipped path `Experiments/Modular/runs.json`.

```sh
python -m pip install -r Experiments/requirements.txt
python Experiments/Modular/simulate.py --jobs 4
python Experiments/Modular/sensitivity.py --jobs 4
python -m unittest discover -s Experiments/Modular -v
```

The [tests](test_modular.py) check closed collision surfaces in world coordinates, the free payload and single actuator, mass and trajectory fields, placement checks, the sensitivity table and four live simulations. Contact trajectories may vary across platforms. For another rate, use e.g. `python Experiments/Modular/simulate.py --hz 8000 --out check.json`.

## Model and assumptions

- The [model builder](simulate.py) converts millimetres to SI. Y is up and Z is forward. With the table at Y = 0, the initial center is (0, 8, 52) mm. The target on the table is (96, 0, 52) mm. A free six-degree-of-freedom payload moves under gravity and contact. The program assigns carriage coordinates and velocities each step. It never attaches, advances by hand or resets the payload during the cycle.
- Width is 16, 20 or 24 mm. All parts are 16 mm tall. Box depth is 16 mm. Cylinder width is diameter. Hexagon width is across X flats, with corners at 30° + n × 60° in XZ. Density is assumed to be 1,600 kg/m³. MuJoCo computes mass and inertia. Sliding friction μ is 0.15 or 0.65 on part–finger contacts. The table has priority with μ = 0.45. Four-dimensional contacts include torsional friction with a coefficient of 0.12 mm.
- The pivots are at X = ±10 mm, Z = 0. Opposite Y axes and one equal-angle constraint approximate gearing. A single right-joint position servo uses a total limit of ±0.024 N·m, proportional gain 6 N·m/rad and derivative gain 0.035 N·m·s/rad. Each arm including its finger uses a common 12 g equivalent inertia model. Only the stems and heads have collision surfaces. The carriage follows a prescribed quintic profile. Drive sizing for the carriage, gear backlash, elastic pads and fabrication tolerances remain untested.
- At closure, the right stem spans X = 15.4–20.4, Y = 1–20.2, Z = 26–42 mm. The head spans Y = 1–17.2, Z = 40–64 mm with outer X = 20.4 mm. Inner X is 9.6 mm for flat pads and 11.807746 − |Z − 52| tan(35°) mm for grooves, split into two convex solids at Z = 52. The left finger mirrors the right.

## Replay contract

The integration rate is `hz`. Output is sampled every `dt` = 0.04 s. Each run has 88 frames from 0 to 3.48 s. Each frame stores the carriage X and Y offsets, mean jaw opening angle in degrees, part center X/Y/Z in mm and part quaternion in Three.js order [x, y, z, w]. Apply the angle positively to the right finger and negatively to the left around Y. Frame indices are zero-based.

| Frame | Event | Check |
| ---: | --- | --- |
| 0 | start | Fingers open at 24° |
| 15 | close | Closing command complete, lift starts |
| 30 | lift | `lifted` requires ≥32 mm center rise and ≤15 mm XZ offset from the moving grip center |
| 50 | arrive | `arrived` requires the lift check at every sampled frame from 30 through 50 |
| 65 | lower | Carriage down, opening command starts |
| 77 | release | Fingers commanded open |
| 87 | end | `delivered` requires arrival and a settled center during the final six frames |

Settling requires center height 7.5–8.5 mm, XZ error ≤18 mm and 3D displacement from the final center ≤0.25 mm throughout the final 0.20 s. A pass concerns the center only. It does not require a specific yaw or the entire footprint inside the circle. `peakLiftMm` and `finalErrorMm` use sampled frames. `maxTorqueNm`, `maxSkewDeg` and `maxPenetrationMm` use integration steps. The sensitivity table gives the last checkpoint passed, or `missed` if the lift failed.
