import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { analyzeGeometry } from '../Website/system/geometry.js'
import { parseMesh } from '../Website/system/mesh.js'
import { BoxGeometry } from 'three'

const cad = (file) =>
  readFileSync(new URL('../CAD/Modular/' + file, import.meta.url))
function fingers(name) {
  const load = (side) =>
    parseMesh(cad(name + '/' + side + '.stl'), side + '.stl')
  return { left: load('left'), right: load('right') }
}
function solve(pair, part = {}, left = {}, right = left) {
  const motor = { open: 24, stop: 0 }
  return analyzeGeometry(
    {
      spacing: 20,
      left: { ...motor, ...left },
      right: { ...motor, ...right },
      part: {
        shape: 'cylinder',
        width: 20,
        depth: 16,
        height: 16,
        x: 0,
        z: 52,
        yaw: 0,
        ...part,
      },
    },
    pair,
  )
}
function near(a, b, tol = 1e-4) {
  assert.ok(Math.abs(a - b) < tol, a + ' differs from ' + b)
}
function box(x, y, z, dx, dy, dz) {
  return new BoxGeometry(dx, dy, dz)
    .translate(x, y, z)
    .toNonIndexed()
    .getAttribute('position').array
}

test('Both real finger meshes agree with independent STEP first-contact angles', () => {
  for (const name of ['flat', 'groove', 'mini']) {
    const pair = fingers(name)
    const ref = JSON.parse(
      cad(name === 'mini' ? 'mini/verification.json' : 'verification.json'),
    )[name]
    for (const [width, checks] of [
      [20, ref.first_touch_deg],
      [16, ref.first_touch_16_mm_deg ?? {}],
    ]) {
      for (const [shape, angle] of Object.entries(checks)) {
        const r = solve(pair, { width, shape })
        assert.equal(r.collision, false)
        assert.equal(r.uncertain, false)
        assert.equal(r.opposed, true)
        assert.equal(r.floor, 1)
        for (const [jaw, sign] of [
          [r.left, -1],
          [r.right, 1],
        ]) {
          assert.equal(jaw.status, 'contact')
          near(jaw.angle, angle)
          const [x, z] = jaw.point
          assert(x * sign > 0 && jaw.pointY >= 1 && jaw.pointY <= 16)
          near(jaw.lever, Math.hypot(x - sign * 10, z))
          near(Math.hypot(...jaw.outward), 1)
          if (shape === 'cylinder') {
            near(Math.hypot(x, z - 52), width / 2)
            near(jaw.outward[0], x / (width / 2))
          }
        }
      }
    }
  }
})

test('A concave recess cannot be replaced by its enclosing rectangle', () => {
  const groove = fingers('groove')
  const empty = solve(groove, { width: 16 })
  assert.equal(empty.right.status, 'miss')
  assert.equal(empty.left.status, 'miss')
  const part = solve(groove, { width: 16, shape: 'box' })
  assert.equal(part.opposed, true)
  // One remaining stop can spoil a grasp, independent of the other motor.
  const asym = solve(
    fingers('mini'),
    { width: 16 },
    { stop: 0.54 },
    { stop: 0.55 },
  )
  assert.equal(asym.left.status, 'contact')
  assert.equal(asym.right.status, 'miss')
  assert.equal(asym.right.angle, 0.55)
  assert.equal(asym.opposed, false)
  assert.equal(asym.right.point, null)
})

test('Initial overlap, off-centre parts and independent opening limits', () => {
  const pair = fingers('flat')
  const a = solve(pair, { width: 24, x: 1 })
  assert(a.left.angle < a.right.angle)
  const b = solve(pair, { width: 24, x: 1 }, { open: 9 }, { open: 2 })
  assert.equal(b.right.status, 'blocked')
  assert.equal(b.right.angle, 2)
  assert.equal(b.left.status, 'contact')
  const c = solve(pair, { width: 24, x: -1 })
  near(c.right.angle, a.left.angle)
  near(c.left.angle, a.right.angle)
  const d = solve(pair, { shape: 'box', width: 24, depth: 8, yaw: 90 })
  assert.equal(d.left.status, 'miss')
  assert.equal(d.right.status, 'miss')
})

test('Only surfaces within the part height may touch, including thin lips', () => {
  const left = box(-11, 8, 52, 4, 10, 18)
  const right = box(11, 21, 52, 4, 4, 18)
  const gap = solve({ left, right })
  assert.equal(gap.right.status, 'miss')
  assert.equal(gap.left.status, 'contact')
  assert.equal(gap.overlap, 0)
  const lip = box(11, 9.11, 52, 4, 0.02, 18)
  const pair = { left, right: Float32Array.from([...lip, ...right]) }
  const result = solve(pair)
  assert(result.opposed)
  near(result.left.angle, result.right.angle)
  near(result.right.pointY, 9.11, 0.011)
  assert.equal(solve({ left: box(-11, 0, 52, 4, 10, 18), right }).floor, -5)
})

