# Pellet transfer study

**Simulation only.** MuJoCo 3.3.7 moves free rigid spheres through one prescribed cycle. These files contain 63 modeled runs. The reported **57 pellets** describe one physical pickup. The code uses no target count and never attaches pellets to the gripper.

![Design controls, mean cohort counts and gap versus friction heatmap](comparison.png)

## What the experiment says

The strongest contrast here comes from removing the barrier to escape. With 6 mm spheres, increasing the nominal closed gap from 5.4 to 6.6 mm allowed initially lifted particles to fall away before arrival. Removing both end guards also exposed a path out, even though the outer longitudinal walls were still present. Both findings depend on the chosen layout, trajectory and contact model. They suggest physical tests. They do not demonstrate freedom from wedging or determine an optimal gap.

Each row uses the **same five initial layouts**, seeds 42–46. All entries are particles per cycle. Only the pickup column shows sample standard deviation (denominator n − 1).

| Geometry | Pickup, mean ± SD | Lost in transit | Delivered | Source |
|---|---:|---:|---:|---|
| V1, nominal | 36.2 ± 2.59 | 0.0 | 32.4 | [trials](trials.csv) |
| V2, 15 mm end guards | 36.2 ± 2.59 | 0.0 | 33.2 | [trials](trials.csv) |
| V3, 20 mm wide floors | 36.6 ± 3.36 | 0.0 | 30.4 | [trials](trials.csv) |
| V4, 64 mm long floors | 50.4 ± 2.79 | 0.0 | 45.6 | [trials](trials.csv) |
| V1, 3 mm end-guard setback | 34.4 ± 3.21 | 2.2 | 29.6 | [sensitivity](sensitivity.csv) |
| V1, end guards removed | 29.2 ± 3.11 | 6.8 | 20.8 | [controls](checks.csv) |
| V1, 6.6 mm gap | 26.4 ± 2.97 | 26.4 | 0.0 | [controls](checks.csv) |

- V4 swept further through the seeded layer. A larger pickup comes with less side clearance, more material and extra load. The drive was forced through every move, so these counts give no evidence of adequate motor torque.
- V2 and V1 had identical pickups on these seeds. A delivery difference of 0.8 pellets is too small to promote as an improvement here.
- The friction × gap grid uses seeds 42–44 per cell. At μ = 0.30, 5.4 and 6.6 mm reuse the corresponding baseline and control rows. The other seven cells contribute 21 new rows. Changing μ affects **all** contact pairs. A zero at 6.6 mm across this grid does not establish a universal threshold.
- A transfer-time check changes only the 140 mm move, from 0.52 s to 0.28 s (six extra runs, seeds 42–44, guards present or absent). The peak acceleration magnitude of a cubic move is 6 × distance / time², about 3.11 vs 10.71 m/s². Mean transit loss remained zero with guards. Without them, means were 8.0 vs 7.33. Three seeds cannot establish a trend.
- A numerical check reran V1 seed 42 at 8 kHz. Pickup / delivery changed from 35 / 32 at 4 kHz to 36 / 33. Maximum modeled penetration during these runs was 0.2569 and 0.2539 mm respectively. The maximum across all saved runs reached 0.3004 mm, about 5% of the diameter. Differences on the scale of one pellet deserve caution. Further time-step refinement is needed to test convergence.

## Reproduce or vary the setup

Run from this directory. Tested on Linux with Python 3.12. No graphics device or display server is required. Use a clean environment. On Windows activate with `.venv\Scripts\activate`.

```sh
python -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
python -B -m unittest -v test_physics
python run.py --help
python run.py --out output/first
python run.py --batch --repeat 5 --jobs 4 --out output/sweep
python run.py --count 100 --angle 30 --close .40 --friction .25 --gap 5.6 --offset 1 --setback 3 --seed 91 --out output/custom
```

To **regenerate the checked-in data**, run the following commands here. They overwrite files with the same names. The plot is optional.

```sh
python run.py --batch --repeat 5 --jobs 4 --out .
python controls.py
python sensitivity.py
python -m pip install matplotlib==3.10.8
python plot.py
python -B -m unittest -v test_physics
```

The solver outputs the first configuration and seed as [replay.json](replay.json), independent of outcome. The bundled example is V1 seed 42. It samples 25 frames/s, with positions rounded to 0.001 mm. Each frame contains the gear-pair origin, unsigned arm angle in degrees and a flat array of XYZ sphere centers in stable ID order. `events` indexes the end of each phase. `ids` lists cohort membership. Counts use full precision before serialization. CSV rows contain input settings and outcomes. [summary.json](summary.json) aggregates only the four main designs. Fractions pool counts across seeds. Undefined fractions are null.

