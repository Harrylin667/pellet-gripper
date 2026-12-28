# V2.1 workshop kit

[Download the ZIP](https://harrylin667.github.io/pellet-gripper/workshop.zip) · [A4 alignment sheets](alignment.pdf) · [Blank measurements](observations.csv)

This package contains the two Mini V fingers, the pair STEP and drawing, nine nominal test parts and a positioning reference. The design is unbuilt. Review [the mounting assumptions](../mini/README.md) before fabrication. The STEP pair and finger STLs are in assembly orientation. The [specimens](../specimens/README.md) are upright in print coordinates.

1. Choose the sample and measure its dimensions and mass. Record its actual surface. Printed infill, surface finish and layer direction can change the result. The simulated friction coefficients are trial settings.
2. Choose the A4 page. Pages 1–3 are 16 mm, 4–6 are 20 mm, and 7–9 are 24 mm. Each triplet uses X offsets of 0, −2 and +2 mm in that order. The transfer direction on the sheet is labelled +X and the tips point toward +Z. Align the four corner crosses across sheets. Use the carriage centre for X = 0. A positive offset moves the part towards the receiving zone.
3. Print at 100% with scaling disabled. Confirm the two reference scales measure 100 mm horizontally and 20 mm vertically. Align the target 96 mm from the nominal pickup centre. Transfer marks to the original surface. Paper under the part changes contact friction.
4. Use the outline matching the part. Width means the block width, cylinder diameter or distance across hex flats. The circular target accepts a settled centre within 18 mm, so the entire part need not fit inside the circle. The printed guides are for horizontal placement. Use a side view or a physical height gauge to check the lift.
5. Record actual observations on the sheet or in the blank CSV. On the [live lab](https://harrylin667.github.io/pellet-gripper/#modular) use **Bench log** to classify trials. Export before reloading. Keep all misses. Record repeated trials independently. No physical results are supplied.

Regenerate with `python CAD/Modular/bench/sheet.py` from the repository root after installing `CAD/requirements.txt`. The program expects the Mini V and specimen outputs to exist.
