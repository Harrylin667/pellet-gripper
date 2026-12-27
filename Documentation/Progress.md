# Validation record · 0.1

Reference branch main at e46e04c, development branch prototype/grip-lab. The two existing commits and the two original photographs remain intact. The public snapshot keeps the original main branch intact.

## Completed

- [x] A · Reviewed two submitted repository photographs, five additional HEICs, supplied project notes, the original README and a 13.8 s MOV. Created silent web media and preserved the two source JPGs.
- [x] A · Inventory and parametric solids for four scoop variants. Four STEP readbacks, eight closed STL meshes, four GLB pair checks and 32 separation checks in [verification.json](../CAD/verification.json). The V1 assembly GLBs show three schematic configurations with 127 rendered meshes each. The moving web model omits bore details inside the pad.
- [x] B · Six bilingual sections, 3D controls, assembly export, responsive charts, tolerance and force calculations, design comparison and real footage.
- [x] C · 63 archived solver runs. The trajectory packer reran each set of inputs and compared pickup, loss, arrival and delivery with saved rows. A separate local test used 70 balls, 6.2 mm diameter, 54 mm floors, 5.6 mm slot and seed 55. It returned 24 lifted, 24 arrived and 21 delivered. This integration check is excluded from the study.
- [x] C · Engineering report, drawing and project documentation. Source material and later technical contributions are distinguished.

## Tests run

- `npm test` · Nine Node tests cover closure, monotonic separation, finite-difference derivative, virtual work, tolerance stack, material and volume, CAD consistency, replay format and matched trial statistics.
- In `Experiments/` run `python -B -m unittest -v test_physics test_server`. Six solver/data tests and two service input tests. One reference trial was compared frame for frame.
- Browser · Chromium via Playwright with a software WebGL adapter. Both languages across six sections at 375, 768 and 1280 CSS pixels, 36 document-width checks. Manual visual review also used 393 and 1440 px. The scrollable data tables keep their own horizontal scroll. Video decoding, media navigation, zoom, camera presets, explode, component visibility, PNG, GLB, CSV, parameters, preset switching and JSON replay exports were exercised.
- Local service · A browser submitted a new configuration to the real Python solver. The integration test caught a form field collision with the built-in length property. It now checks the returned floor length and verifies rejection of a 64 mm long scoop at 35°.
- PDFs · Six report pages and one A3 scoop drawing. Text extraction and rendered layout review. Rebuild the report with `python Documentation/make_report.py` from the project root with reportlab and Pillow. Set INTER_DIR to the directory containing Inter_400Regular.ttf and Inter_700Bold.ttf.

To repeat browser checks with a standard Playwright setup, install Playwright locally without changing the manifest and install its Chromium binary. Run from the root after building.

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node Tests/browser.cjs
# Start python Experiments/serve.py in another terminal for this test
node Tests/local.cjs
```

## Open work

- [ ] Obtain native CAD, servo rating and calibrated measurements. Verify pivot alignment, guard setback, backlash, mounting and closing stops.
- [ ] Compare repeated physical cycles and dense-bed contacts. Model force limits and structural compliance before claiming jam reduction or motor capacity.
- [ ] Review course media permissions and personal attribution before any public release.