The scripts use SI units internally. CLI lengths are mm, angle is in degrees, gravity in m/s², `hz` is steps per second and times are seconds in 0.04 s increments. `--close` controls closing speed via duration. `--transfer` controls transit time. A custom geometry may change the available positions. The solver rejects an overfull monolayer, impossible time grid or potential wall strike. Results can change with solver version, floating-point platform and integration step.

## Assumptions and coordinate frame

1. **Bins and particles.** Two separate trays approximate the rig and divider. Interiors are 120 × 100 mm in XZ with centers (0,40) and (140,40), floor Y = 0 and 22 mm high walls. Up is +Y. Gravity is 9.81 m/s² downward. Each 6 mm sphere has assumed density 1400 kg/m³, mass ρπd³/6 ≈ 0.1583 g. Measure actual mass before making load estimates.
2. **Controlled setup.** Select 132 jittered sites without replacement on a 1.04-diameter grid. Exclude the vertical descent footprints of the largest preset with a radial buffer. In development, lowering a prescribed floor onto a random heap could pin spheres and produce several mm of numerical overlap. The single-layer setup isolates the sweep and delivery stages. Its counts cannot be extrapolated to a deep pile. The nominal, inset, gap and guard comparisons share each initial state. Changing diameter, offset or angle can change the layout.
3. **Geometry.** The mirrored floors rotate about (±10,0) in XZ. Closed floor occupies |X| = 2.7 to 18.7 mm, Z = 12 to 68 mm. Each floor is flat and 1.2 mm thick, with 16 mm tall outer wall and two 10 mm tall end guards, all walls 1.6 mm thick. Gross floor area per side is 896 mm². Clear plan between walls is 14.4 × 52.8 = 760.32 mm² per side, excluding the central slot. The main physics model extends end guards to the inner lip. The visual reconstruction uses an estimated **3 mm setback**. Five separate inset runs quantify this discrepancy. All dimensions here are assumptions. At 35° V4 would hit a tray wall. The 32° per-side angle keeps all four designs inside the tray.
4. **Motion.** Settle 0.24 s, open 0.24, lower 0.28 to 0.15 mm above the floor, close 0.36, lift 0.32 to 45 mm, translate 0.52, release 0.28 and wait 0.40. Total 2.64 s. Interpolation uses 3u² − 2u³ for normalized time u. At each step the model sets only six scoop coordinates and their velocities. Large joint armatures resist deflection during a step. The 132 sphere free joints evolve through gravity and contact alone.
5. **Contact.** The Newton solver uses elliptic friction cones, three-dimensional contact, sliding coefficient 0.30, contact time constant 0.7 ms and damping ratio 1. No rolling or torsional resistance, drivetrain compliance, force saturation, structural deformation, or collisions with the upper servo and links are modeled. `maxPenetrationMm` records the largest negative contact distance in magnitude, including particle pairs and tray contacts. A finite contact layer matters particularly when the clearance margin approaches this scale.

## Counting and validation

At the top of lift, collect particle IDs whose centers lie within the closed jaw footprint, between outer walls and above the underside up to the tallest rim plus one radius. At arrival intersect this cohort with the translated envelope. This spatial test can include a transient airborne pellet. Lost = picked − arrived. At the final frame count only arrived IDs whose centers are inside the target tray below its rim. This excludes pellets still on the scoops or outside the receiver. Retention = arrived / picked. Delivery = delivered / picked. Neither is a probability of successful cycles.

Measure the closed gap at both ends under load, end-guard setback, ball diameter distribution, pellet mass and real motion timing. Repeat the same fill and trajectory with and without guards, video-record release, and log lifted, dropped, delivered and jammed counts separately. Compare paired runs with uncertainty before tuning sensor or contact parameters. Reserve new layouts for validation.


## Offline trajectory archive

Run `python record.py` from this directory after creating the three tables. It re-simulates each of the 63 configurations, verifies pickup, arrival, losses and delivery against the CSVs and writes `runs.json.gz`. Rebuild the website from the repository root. The archive stores all four design groups and sensitivity checks. Browsers without gzip decompression support show the default V1 run only. The overview interpolates a subset of V1 seed 42 particles over the closing stroke for scale. Scrubbing backwards reverses playback. Only the Experiments page shows the full time sequence.

## Interactive local endpoint

Run `python Experiments/serve.py` at the project root with the solver dependencies installed and the HTML in `dist/index.html`. Open http://127.0.0.1:4174/#lab and scroll down to the trial form. This single-user, loopback-only service accepts numeric settings and returns one computed replay. It runs a 4 kHz simulation regardless of the currently viewed replay. It writes no result files. Save the selected replay as JSON in the browser. The CSV button exports the original design sweep. New results do not alter the historical table.

The offline HTML provides a CLI command based on the form instead. Run it at the root with the Python dependencies installed. The service checks the preset envelope and restricts guard height to 16 mm. The CLI supports additional numerical studies. Use a different output directory for each new study.
