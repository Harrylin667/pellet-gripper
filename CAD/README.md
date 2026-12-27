# 06  /  Opposed scoop pair

[Review the A3 drawing](scoops.pdf) · [Assembly inventory](BOM.csv) · [Check results](verification.json)

![Generated views of the two scoops and their assumed dimensions](drawing-preview.png)

The reference shape follows the open and closed photographs in this repository and the loose scoop photograph IMG_1014. The project owner described a closing gap slightly below pellet diameter to reduce pinching while retaining pellets. The end guards limit lateral spill. **Every numeric input in this directory is assumed.** These are newly constructed study solids. No original SolidWorks assembly was available for conversion. Keep the files out of fabrication until the fasteners, dimensions, tolerances and actual motion have been measured.

## View a design

Open the two-body STEP file in a CAD viewer for solid inspection. Use the binary glTF file for a lightweight 3D view. Individual STL files preserve the closed pose and global origin. Select millimetres on STL import. STEP uses mm and glTF uses metres. Both bodies are named in the assembly exports.

| State | Difference from V1 | Solids | Web mesh | Individual meshes |
|---|---|---|---|---|
| V1 · photo-based reference | 16 mm width, 56 mm length, 10 mm guard | [STEP](V1/pair.step) | [GLB](V1/pair.glb) | [L](V1/left.stl) · [R](V1/right.stl) |
| V2 · proposed | Guard raised to 15 mm | [STEP](V2/pair.step) | [GLB](V2/pair.glb) | [L](V2/left.stl) · [R](V2/right.stl) |
| V3 · proposed | Each floor widened to 20 mm | [STEP](V3/pair.step) | [GLB](V3/pair.glb) | [L](V3/left.stl) · [R](V3/right.stl) |
| V4 · proposed | Each floor lengthened to 64 mm | [STEP](V4/pair.step) | [GLB](V4/pair.glb) | [L](V4/left.stl) · [R](V4/right.stl) |

The CAD scope is group 06. Other groups in the [inventory](BOM.csv) provide assembly context. A set means hardware is visible but individual quantities remain unknown. Gears and arms may be integrated components. Inventory rows indicate functions and are unsuitable as purchase quantities. The web assembly represents the drive separately. Source photos show successive stages of the mechanism, so the complete fitted assembly takes precedence for overall appearance.

## Geometry and design checks

The model origin lies on the floor underside midway between the projected gear axes. Y points up, Z points toward the free ends, and X points to the right in the front view. Each scoop rotates as a rigid unit about Y through its own pivot, X = ±10 and Z = 0. Closed right-hand dimensions are given in mm.

| Feature | Geometry |
|---|---|
| Floor | X from 2.7 to 18.7, Z from 12 to 68, Y from 0 to 1.2 |
| Long wall | Outermost 1.6 mm strip, 16 above floor |
| End guards | Both 1.6 thick, 10 above floor. Each ends 3 short of the inner edge, exposing a flat leading lip |
| Raised pad | 5 across X, 14 along Z, 3 high, centred at X = 17.9 and Z = 33 above long wall |
| Recesses | Ø2.2, Z = 30 and 36, centred on wall, depth 3. No nut trap, through-wall bore or thread assumed |

The pad is a **mounting placeholder**. The recesses reach the wall crown, which is thinner than the bore diameter, so fastener support needs redesign or evidence of the real connection. V3 shifts the pad outboard by 4 mm and requires an arm or interface change. V4 leaves the attachment fixed while increasing distal overhang. V2 adds guard material and may increase drag in a dense bed. Compare these effects experimentally before selecting a design.

Let g denote the closed gap, a the half pitch distance of the pivots, and z the distance from the pivot plane to a point on the inner edge in the closed pose. The lateral separation of two mirrored points at arm angle θ is

```text
G(z, θ) = 2 [a + (g/2 − a) cos θ + z sin θ].
```

For 0–35°, the nearest points on these solids are the inboard rear corners at z = 12. The midpoint opening uses z = 12 + length/2. These quantities diverge as the jaws open. The closed 5.4 mm gap leaves a nominal 0.6 mm difference from the assumed 6 mm sphere. This only checks straight passage between rigid edges. For retention check that **the largest measured loaded gap remains below the smallest pellet diameter**. A sphere can still wedge or leave through the ends. The end-guard setback makes contact tests at the corners especially useful.

## Rebuild and verify

The scripts were exercised with CPython 3.12, CadQuery 2.7.0 and ReportLab 4.4.10. Run the following from this directory in a fresh virtual environment. Use the environment's Python executable on your platform.

```sh
python -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
python -B scoops.py
```

Edit the `Design` dataclass and `designs()` in [scoops.py](scoops.py). The script regenerates all four directories, the dimensioned V1 PDF and the verification JSON. The drawing labels and projected edges derive from model parameters. Its page layout is tuned to V1 and may need adjustment for large geometry changes. Refresh the preview if Poppler is installed with `pdftoppm -scale-to 1260 -png -singlefile scoops.pdf drawing-preview`. If the assumptions change, update the web and physics inputs separately.

The generator stops on a failed check. Run with assertions enabled. It verifies:

- one valid solid per hand and agreement with the summed feature volumes after removing overlaps and bores
- a STEP round trip with two valid bodies, matching volumes and the specified minimum gap
- consistently oriented closed edges and signed volume within 0.01% for each binary STL
- two glTF meshes and metric extents along X, Y and Z
- actual solid-to-solid distance against the corner formula at eight arm angles for every design

These tests concern only the idealised scoop pair. They do not establish arm-to-bracket clearance, tooth engagement, printed mass, pellet count or jam resistance. The calculated volume assumes dense solids and excludes the rest of the assembly. For an as-built revision, collect the native parts and assembly, measure minimum and maximum pellet diameters, record the slot at both ends and centre under load, then measure pivot centres, arm attachment coordinates, pad seat and guard profile. Check open, mid-stroke and closed positions against orthogonal reference images.

## Complete visual assembly

The [closed](V1/Assembly-Closed.glb), [open at 32°](V1/Assembly-Open.glb) and [exploded](V1/Assembly-Exploded.glb) files were exported from the Three.js viewer. They include six groups and use metres. The drive and hardware are illustrative. The pad bores are present in the scoop solids but simplified in this assembly. The exploded offsets are for inspection only.
