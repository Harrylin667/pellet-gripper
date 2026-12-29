import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseMesh } from '../Website/system/mesh.js'
import { preset, checked, effective } from '../Website/system/config.js'
import {
  vision,
  footprint,
  axisMotion,
  capacity,
  evaluate,
  poseAt,
} from '../Website/system/engine.js'

function jaw(s) {
  const name = 'flat/' + s + '.stl'
  return parseMesh(
    readFileSync(new URL('../CAD/Modular/' + name, import.meta.url)),
    name,
  )
}
const pair = { left: jaw('left'), right: jaw('right') }
const near = (a, b, eps = 1e-8) =>
  assert.ok(Math.abs(a - b) < eps, 'Expected ' + b + ', got ' + a)
const issues = (r) => r.problems.map((p) => p.id)
function cameraSetup() {
  const c = preset()
  Object.assign(c.part, { height: 20, width: 24 })
  Object.assign(c.camera, {
    width: 1000,
    height: 500,
    distance: 120,
    hfov: 90,
    pixelError: 2,
    minPixels: 20,
  })
  c.task.tolerance = 1
  return c
}

test('Projection uses distance to the top, square pixels, and both image bounds', () => {
  // At 90°, the top 100 mm below the lens spans 200 × 100 mm in the image.
  const c = cameraSetup()
  const v = vision(c)
  near(v.spanX, 200)
  near(v.spanZ, 100)
  near(v.mm, 0.2)
  near(v.pixels, 120)
  near(v.error, 0.4)
  near(v.delay, 1 / 30)
  near(v.minDist, 44)
  near(v.maxDist, 270)
  assert.equal(v.ok, true)
  // The exact recommended end points must be usable despite rounding.
  for (const d of [v.minDist, v.maxDist]) {
    c.camera.distance = d
    assert.equal(vision(c).ok, true)
    assert(!evaluate(c, pair).problems.some((p) => p.group === 'vision'))
  }
  for (const [d, id] of [
    [43.999, 'fov'],
    [20, 'fov'],
    [270.001, 'error'],
  ]) {
    c.camera.distance = d
    assert.equal(vision(c).ok, false)
    assert(issues(evaluate(c, pair)).includes(id))
  }
  c.camera.distance = 120
  c.camera.minPixels = 121
  assert(issues(evaluate(c, pair)).includes('pixels'))
  c.camera.minPixels = 20
  c.camera.z = c.part.z + 38
  assert(vision(c).inside)
  c.camera.z += 0.001
  assert(!vision(c).inside)
  c.camera.z = c.part.z
  c.camera.x = 89
  assert(!vision(c).inside)
  c.camera.enabled = false
  assert.equal(vision(c).delay, 0)
  assert.equal(evaluate(c, pair).status, 'pass')
})

test('Footprints distinguish diameter, block depth and hex flats at different yaw', () => {
  const part = { width: 24, depth: 12, yaw: 90 }
  assert.deepEqual(footprint({ ...part, shape: 'cylinder' }), [24, 24])
  const [w, d] = footprint({ ...part, shape: 'box' })
  near(w, 12)
  near(d, 24)
  const [a, b] = footprint({ ...part, shape: 'hex', yaw: 0 })
  near(a, 24)
  near(b, 16 * Math.sqrt(3))
  const [u, v] = footprint({ ...part, shape: 'hex', yaw: 30 })
  near(u, b)
  near(v, a)
})

test('Axis durations respect peak speed and acceleration, not mean speed', () => {
  // Independently differentiate quintic samples by centred differences.
  const pos = (u) => u ** 3 * (10 - 15 * u + 6 * u * u)
  for (const [speed, accel] of [
    [40, 10],
    [1000, 0.3],
  ]) {
    const r = axisMotion(100, { speed, accel })
    const n = 1000,
      dt = r.time / n
    let vmax = 0,
      amax = 0
    for (let i = 1; i < n; i++) {
      const prev = pos((i - 1) / n) * 100,
        next = pos((i + 1) / n) * 100
      vmax = Math.max(vmax, (next - prev) / (2 * dt))
      amax = Math.max(amax, (next + prev - 200 * pos(i / n)) / (1000 * dt * dt))
    }
    assert(vmax <= speed + 0.001 && amax <= accel + 0.001)
    near(amax, r.accel, 0.0001)
    assert(Math.abs(vmax - speed) < 0.001 || Math.abs(amax - accel) < 0.001)
  }
  assert.deepEqual(axisMotion(0, {}), { time: 0, accel: 0 })
})

