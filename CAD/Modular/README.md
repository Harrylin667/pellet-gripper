# Modular gripper · Replaceable fingers

## V2.1 · Mini V

[Finger pair, STEP and drawing](mini/) · [Nine printable specimens](specimens/) · [Positioning sheets and test notes](bench/) · [Workshop ZIP](bench/workshop.zip)

Mini V fits the same nominal mounting axes. The centred inscribed circle at closure shrinks from 19.345 mm to 15.242 mm. The 120° groove first touches a nominal Ø16 cylinder with only 0.545° travel remaining on each jaw. Check actual stop angle and backlash. The wider stem leaves a 1.2 mm counterbore side wall and extends 0.8 mm farther on each side. Check arm clearance, fastener seating and strength before fabrication. All modular fingers are unbuilt.

## V2 · Original flat and grooved pairs

Two unbuilt pairs reuse the nominal mounting axes in [the scoop study](../scoops.py). The older `CAD/V2` folder holds the tall-guard scoop variant. The new flat and grooved pairs live here.

[Dimensioned drawings, two A3 sheets](modules.pdf) · [Geometry checks](verification.json) · [Editable CadQuery model](fingers.py)

| Pair | Intended trial | Closed minimum gap | Gap at Z = 52 | STEP assembly | Individual STLs |
| --- | --- | ---: | ---: | --- | --- |
| Flat | Flat-sided blocks | 19.200 mm | 19.200 mm | [Pair](flat/pair.step) | [Left](flat/left.stl) · [Right](flat/right.stl) |
| V-groove | Upright round objects | 6.811 mm | 23.615 mm | [Pair](groove/pair.step) | [Left](groove/left.stl) · [Right](groove/right.stl) |

All dimensions are estimates in millimetres. Y points up, Z points forward and +X is the right jaw. Both formats use the closed assembly pose. The V faces are inclined 35° to Z, giving a 110° included angle. Their narrowest openings lie at Z = 40 and 64.

## Interface to check on the prototype

Manually swap both fingers together. Each has two Ø2.2 clearance holes along Y at |X| = 17.9 and Z = 30, 36. The Ø4.2 × 2 deep counterbores open from below. **Only 0.4 mm of material remains beside each counterbore.** Check print resolution, screw head fit and local strength before assembly.

The shoulder-to-arm distance is 17.2 mm. Expect longer M2 screws than on the scoops. Measure the actual arm, spacers, washers and nut engagement before choosing a length. Check nut access, protrusion, table clearance and linkage motion on the rig.

## What the checks establish

The generator reopens each STEP, compares solid volumes and centres, and checks oriented STL edges and signed volume. It measures finger-to-finger clearance every 1° from 0° to 24° around the Y axes at X = ±10, Z = 0.

First touch is the angle of **each jaw** as the pair closes on a rigid target centred at (0, 8, 52). The calculation checks CAD separation 0.01° above and overlap 0.01° below each predicted contact.

| Fixed target | Flat | V-groove |
| --- | ---: | ---: |
| 20 × 16 × 16 block (X × Y × Z) | 0.521° | 5.106° |
| Ø20 × 16 vertical cylinder | 0.441° | 0.512° |

These angles describe first geometric contact only. Slipping, self-centring, lift capacity and repeatability need bench trials. The models omit the linkage, fasteners, compliance and drive loads.

## Rebuild

From the repository root with Python 3.12, install the shared dependencies and regenerate the STEP, STL, JSON and PDF files in place.

```sh
cd CAD/Modular
python -m pip install -r ../requirements.txt
python fingers.py
```

Edit `Finger` and `variants()` in [fingers.py](fingers.py). Keep [sheets.py](sheets.py) and the parent CAD helper scripts together. Recheck the drawings and target assumptions after changing geometry.