test('A jaw may hit only during the sweep, even when both endpoints clear', () => {
  // A 2 mm post centred at (10,52) sweeps through the remote 1 mm pin
  // when the right jaw opens 12 degrees. At 24° and 0° the jaw clears.
  const angle = (12 * Math.PI) / 180
  const pair = {
    left: box(-22, 9, 52, 3, 18, 4),
    right: box(10, 9, 52, 2, 18, 2),
  }
  const r = solve(pair, {
    width: 1,
    x: 10 + 52 * Math.sin(angle),
    z: 52 * Math.cos(angle),
  })
  assert.equal(r.right.status, 'contact')
  assert(r.right.angle > 12 && r.right.angle < 15)
  assert.equal(r.left.status, 'miss')
})

test('Jaw interference along the stroke uses actual triangles and vertical position', () => {
  const remote = { z: 200 }
  const left = box(0, 10, 45, 5, 8, 10),
    right = box(0, 10, 45, 5, 8, 10)
  const collision = solve({ left, right }, remote)
  assert.equal(collision.collision, true)
  assert(collision.collisionAt > 0 && collision.collisionAt < 1)
  const apart = solve({ left, right: box(0, 25, 45, 5, 8, 10) }, remote)
  assert.equal(apart.collision, false)
  // Overlapping bounds of a fork and its mating prong never suffice.
  const fork = Float32Array.from([
    ...box(0, 10, 39, 10, 8, 2),
    ...box(0, 10, 51, 10, 8, 2),
  ])
  const prong = box(0, 10, 45, 2, 8, 3)
  assert.equal(
    solve({ left: fork, right: prong }, remote, { open: 0.2 }).collision,
    false,
  )
})

test('Nested solids at the start are detected without crossing triangle edges', () => {
  const a = solve(
    { left: box(-30, 8, 52, 4, 16, 16), right: box(0, 8, 52, 30, 24, 30) },
    { width: 3 },
    { open: 0.1 },
  )
  assert.equal(a.right.status, 'blocked')
  const b = solve(
    { left: box(0, 9, 52, 4, 4, 4), right: box(0, 9, 52, 20, 12, 20) },
    { z: 200 },
    { open: 0.1 },
  )
  assert.equal(b.collisionAt, 0)
})

test('One component of a compound jaw may be entirely inside the other jaw', () => {
  const left = Float32Array.from([
    ...box(-60, 10, 50, 4, 5, 4),
    ...box(0, 9, 52, 4, 4, 4),
  ])
  const right = box(0, 9, 52, 20, 12, 20)
  const result = solve({ left, right }, { z: 200 }, { open: 0.1 })
  assert.equal(result.collision, true)
  assert.equal(result.collisionAt, 0)
})

test('Tilted pads can touch at opposite heights despite full bounding overlap', () => {
  const left = box(-11, 9, 52, 4, 16, 18)
  const right = box(11, 9, 52, 4, 16, 18)
  for (let i = 0; i < left.length; i += 3) {
    left[i] -= 0.5 * (left[i + 1] - 1)
    right[i] += 0.5 * (17 - right[i + 1])
  }
  const r = solve({ left, right }, { width: 24, height: 18 })
  assert(r.opposed)
  near(r.overlap, 16)
  near(r.contactHeightGap, 16)
  assert.equal(r.heightMismatch, true)
})

test('First-touch heights retain full surfaces and gaps between separate pads', () => {
  const low = box(-11, 2, 52, 4, 2, 18)
  const high = box(-11, 14, 52, 4, 2, 18)
  const left = Float32Array.from([...low, ...high])
  const right = box(11, 8, 52, 4, 4, 18)
  for (const fingers of [left, Float32Array.from([...high, ...low])]) {
    const r = solve({ left: fingers, right })
    near(r.contactHeightGap, 3)
    assert(r.heightMismatch)
  }
  const overlap = solve({ left, right: box(11, 9, 52, 4, 9, 18) })
  near(overlap.contactHeightGap, 0)
  assert(!overlap.heightMismatch)
  const miss = solve({ left, right }, { width: 8 })
  assert.equal(miss.contactHeightGap, null)
  assert(!miss.heightMismatch)
  for (const name of ['flat', 'groove', 'mini']) {
    const stock = solve(fingers(name), { width: 24, x: 1 })
    assert(stock.opposed)
    near(stock.contactHeightGap, 0)
    assert(!stock.heightMismatch)
  }
})
