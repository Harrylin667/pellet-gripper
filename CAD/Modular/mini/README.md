# Mini V · 16 mm targets

**Unbuilt V2.1 concept.** [Closed STEP pair](pair.step) · [Left STL](left.stl) · [Right STL](right.stl) · [A3 review drawing](mini.pdf) · [Checked dimensions](verification.json)

The two fingers bolt to the nominal [V2 mounting axes](../README.md). Y points up. Z points toward the tips. X = 0 is the symmetry plane. Lengths are in mm. Both STLs retain their closed assembly positions.

## Why a smaller V?

Each right-hand flank follows X = 8.8 − |Z − 52| tan(30°) from Z = 40 to 64. The left side mirrors it. This gives a 120° included angle. The narrowest lip spacing at closure is 2 × (8.8 − 12 tan(30°)) = **3.744 mm**. For a cylinder centred on X = 0, Z = 52, the relevant dimension is the diameter tangent to the four faces. It falls from 19.345 mm on the original V to **15.242 mm** here. A nominal Ø16 cylinder now contacts the fingers before they close completely.

| Stationary part, 16 mm tall | First touch per jaw |
| --- | ---: |
| 16 × 16 block | 5.269° |
| Ø16 cylinder | 0.545° |
| 16 across flats hexagonal prism | 2.345° |

These angles use ideal, centred parts resting on Y = 0. Printed dimensions, alignment and backlash may consume the cylinder's small closing margin. First touch alone cannot establish whether a part stays in the grip.

## Fit checks

- Each stem spans |X| = 14.6–21.2, Z = 26–42 and Y = 1–20.2. The head retains the 20.4 outer X limit and 1 mm nominal floor clearance.
- The Ø2.2 bores remain at |X| = 17.9, Z = 30 and 36. The underside Ø4.2 counterbores are 2 deep. Widening each stem from 5 to 6.6 increases side walls from 0.4 to **1.2 mm**. The web between counterbores is 1.8 mm.
- Each side of the stem extends 0.8 mm farther. Check clearance around the arm through its actual stroke. The shoulder-to-seat span is 17.2 mm. Verify screw length, engagement, clamp load, wall strength and table clearance on the rig.
- Each solid occupies 7.510 cm³ before allowing for infill. Weigh the printed parts and check drive response. The geometry check omits the linkage, fasteners, flexibility and loads.

## Rebuild and verify

From the repository root using Python 3.12 in an isolated environment, run the following commands. Keep the parent CAD helpers in place. Regeneration replaces the outputs in this folder only.

```sh
python -m pip install -r CAD/requirements.txt
python CAD/Modular/mini/build.py
```

[The generator](build.py) checks the reopened two-solid STEP, nominal interface, hole and wall sections, volume, STL edge pairing and signed mesh volume. It compares CAD separation with projected gaps at each degree from 0° to 24° and brackets contact by checking separation and overlap 0.01° on either side. In the JSON, `first_touch_deg` refers to the two original 20 mm reference parts. `first_touch_16_mm_deg` covers the three new targets.
