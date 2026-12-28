import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fitGeometry } from '../Website/src/fit-check.js'

const report = (path) =>
  JSON.parse(
    readFileSync(
      new URL('../CAD/Modular/' + path + 'verification.json', import.meta.url),
    ),
  )
const cad = { ...report(''), ...report('mini/') }
test('Fit check matches closed tangent diameters and CAD first-touch angles', () => {
  for (const module of ['mini', 'groove', 'flat']) {
    const r = fitGeometry(module, 20, 0)
    assert.ok(
      Math.abs(r.touch - cad[module].first_touch_deg.cylinder) < 0.00001,
    )
    const { inner, flank } = cad[module].parameters_mm_deg
    const tangent = 2 * inner * Math.cos((flank * Math.PI) / 180)
    assert.equal(fitGeometry(module, tangent, 0).contact, true)
    assert.equal(fitGeometry(module, tangent - 0.001, 0).contact, false)
  }
  assert.ok(
    Math.abs(
      fitGeometry('mini', 16, 0).touch -
        cad.mini.first_touch_16_mm_deg.cylinder,
    ) < 0.0001,
  )
  assert.equal(fitGeometry('mini', 16, 0.54).contact, true)
  assert.equal(fitGeometry('mini', 16, 0.55).contact, false)
  assert.equal(fitGeometry('flat', 16, 0).contact, false)
  assert.equal(fitGeometry('groove', 16, 0).contact, false)
})
test('Fit sketches stop at contact or the residual opening throughout the control range', () => {
  for (const module of ['mini', 'groove', 'flat']) {
    for (let d = 140; d <= 240; d++) {
      const part = d / 10
      const first = fitGeometry(module, part, 0).touch
      for (const angle of [0, 0.25, 0.55, 1, 1.5, 2]) {
        const r = fitGeometry(module, part, angle)
        assert.ok(r.angle >= angle - 1e-8 && r.angle <= 24)
        assert.ok(r.sideGap >= 0)
        assert.equal(r.contact, first !== null && angle <= first + 1e-9)
        if (r.contact) assert.ok(r.sideGap < 1e-7)
        else assert.equal(r.angle, angle)
        for (let i = 0; i < r.points.length; i++) {
          const [x, z] = r.points[i],
            [u, v] = r.points[(i + 1) % r.points.length]
          for (let n = 0; n <= 25; n++) {
            assert.ok(
              Math.hypot(x + ((u - x) * n) / 25, z + ((v - z) * n) / 25 - 52) >=
                part / 2 - 1e-7,
            )
          }
        }
      }
    }
  }
})
