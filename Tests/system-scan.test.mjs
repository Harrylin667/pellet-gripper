import { test } from 'node:test'
import assert from 'node:assert/strict'
import { preset } from '../Website/system/config.js'
import { fromImage } from '../Website/system/scan-math.js'
const c = preset()
const trial = {
  frame: { source: 'camera', width: 3840, height: 2160, fps: 25 },
  work: { width: 1280, height: 720 },
  height: 18,
  mass: 20,
  mu: 0.4,
  mode: 'reference',
  reference: { width: 200 },
  mm: 20,
  part: {
    shape: 'box',
    cx: 650,
    cy: 380,
    width: 300,
    depth: 180,
    yaw: -30,
    fit: 0.98,
    issue: null,
  },
  usePosition: true,
}
test('Image scaling restores full-frame pixels and converts a measured centre to the correct table axes', () => {
  const { config, measurement } = fromImage(c, trial)
  assert.deepEqual(config.part, {
    shape: 'box',
    width: 30,
    depth: 18,
    height: 18,
    x: 1,
    z: 54,
    yaw: -30,
    mass: 20,
    mu: 0.4,
  })
  assert.equal(config.camera.width, 3840)
  assert.equal(config.camera.fps, 25)
  assert.equal(measurement.nativeWidthPx, 900)
  assert.equal(measurement.pixelsPerMm, 30)
  const stereo = fromImage(config, {
    ...trial,
    mode: 'camera',
    usePosition: false,
  })
  assert.deepEqual(stereo.config.part, config.part)
  const noShift = fromImage(c, { ...trial, usePosition: false })
  assert.equal(noShift.config.part.x, 0)
  assert.equal(noShift.config.part.z, 52)
  assert.deepEqual(noShift.measurement.estimatedCenterMm, [1, 54])
  assert.deepEqual(c, preset())
})
test('Reference object and a two-point ruler produce consistent dimensions and camera geometry', () => {
  const q = fromImage(c, {
    ...trial,
    mode: 'ruler',
    points: [
      [0, 0],
      [120, 160],
    ],
  })
  assert.deepEqual(q.config, fromImage(c, trial).config)
  assert.equal(q.measurement.scale.spanPx, 600)
  const flat = fromImage(c, {
    ...trial,
    part: { ...trial.part, shape: 'hex', yaw: 12 },
  })
  assert.equal(flat.config.part.width, 30)
  assert.equal(flat.config.part.yaw, 12)
  const cap = fromImage(c, {
    ...trial,
    part: { ...trial.part, shape: 'cylinder' },
  })
  assert.equal(cap.config.part.yaw, 0)
})
test('Block unsafe substitutions, invalid geometry, clipped objects and missing scale references', () => {
  for (const [patch, code] of [
    [{ mode: 'demo' }, 'mode'],
    [{ reference: trial.part }, 'reference'],
    [{ reference: { width: 200, issue: 'irregular' } }, 'reference'],
    [{ mode: 'ruler', points: [] }, 'points'],
    [
      {
        mode: 'ruler',
        points: [
          [0, 0],
          [1, 2],
        ],
      },
      'length',
    ],
    [{ mm: 0 }, 'length'],
    [{ mm: 400 }, 'size'],
    [{ height: 390 }, 'gap'],
    [{ mass: 0 }, 'material'],
    [{ mu: 4 }, 'material'],
    [{ part: null }, 'empty'],
    [{ part: { ...trial.part, issue: 'border' } }, 'border'],
    [{ part: { ...trial.part, issue: 'irregular' } }, 'irregular'],
    [{ part: { ...trial.part, depth: 15 } }, 'small'],
  ]) {
    assert.throws(
      () => fromImage(c, { ...trial, ...patch }),
      (e) => e.message === code,
    )
  }
  const left = preset()
  left.camera.x = -600
  assert.throws(() => fromImage(left, trial), /position/)
  assert.equal(
    fromImage(left, { ...trial, usePosition: false }).config.part.x,
    0,
  )
})
