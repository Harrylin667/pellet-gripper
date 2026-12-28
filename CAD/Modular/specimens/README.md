# Printable workpieces · Modular V2.1

Import each binary STL in **millimetres at 100% scale**, with Z up. Every specimen is 16 mm tall, centred on X = Y = 0, with the base on Z = 0. The [simulation](../../../Experiments/Modular/) uses Y up. Align the printed X axis with the closing direction of the jaws.

| Footprint | 16 mm | 20 mm | 24 mm |
| --- | --- | --- | --- |
| Block, width along X and 16 mm depth | [box-16](box-16.stl) | [box-20](box-20.stl) | [box-24](box-24.stl) |
| Upright cylinder, outside diameter | [cylinder-16](cylinder-16.stl) | [cylinder-20](cylinder-20.stl) | [cylinder-24](cylinder-24.stl) |
| Hexagonal prism, width across flats | [hex-16](hex-16.stl) | [hex-20](hex-20.stl) | [hex-24](hex-24.stl) |

The hexagonal specimens have opposing flats normal to ±X and tips along ±Y. Their overall depth is 2 × width / √3. Orient the flat faces toward the jaws for the reference trials.

## Bench comparison

Measure the finished width, height, mass and friction against the actual finger surfaces. Record print orientation, material, infill, surface finish and starting offset for each trial. The masses in [check.json](check.json) use the simulator’s assumed bulk density of 1,600 kg/m³. Infill and print settings can change both mass and friction. The two simulated friction coefficients are modelling assumptions.

## Regenerate

From the repository root, using Python 3.12 in an isolated environment, run the commands below. They replace the STLs and report in this directory.

```sh
python -m pip install -r CAD/requirements.txt
python CAD/Modular/specimens/build.py
```

The [generator](build.py) checks each CadQuery solid, then reads the exported triangles. It verifies a single closed outward-facing mesh, edge pairing, bounds, volume and hexagon orientation. The cylinders have 360 segments around the rim. Their largest measured chord error is below 0.00046 mm. All nine mesh volumes differ from the nominal solid volumes by less than 0.006%. These are file checks. Printed dimensions still need measuring.