test('Two independent jaws use the weaker motor, count both squeezes and apply the margin once', () => {
  // Aligned contacts: 2 N·cm × 50% at 50 mm gives 0.2 N. A 10 g
  // object with μ=0.5 and zero acceleration needs 0.0981 N per side.
  const c = preset()
  Object.assign(c.left, { torque: 2, eff: 50 })
  Object.assign(c.right, { torque: 4, eff: 100 })
  Object.assign(c.part, { mass: 10, mu: 0.5 })
  Object.assign(c.task, { margin: 2, grip: 0.01 })
  const contact = (sign) => ({
    point: [sign * 12, 52],
    outward: [sign, 0],
    status: 'contact',
    lever: 50,
  })
  const g = { opposed: true, left: contact(-1), right: contact(1) }
  const clock = { ax: 0, ay: 0 }
  const r = capacity(c, g, clock)
  near(r.available, 0.2)
  near(r.right, 0.8)
  near(r.demand, 0.1962)
  near(r.torque[0], 1.962)
  near(r.torque[1], 0.981)
  near(r.massLimit, 100 / 9.81)
  assert(r.ok)
  c.task.margin = 2.1
  assert(!capacity(c, g, clock).ok)
  c.task.margin = 2
  assert(!capacity(c, g, { ax: 0, ay: 1 }).ok)
  c.part.mu = 0
  assert(!capacity(c, g, clock).ok)
  c.task.mode = 'pinch'
  const pinch = capacity(effective(c), g, clock)
  near(pinch.demand, 0.02)
  assert(pinch.ok)
})

test('Independent drive speed and torque limits report the affected side', () => {
  const c = preset()
  c.left.rpm = 5
  c.right.rpm = 60
  c.right.torque = 0.15
  const r = evaluate(c, pair)
  const close = (1.875 * (c.left.open - r.geometry.left.angle)) / 30
  near(r.clock.durations.close, close)
  near(r.clock.durations.release, close)
  near(r.clock.durations.scan, 1 / c.camera.fps)
  assert.deepEqual(
    r.problems.filter((p) => p.id === 'weak').map((p) => p.side),
    ['right'],
  )
  assert.equal(r.status, 'fail')
  c.task.deadline = r.clock.time - 0.001
  assert(issues(evaluate(c, pair)).includes('slow'))
  c.task.deadline = r.clock.time + 0.001
  assert(!issues(evaluate(c, pair)).includes('slow'))
})

test('Two rotary drives alone can pinch, but cannot lift and translate a payload', () => {
  const c = preset()
  c.task.stage = 'none'
  const r = evaluate(c, pair)
  assert(issues(r).includes('liftAxis') && issues(r).includes('travelAxis'))
  c.task.stage = 'y'
  assert.deepEqual(issues(evaluate(c, pair)), ['travelAxis'])
  c.task.mode = 'lift'
  const up = evaluate(c, pair)
  assert.equal(up.status, 'pass')
  assert.equal(up.clock.durations.release, 0)
  const s = poseAt(c, up, 1)
  near(s.lift, c.task.lift)
  near(s.travel, 0)
  assert(s.held)
  c.task.mode = 'pinch'
  c.task.stage = 'none'
  const pinch = evaluate(c, pair)
  assert.equal(pinch.status, 'pass')
  near(
    pinch.clock.time,
    pinch.clock.durations.scan + pinch.clock.durations.close,
  )
  assert.equal(poseAt(c, pinch, 1).lift, 0)
  Object.assign(c.task, {
    mode: 'place',
    stage: 'xz',
    horizontal: 1,
    vertical: 1,
  })
  const short = issues(evaluate(c, pair))
  assert(short.includes('liftRange') && short.includes('travelRange'))
})

