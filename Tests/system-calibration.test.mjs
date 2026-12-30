import test from 'node:test'
import assert from 'node:assert/strict'
import {
  estimateCalibration,
  measurePart,
} from '../Website/system/calibrate.js'
import { preset } from '../Website/system/config.js'
import { vision } from '../Website/system/engine.js'

const sample = {
  width: 640,
  height: 360,
  distance: 280,
  partHeight: 18,
  mm: 20,
  a: [10, 20],
  b: [130, 20],
}

test('Camera calibration uses original image pixels and the height above the top surface', () => {
  const k = estimateCalibration(sample)
  assert.equal(k.span, 120)
  assert.equal(k.gap, 262)
  assert.equal(k.pixelsPerMm, 6)
  assert.ok(Math.abs(k.hfov - 23.0121083614) < 1e-9)
  // A 3:4:5 diagonal has the same scale as a horizontal or vertical reference.
  for (const b of [
    [10, 140],
    [82, 116],
  ])
    assert.deepEqual(estimateCalibration({ ...sample, b }), k)
  const larger = estimateCalibration({
    ...sample,
    width: 1280,
    height: 720,
    a: [20, 40],
    b: [260, 40],
  })
  assert.equal(larger.hfov, k.hfov)
  assert.equal(larger.pixelsPerMm, 12)
})

test('Calibration inverts the system vision model at common aspect ratios', () => {
  for (const [width, height] of [
    [640, 480],
    [1920, 1080],
    [1080, 1920],
    [2560, 1440],
  ])
    for (const hfov of [12, 58, 93, 122]) {
      const c = preset()
      Object.assign(c.camera, { width, height, hfov })
      const v = vision(c)
      const mm = v.spanX / 3
      const k = estimateCalibration({
        width,
        height,
        distance: c.camera.distance,
        partHeight: c.part.height,
        mm,
        a: [100, 150],
        b: [100 + width / 3, 150],
      })
      assert.ok(Math.abs(k.hfov - hfov) < 1e-10)
      assert.ok(Math.abs(v.mm * k.pixelsPerMm - 1) < 1e-10)
    }
})
test('Calibration rejects out-of-frame points, invalid lengths and impossible camera poses', () => {
  const bad = (args, message) =>
    assert.throws(() => estimateCalibration({ ...sample, ...args }), {
      message,
    })
  for (const mm of [0, -1, Infinity, NaN]) bad({ mm }, 'length')
  for (const a of [undefined, [-1, 0], [20, 400], [0, NaN], [642, 1]])
    bad({ a }, 'point')
  for (const distance of [18, 0, NaN, Infinity]) bad({ distance }, 'gap')
  for (const width of [0, 123.4, 16385]) bad({ width }, 'resolution')
  bad({ height: 31 }, 'resolution')
  bad({ b: [17, 20] }, 'short')
  bad({ b: [10, 20] }, 'short')
  bad({ mm: 10000 }, 'fov')
  bad({ mm: 0.01 }, 'fov')
})

test('The part ruler uses the reference scale without inferring a position by default', () => {
  const { pixelsPerMm } = estimateCalibration(sample)
  const m = {
    width: 640,
    height: 360,
    pixelsPerMm,
    a: [230, 120],
    b: [320, 240],
  }
  assert.deepEqual(measurePart(m), { width: 25 })
  assert.deepEqual(measurePart({ ...m, a: m.b, b: m.a }), { width: 25 })
  assert.deepEqual(
    measurePart({
      ...m,
      width: 1280,
      height: 720,
      pixelsPerMm: 2 * pixelsPerMm,
      a: [460, 240],
      b: [640, 480],
    }),
    { width: 25 },
  )
})

test('Opt-in midpoint follows the optical axis and the right/down X/Z convention', () => {
  const axis = { x: -10, z: 60 }
  const m = {
    width: 640,
    height: 360,
    pixelsPerMm: 6,
    a: [248, 180],
    b: [392, 180],
    axis,
  }
  assert.deepEqual(measurePart(m), { width: 24, ...axis })
  assert.deepEqual(measurePart({ ...m, a: [308, 150], b: [452, 150] }), {
    width: 24,
    x: 0,
    z: 55,
  })
  assert.deepEqual(measurePart({ ...m, a: [188, 210], b: [332, 210] }), {
    width: 24,
    x: -20,
    z: 65,
  })
})
test('Part measurement rejects incomplete, undersampled and out-of-range marks', () => {
  const m = {
    width: 640,
    height: 360,
    pixelsPerMm: 6,
    a: [248, 180],
    b: [392, 180],
  }
  const bad = (args, message) =>
    assert.throws(() => measurePart({ ...m, ...args }), { message })
  bad({ a: undefined }, 'point')
  bad({ a: [0, 361] }, 'point')
  bad({ b: [255, 180] }, 'short')
  bad({ width: 0 }, 'resolution')
  for (const pixelsPerMm of [0, Infinity, NaN, -6])
    bad({ pixelsPerMm }, 'scale')
  for (const pixelsPerMm of [0.1, 1000]) bad({ pixelsPerMm }, 'size')
  for (const axis of [
    { x: 501, z: 10 },
    { x: 0, z: -1 },
    { x: 0, z: 1001 },
    null,
    {},
  ])
    bad({ axis }, 'position')
})
