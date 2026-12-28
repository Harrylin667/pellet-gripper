# Modular gripper · Single-part grasp study

## V2.2 · Varying payload independently of size

[8 g cylinder](https://harrylin667.github.io/pellet-gripper/#modular/groove/cylinder/20/0.15/8g) · [All 972 cases as CSV](https://harrylin667.github.io/pellet-gripper/payload.csv) · [Generator](payload.py) · [Independent checks](test_payload.py) · [Lift speed comparison](slow_lift.md)

**Simulation only.** Hold the geometry fixed and change the mass of the free body. MuJoCo scales its moments of inertia for a homogeneous solid. The same external shape with a hollow shell or eccentric ballast could behave differently. No material, friction measurement or physical load rating is implied. The original density-dependent V2.1 comparison stays available under **Auto**.

Each mass has 162 cases, with one 4 kHz run and an 8 kHz check per case. Each finger column counts confirmed deliveries from 54 conditions covering three shapes, three sizes, three X starts and two friction settings. The last three columns partition all 162 outcomes. Click a mass to inspect its JSON archive.

| Mass | Flat | Original V | Mini V | Delivered | Did not deliver | Review |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [4 g](payload-4.json) | 23 | 42 | 54 | 119 | 40 | 3 |
| [6 g](payload-6.json) | 19 | 42 | 54 | 115 | 45 | 2 |
| [8 g](payload-8.json) | 13 | 28 | 27 | 68 | 86 | 8 |
| [10 g](payload-10.json) | 9 | 21 | 26 | 56 | 98 | 8 |
| [12 g](payload-12.json) | 9 | 21 | 26 | 56 | 102 | 4 |
| [16 g](payload-16.json) | 6 | 21 | 26 | 53 | 102 | 7 |

**Choosing a first bench test.** Mini V delivered all 54 simulated combinations at each of 4 and 6 g. At 8 g and μ = 0.15, only the original V delivered the Ø20 mm cylinder at all three offsets. Selecting μ = 0.65 restores all three pairs in that case. Since the drive and prescribed motion are unchanged, these contrasts isolate assumed friction or mass at a fixed geometry. Changing shape can also change the distribution of inertia.

The lookup uses only the exact mass, or both neighbouring masses for an intermediate input. A finger is listed only if it delivered at every selected start and friction setting at every highlighted weight. This is a short list for testing. It gives no guarantee between points or beyond 4–16 g. **Both μ** changes only the comparison table. Playback keeps the chosen friction and X offset.

### Numerical review

The original V2.1 screen is unchanged. Of 972 added cases, 467 delivered, 473 did not and 32 require review. Fourteen changed checkpoint label between rates, 28 exceeded the 0.25 mm overlap threshold and ten met both criteria. In 11 cases the 4 kHz trace itself exceeded the threshold. For these the UI shows only the initial pose and omits unreliable distances. Extreme displacement in the raw files can be a numerical artefact. Retain the review column when analysing exports.

The [additional check](refine.py) repeated just those 32 cases at 12 and 16 kHz. In the [diagnostic CSV](refinement.csv), overlap and lift fields are millimetres. Sixteen cases passed both the label and overlap checks at these two finer steps. Thirteen agreed on the label but exceeded the overlap limit. The remaining three disagreed and also exceeded that limit. All 32 remain flagged in the original 4/8 kHz table. These diagnostics do not establish convergence.

The [slower lift study](slow_lift.md) separately tests the original density-based 8.0425 g cylinder. The same nine of twelve combinations delivered at both speeds. Those trials are outside the 972 fixed-mass cases.

## V2.1 · Extending the range to 16 mm

[Live viewer](https://harrylin667.github.io/pellet-gripper/#modular) · [Profile screen](screen.csv) · [Additional trajectories](extension.json) · [Step comparisons](extension.csv) · [CAD](../../CAD/Modular/mini/) · [Bench procedure](../../CAD/Modular/bench/)

**Simulation only.** The viewer joins the original 36 centred cases with 126 additional cases by finger, object, width, friction and X offset. The 162 combinations cover three finger pairs, three upright shapes, three widths, two friction settings and three starts at X = −2, 0 and +2 mm. Travel, drive and equivalent inertia are fixed. Each cell below counts deliveries across 18 conditions, with one deterministic start per condition.

| Width | Flat | Original V | Mini V |
| --- | ---: | ---: | ---: |
| 16 mm | 0 | 6 | 18 |
| 20 mm | 6 (2 more under review) | 12 | 9 |
| 24 mm | 3 (3 more under review) | 9 | 9 |

**What changed.** At 16 mm the original groove delivers the blocks. Mini V also carries the cylinders and hexagonal prisms. At 20 mm and μ = 0.15, only the original groove transfers the cylinder from all three starts. Using Mini V everywhere would lose these cases.

**How the profile was chosen.** [Eight profiles](screen.py) were tried at 4 kHz on the six centred 16 mm cases. Three passed all six. Among those three the selected valley half-width of 8.8 mm and flank angle of 30° gave the lowest maximum numerical penetration, 0.02791 mm. This is a numerical screening heuristic. These same six conditions appear in the table and do not provide independent validation. The tighter profile still has only 0.545° of theoretical closing travel per finger at first contact with a centred Ø16 cylinder.

**How to read the counts.** A replay shows the 4 kHz integration sampled at 25 Hz. Each condition also runs at 8 kHz. Flag it for review if the last successful checkpoint changes or peak numerical penetration exceeds 0.25 mm at either rate. This threshold is a diagnostic choice. Agreement alone cannot establish convergence. Across all 162 cases, 72 deliveries and 85 non-deliveries pass this filter. Five flat-finger cases at μ = 0.65 require review, covering all three starts for the 24 mm block and both offset starts for the 20 mm hexagon. Four change checkpoint labels. Exclude all five from delivery counts. No physical success rate follows from this grid.

## Original V2 · Centred starts only

**Simulation only.** Can two interchangeable finger shapes lift a part 36 mm, carry it 96 mm and release it in an 18 mm radius target? The [replays](runs.json) cover both fingers, three shapes, three widths and two sliding friction coefficients. Each combination starts centered and upright once. Counts describe these specific cases. They cannot estimate real-world reliability. The [pellet study](../README.md) uses separate tooling and metrics.

### What changes the outcome for the original 36 runs?

| Delivered at 4 kHz | Box | Cylinder | Hexagonal prism | Total |
| --- | ---: | ---: | ---: | ---: |
| Flat pads | 2 / 6* | 2 / 6 | 0 / 6 | 4 / 18* |
| V-grooves | 4 / 6 | 3 / 6 | 2 / 6 | 9 / 18 |

\* **One result depends on the timestep.** The [half-step check](sensitivity.csv) repeats all 36 cases at 8 kHz. The flat pads lifted a 24 mm box at μ = 0.65 at both rates. At 8 kHz the box fell during transfer, and maximum numerical penetration reached 2.80248 mm during the cycle. Treat this case as unresolved. All other checkpoint labels agreed. Maximum penetration across the 4 kHz runs was 0.13123 mm. Label agreement alone cannot establish trajectory convergence.

- A 16 mm box fits between fully closed flat faces with 3.2 mm to spare. The V-profile reaches inward at the box corners, gripping it at both friction settings. A centered 16 mm cylinder still clears the grooves. For a centered circle, the closed groove admits a diameter of approximately 2 × 11.807746 × cos(35°) = 19.34 mm.
- At μ = 0.15 a 20 mm cylinder slips out of the flat fingers and completes transfer in the grooves. A rough static check for parallel pads gives a normal load of 0.024 / (2 × 0.052) ≈ 0.23 N per pad at saturation. The combined vertical friction limit is about 0.069 N, below this cylinder's 0.079 N weight. Angled contacts change the normal directions and moment arms. This estimate ignores dynamics and pad rotation.
- Both heads transfer the 20 mm box at μ = 0.65. Only the grooves carry the 20 mm hexagonal prism in that condition. Shape comparisons also change volume and mass.

## Reproduce

From the repository root, in a Python 3.12 environment. Tested with MuJoCo 3.3.7 and NumPy 2.2.6 on Linux, headless. These generation commands replace local data files. The baseline sensitivity script reads `Experiments/Modular/runs.json`. To regenerate only the V2.1 additions, keep the original archives and run the screen and extension scripts after installing the requirements.

```sh
python -m pip install -r Experiments/requirements.txt
python Experiments/Modular/simulate.py --jobs 4
python Experiments/Modular/sensitivity.py --jobs 4
python Experiments/Modular/screen.py
python Experiments/Modular/extension.py --jobs 4
python Experiments/Modular/payload.py --jobs 4
python Experiments/Modular/refine.py --jobs 4
python Experiments/Modular/slow_lift.py --jobs 2
python -m unittest discover -s Experiments/Modular -v
```

To regenerate only V2.2, run the last three generators above, keeping the V2.1 archives. Run `npm run build` to export `dist/site/payload.csv` and the replay scripts. Each fixed-mass JSON contains 162 reference runs with the 8 kHz result, peak overlap and final error inside `check`.

The [extension tests](test_extension.py) cover the expanded grid, profile, offsets and selected reruns. The [baseline tests](test_modular.py) check closed collision surfaces in world coordinates, the free payload and single actuator, mass and trajectory fields, placement checks, the sensitivity table and four live simulations. Contact trajectories may vary across platforms. For another rate, use e.g. `python Experiments/Modular/simulate.py --hz 8000 --out check.json`.

## Model and assumptions

- The [model builder](simulate.py) converts millimetres to SI. Y is up and Z is forward. With the table at Y = 0, the initial center is (X offset, 8, 52) mm, with zero offset for the original archive. The target on the table is (96, 0, 52) mm. A free six-degree-of-freedom payload moves under gravity and contact. The program assigns carriage coordinates and velocities each step. It never attaches, advances by hand or resets the payload during the cycle.
- Width is 16, 20 or 24 mm. All parts are 16 mm tall. Box depth is 16 mm. Cylinder width is diameter. Hexagon width is across X flats, with corners at 30° + n × 60° in XZ. Density is assumed to be 1,600 kg/m³. MuJoCo computes mass and inertia. Sliding friction μ is 0.15 or 0.65 on part–finger contacts. The table has priority with μ = 0.45. Four-dimensional contacts include torsional friction with a coefficient of 0.12 mm.
- The pivots are at X = ±10 mm, Z = 0. Opposite Y axes and one equal-angle constraint approximate gearing. A single right-joint position servo uses a total limit of ±0.024 N·m, proportional gain 6 N·m/rad and derivative gain 0.035 N·m·s/rad. Each arm including its finger uses a common 12 g equivalent inertia model. Only the stems and heads have collision surfaces. The carriage follows a prescribed quintic profile. Drive sizing for the carriage, gear backlash, elastic pads and fabrication tolerances remain untested.
- At closure, the original right stem spans X = 15.4–20.4, Y = 1–20.2, Z = 26–42 mm. The head spans Y = 1–17.2, Z = 40–64 mm with outer X = 20.4 mm. Inner X is 9.6 mm for flat pads and 11.807746 − |Z − 52| tan(35°) mm for grooves, split into two convex solids at Z = 52. Mini V uses X = 14.6–21.2 mm for the stem and inner X = 8.8 − |Z − 52| tan(30°) mm for the head. The left finger mirrors the right.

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