test('Kinematic preview respects failure, review and final release', () => {
  const c = preset()
  const r = evaluate(c, pair)
  assert.equal(r.status, 'pass')
  const start = poseAt(c, r, 0)
  near(start.left, c.left.open)
  assert(!start.held)
  const d = r.clock.durations
  const mid = poseAt(
    c,
    r,
    (d.scan + d.close + d.raise + d.move / 2) / r.clock.time,
  )
  near(mid.left, r.geometry.left.angle)
  near(mid.travel, c.task.travel / 2)
  near(mid.lift, c.task.lift)
  assert(mid.held)
  const end = poseAt(c, r, 1)
  near(end.right, c.right.open)
  near(end.travel, c.task.travel)
  near(end.lift, 0)
  assert(!end.held && end.placed)
  for (const example of ['heavy', 'short', 'cap']) {
    const cfg = preset(example)
    const trial = evaluate(cfg, pair, example !== 'cap')
    assert.equal(trial.status, example === 'cap' ? 'review' : 'fail')
    for (const u of [0, 0.3, 0.6, 1]) {
      const p = poseAt(cfg, trial, u)
      assert(!p.held && !p.placed)
      near(p.lift, 0)
      near(p.travel, 0)
    }
  }
  c.camera.distance = c.part.height
  const failed = poseAt(c, evaluate(c, pair), 1)
  near(failed.left, c.left.open)
  assert(!failed.held)
})

test('Configuration import rejects malformed dimensions and non-physical units', () => {
  for (const [group, field, value] of [
    ['part', 'width', NaN],
    ['part', 'mass', 0],
    ['part', 'mu', -0.1],
    ['part', 'shape', 'wire'],
    ['left', 'rpm', 0],
    ['right', 'torque', Infinity],
    ['left', 'stop', 24],
    ['right', 'eff', 101],
    ['camera', 'enabled', 'yes'],
    ['camera', 'width', 1920.5],
    ['task', 'margin', 0.99],
    ['task', 'speed', null],
  ]) {
    const c = preset()
    c[group][field] = value
    assert.throws(() => checked(c))
  }
  const c = preset()
  c.left.unknown = 'ignore'
  assert.equal(checked(c).left.unknown, undefined)
  assert.throws(() => checked({ ...c, spacing: 0 }))
})

test('A diagonally placed thin block must still resolve across its real short side', () => {
  const c = preset()
  Object.assign(c.part, { shape: 'box', width: 27, depth: 1, yaw: 45, mu: 1.5 })
  const r = evaluate(c, pair)
  assert.equal(r.status, 'fail')
  assert.ok(issues(r).includes('pixels'))
  near(r.camera.pixels, 1 / r.camera.mm)
  const [width, height] = r.sizing.resolution
  assert.ok(width > c.camera.width)
  assert.equal(width * 9, height * 16)
  Object.assign(c.camera, { width, height })
  assert.equal(vision(c).ok, true)
  Object.assign(c.camera, { width: width - 16, height: height - 9 })
  assert.equal(vision(c).ok, false)
})

test('Inverse sizing reproduces the force and deadline boundaries', () => {
  const c = preset()
  c.right.open = 32
  const { sizing } = evaluate(c, pair)
  assert.ok(sizing.massGrams > c.part.mass)
  assert.ok(sizing.rpm[1] > sizing.rpm[0])
  c.part.mass = sizing.massGrams * 1.0001
  assert.ok(issues(evaluate(c, pair)).includes('weak'))
  c.part.mass = sizing.massGrams * 0.9999
  c.right.rpm = sizing.rpm[1] * 0.9999
  assert.ok(issues(evaluate(c, pair)).includes('slow'))
  c.right.rpm = sizing.rpm[1] * 1.0001
  assert.equal(evaluate(c, pair).status, 'pass')
  c.task.deadline = 0.05
  assert.equal(evaluate(c, pair).sizing.rpm, null)
  c.camera.x = 500
  assert.equal(evaluate(c, pair).sizing.resolution, null)
  c.part.z = 450
  assert.equal(evaluate(c, pair).sizing.massGrams, null)
})

test('Flag a low fixed lens inside the lifting envelope and withhold transfer', () => {
  const c = preset()
  c.camera.distance = 60
  c.task.lift = 60
  const r = evaluate(c, pair)
  assert.equal(r.status, 'review')
  assert.ok(issues(r).includes('clearance'))
  assert.equal(poseAt(c, r, 1).travel, 0)
  c.camera.distance = 79
  assert.ok(!issues(evaluate(c, pair)).includes('clearance'))
  c.camera.enabled = false
  c.camera.distance = 60
  assert.equal(evaluate(c, pair).status, 'pass')
})
