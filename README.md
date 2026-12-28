# Pellet Gripper · Design, simulation & optimization

**Lixun Lin** · ISE2117 · Industrial and Systems Engineering · The Hong Kong Polytechnic University

**[Live demo](https://harrylin667.github.io/pellet-gripper/) · [2D replay](https://harrylin667.github.io/pellet-gripper/?view=plan#lab)** · [简体中文](README_CN.md) · [Studio 01 design brief](DESIGN_PROMPT.md) · [Engineering handoff](CODEX_HANDOFF.md) · [Offline demo ZIP](https://github.com/Harrylin667/pellet-gripper/archive/refs/heads/gh-pages.zip) · [Course footage](Prototype/cycle.mp4) · [Engineering report](Documentation/Gripper-Engineering-Report.pdf) · [Drawing](CAD/scoops.pdf) · [Run the demo](#run-the-demo)

## Modular V2 · Will the part stay in the jaws?

**[Open the modular lab](https://harrylin667.github.io/pellet-gripper/#modular)** · [2D plan and elevation](https://harrylin667.github.io/pellet-gripper/?view=plan#modular) · [CAD and two A3 drawings](CAD/Modular/) · [Model and results](Experiments/Modular/)

[![The gripper carrying a cylinder using the grooved jaws in the interactive viewer](Documentation/Modular.jpg)](https://harrylin667.github.io/pellet-gripper/#modular)

**Simulated extension.** The existing scoop stays available for pellets. Two unbuilt finger pairs share the reconstructed arm holes. Both fingers are exchanged by hand. The older V2 label in the pellet studies refers to the tall-guard scoop only.

1. Pause at **Lift** with the default 20 mm cylinder and μ = 0.15. Switch between Flat and V-groove. Peak lift changes from 0.15 mm to 35.89 mm. **Jaw view** follows the fingertips. Drag the timeline to see the release.
2. Try [a 20 mm block](https://harrylin667.github.io/pellet-gripper/#modular/flat/box/20/0.65) and [a 20 mm hexagonal prism](https://harrylin667.github.io/pellet-gripper/#modular/groove/hex/20/0.65). The block arrives with either pair. Only the grooves deliver the hexagon under these assumptions.
3. Select any of 36 combinations or share its URL. The two step sizes agree on 35 outcomes. The flat 24 mm block at μ = 0.65 needs a repeat. The static calculation uses ideal flat contacts and does not resimulate the trace. CSV includes both step checks. JSON contains the selected 4 kHz run sampled at 25 Hz.

Before fabrication, verify hole centres, fastener length and the **0.4 mm wall** beside the counterbores on the real mechanism. The six freely moving part coordinates come from MuJoCo. The 36 mm lift, 96 mm transfer and 0.024 N·m drive limit are assumptions. Delivery counts describe selected conditions, with one initial placement per condition. No V2 hardware trials have been recorded.

The source branch is `feature/modular-v2`. After building, run `node Tests/modular.cjs` with Playwright Chromium installed to check both viewer modes. `npm test` independently verifies the archive and CAD dimensions. See [reproduction steps](Experiments/Modular/README.md#reproduce) for new physics runs.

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
