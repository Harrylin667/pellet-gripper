# Pellet Gripper · Design, simulation & optimization

**Lixun Lin** · ISE2117 · Industrial and Systems Engineering · The Hong Kong Polytechnic University

**[Live demo](https://harrylin667.github.io/pellet-gripper/) · [2D replay](https://harrylin667.github.io/pellet-gripper/?view=plan#lab)** · [简体中文](README_CN.md) · [Studio 01 design brief](DESIGN_PROMPT.md) · [Engineering handoff](CODEX_HANDOFF.md) · [Offline demo ZIP](https://github.com/Harrylin667/pellet-gripper/archive/refs/heads/gh-pages.zip) · [Course footage](Prototype/cycle.mp4) · [Engineering report](Documentation/Gripper-Engineering-Report.pdf) · [Drawing](CAD/scoops.pdf) · [Run the demo](#run-the-demo)

## Grip Lab V3.2 · Test a dual-motor gripper

**[Open the bench](https://harrylin667.github.io/pellet-gripper/system.html?lang=en)** · [2D view](https://harrylin667.github.io/pellet-gripper/system.html?lang=en&view=plan) · [Import guide, equations and tests](Website/system/)

**[Scan three sample parts](https://harrylin667.github.io/pellet-gripper/system.html?lang=en&demo=scan)** · [Print the A4 scale card](https://harrylin667.github.io/pellet-gripper/scale-card.pdf) · [Log a bench trial](https://harrylin667.github.io/pellet-gripper/system.html?lang=en&demo=bench)

Select the blue rectangle to estimate its footprint and angle from a synthetic overhead image. For your own photo, place a reference at the level of the part’s top face. Use separated, high-contrast shapes on a plain surface. Round outlines are treated as upright cylinders. Check the scale and enter height, mass and friction before testing one selected part. Manually record real outcomes under the same setup to compare the prediction with actual grasps. The last 500 trials across all setups stay in this browser when local storage is available. Export a CSV per setup for a durable record.

Choose a part and a task. Enter the working specifications of two rotary drives and an overhead camera, or calibrate with a known length in a photograph. Load your own fingers as STL or OBJ files. Everything is computed in the browser. The report covers field of view, first contact, the weaker drive, required torque, load and cycle time.

**[Find a setup for a block](https://harrylin667.github.io/pellet-gripper/system.html?lang=en&example=block&search=1)** · [Check a hexagonal part](https://harrylin667.github.io/pellet-gripper/system.html?lang=en&example=nut&search=1) · [Practice image measurement](https://harrylin667.github.io/pellet-gripper/system.html?lang=en&demo=measure)

**Find a setup** combines finger choice, orientation and nine placements. On the 22 g block example, 18 of 36 setups pass at all nine points. The highest-ranked pair is Mini V at 45°. For the 18 mm hexagon, the best combination passes at the centre and misses at six offsets. Inspect any cell, apply a qualifying setup or export every trial. These geometric and load estimates need bench validation. The earlier MuJoCo experiments remain available below.

## Modular V2.2 · Which fingers fit the load?

**[Try an 8 g cylinder](https://harrylin667.github.io/pellet-gripper/#modular/groove/cylinder/20/0.15/8g)** · [Download 972 simulations · CSV](https://harrylin667.github.io/pellet-gripper/payload.csv) · [Slow lift study](Experiments/Modular/slow_lift.md) · [Reproduce the study](Experiments/Modular/)

[![Interactive mass comparison at 20 mm diameter and friction coefficient 0.15](Documentation/Payload-en.jpg)](https://harrylin667.github.io/pellet-gripper/#modular/groove/cylinder/20/0.15/8g)

For a **20 mm cylinder at μ = 0.15**, all three pairs delivered 6 g from all three starts. Only the original V did so at 8 g. None delivered 10 g. Switch masses to compare the same instant, or try the other friction setting. All outcomes come from MuJoCo. Real payload limits remain unknown.

Use **Find fingers by weight** and enter a measured mass. For 7.4 g the table highlights 6 and 8 g and lists jaws that passed every selected start at both weights. No simulation is interpolated. Select **Both μ** to include two friction settings. An amber question mark flags numerical uncertainty. Of 972 new conditions, 32 require review, including 11 with 4 kHz contact errors large enough to withhold playback. The raw data remains available.

## Modular V2.1 · Picking up smaller parts

**[Try the gripper](https://harrylin667.github.io/pellet-gripper/#modular)** · [2D fallback](https://harrylin667.github.io/pellet-gripper/?view=plan#modular) · [Workshop ZIP](https://harrylin667.github.io/pellet-gripper/workshop.zip) · [CAD and drawings](CAD/Modular/) · [Simulation data](Experiments/Modular/)

[![Mini V lifting a 16 mm cylinder at the start of the transfer](Documentation/Modular-v21.jpg)](https://harrylin667.github.io/pellet-gripper/#modular)

**Simulation study.** The original scoop collects pellets. Three interchangeable pairs of fingers use the reconstructed mounting holes for individual parts. Change both fingers by hand. The older V2 label in the pellet study still means the tall-guard scoop.

1. Start with the **16 mm cylinder**. Switch between V-groove and Mini V at the lift frame. The original groove leaves room for a 19.34 mm circle at closure. Mini V reduces this to 15.24 mm. Across the 18 simulated 16 mm cases covering blocks, cylinders and hexagonal prisms, Mini V delivered 18 and the original groove delivered 6.
2. Try the [20 mm cylinder at μ = 0.15](https://harrylin667.github.io/pellet-gripper/#modular/groove/cylinder/20/0.15). Only the original groove delivers it from all three starting positions. These comparisons cover a fixed set of assumptions. The six centred 16 mm cases also informed the design.
3. In **Assembly check**, set the remaining opening to 0.55° per jaw. Even Mini V misses a centred 16 mm cylinder. Check backlash and real stop angles before fabrication. The new stem leaves a 1.2 mm wall beside the counterbore and requires 0.8 mm more room on each side. Strength and fit remain unverified.

The original Auto setting retains 162 MuJoCo replays with a 36 mm lift, 96 mm transfer and assumed drive limit of 0.024 N·m. Five flat-finger cases need numerical review. No physical trials of the interchangeable fingers have been recorded. Use the [nine printable parts](CAD/Modular/specimens/) and [alignment sheets](https://harrylin667.github.io/pellet-gripper/alignment.pdf) to plan a trial. **Bench log** stores actual observations only in the current tab. Export its CSV before reloading.

On `feature/modular-v2`, run `npm test` and `npm run build`. With Playwright Chromium installed, `node Tests/modular.cjs` checks both viewer modes. Run `node Tests/payload.cjs` for the mass controls and downloads. [Reproduce the physics runs](Experiments/Modular/README.md#reproduce).

## Physical scoop prototype

<table>
<tr><td width="50%"><img src="Prototype/pickup.gif" alt="Course rig closing, lifting and releasing a batch of colorful pellets"></td><td width="50%"><strong>57 pellets in one physical pickup.</strong><br><br>I designed the opposing scoops in SolidWorks, fabricated the parts by 3D printing, assembled the end effector and tested it on a course rig. The rail and lift were course equipment. The reported count is a single observation. The footage illustrates the mechanism without independently verifying the count.</td></tr>
</table>

## Why leave a gap?

The pellets roll away from a flat push. The two printed floors approach from opposite sides to gather them from below. I left a slot slightly smaller than one pellet between the closed floors to give the edges room to pass under pellets while limiting straight-through escape. Raised end guards contain sideways motion. The physical design aims to reduce pinching. Its jam rate remains unknown.

| Open jaws | Closed jaws |
|---|---|
| ![Open scoop assembly](gripper-open.jpg) | ![Closed gripper above the divider](gripper-closed.jpg) |

The [original description](Documentation/Original.md) and original photographs remain in the history. The [underside view](Prototype/IMG_2696.jpg) shows a meshing pair. Equal gearing and a rigid arm-to-scoop connection are reconstruction assumptions. The model turns the scoops about separate shafts to reproduce a V-shaped opening. The rail gear is a different mechanism.

## Run the demo

**[Download the demo ZIP](https://github.com/Harrylin667/pellet-gripper/archive/refs/heads/gh-pages.zip)**, extract it and open `index.html`. From a source build, open `dist/index.html` in a recent browser. WebGL 2 enables the full 3D viewer. Without WebGL 2, the overview uses rendered angles and the experiment shows plan and side views. Keep the extracted folder together. The independent offline build at `dist/index.html` embeds all assets. No account, package installation or network connection is needed for inspection and recorded playback. Use the Chinese switch in the header.

**From source** · With Node.js 22+ and Python 3 available, run these commands from the project root. The project was tested with Node 24 and Python 3.12 on Linux.

```sh
npm ci
npm test
npm run build
python3 -m http.server 4173 --bind 127.0.0.1 -d dist
```

Open [the local viewer](http://127.0.0.1:4173/). The [multi-file Pages build](http://127.0.0.1:4173/site/) loads the archive on demand. Publish the entire `dist/site/` directory with `.nojekyll`. Keep the local solver off the public host.

**Original scoop study**

1. **Overview** · Play the real cycle. The angle slider reversibly scrubs selected pellet IDs from the V1 closing stroke. Only the full Experiments replay represents the complete sequence.
2. **Assembly** · Drag to orbit, wheel to zoom, right-drag to pan. Try Base, Explode and the eye icons. Export visible geometry in GLB or save a PNG.
3. **Analysis** · Increase the slot until the tolerance margin reaches zero. Change torque and inspect midpoint force. The static cross-section shows the nominal closed geometry.
4. **Designs** · Compare three unbuilt proposals. Changes to geometry update the model and capacity proxy. Recorded trials remain separate.
5. **Experiments** · Compare seed 42 for V1, no end guards and a 6.6 mm gap. The time bar plays at half speed. There are 63 recorded runs in 17 conditions. CSV exports the main trials, and JSON saves the selected replay. The complete datasets are in [Experiments](Experiments/).
6. **Notes** · Review seven source photographs and the limits of the reconstruction.

### Run new contact simulations

Use Python 3.12 in an isolated environment. The demo ZIP contains only the static viewer. A fresh source checkout needs `npm ci` and `npm run build` first.

```sh
python -m venv .venv
# macOS / Linux
. .venv/bin/activate
# Windows PowerShell instead: .venv\Scripts\Activate.ps1
python -m pip install -r Experiments/requirements.txt
python Experiments/serve.py
```

Open [the local solver](http://127.0.0.1:4174/#lab). At the bottom of Experiments change the geometry, pellet count, friction, gravity, timings, lateral offset or seed. Select **Solve and replay**. The result is held in the active tab. Export JSON before closing it. The offline file generates a matching CLI command for the same parameter form. A local custom trial always uses 4 kHz. The 8 kHz refinement is available from the CLI.

For a batch use `python Experiments/run.py --batch --repeat 5 --jobs 4 --out output/study`. See [methods, constraints and tests](Experiments/README.md).

## What the simulations show

All dimensions are **assumed**, including diameter 6 mm, slot 5.4 mm, end guards 10 mm and one floor 16 × 56 mm. Five matched initial layouts per row. Counts are means. Only pickup includes sample standard deviation.

| Model | Lifted ± SD | Lost in transit | Delivered |
|---|---:|---:|---:|
| V1 · assumed reference, full guards | 36.2 ± 2.59 | 0.0 | 32.4 |
| V2 · 15 mm guards | 36.2 ± 2.59 | 0.0 | 33.2 |
| V3 · 20 mm wide floors | 36.6 ± 3.36 | 0.0 | 30.4 |
| V4 · 64 mm long floors | 50.4 ± 2.79 | 0.0 | 45.6 |
| V1 · 3 mm setback as in CAD | 34.4 ± 3.21 | 2.2 | 29.6 |
| V1 · end guards removed | 29.2 ± 3.11 | 6.8 | 20.8 |
| V1 · 6.6 mm slot | 26.4 ± 2.97 | 26.4 | 0.0 |

![Matched trials and friction sensitivity](Experiments/comparison.png)

V4 sweeps through more of the initial layer, but it intersects the virtual wall at the 35° inspection stop. Trials use 32°. A practical next step is to measure the actual travel envelope and jaw current before increasing length. The uncalibrated model prescribes jaw motion through one pre-cleared layer. It does not reproduce a deep bed, gear compliance, stalls or jamming. Refining the step size changed one reference count by one pellet. Avoid ranking designs on small differences.

## Engineering map

Use [the handoff](CODEX_HANDOFF.md) to reproduce the baseline. `python3 Tests/audit_archive.py` checks all 63 trajectories and counts against the CSV files with the Python standard library.

| Folder | Contents |
|---|---|
| [CAD](CAD/) | Four parametric STEP pairs, STL parts, GLB pairs, full illustrative assembly snapshots, A3 drawing and [BOM](CAD/BOM.csv) |
| [Prototype](Prototype/) | Original build stages converted to JPEG, silent crop and GIF from the user-supplied video |
| [Engineering](Engineering/README.md) | Geometry, force derivation, decision matrix and assumptions |
| [Website](Website/src/) | Three.js mechanism, user interface, offline build and local trial form |
| [Experiments](Experiments/) | Python / MuJoCo, loopback service, data, replay archive and statistics |
| [Tests](Tests/) | Node numerical checks and optional browser integration suites |
| [Documentation](Documentation/) | [Report](Documentation/Gripper-Engineering-Report.pdf), [validation record](Documentation/Progress.md) and third-party notices |

**Attribution** · I completed the physical project. The digital reconstruction, code, later experiments, and report were developed with AI assistance. The study solids were newly constructed from evidence and estimates. No original SolidWorks files were available. All three proposed designs require physical validation.
