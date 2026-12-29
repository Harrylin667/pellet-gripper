import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { preset } from '../Website/system/config.js'
import { evaluate } from '../Website/system/engine.js'
import {
  parseMesh,
  mirrorMesh,
  transformMesh,
  bounds,
  MAX_TRIANGLES,
} from '../Website/system/mesh.js'
import {
  binaryStl,
  compile,
  decode,
  inspect,
  loadStock,
  readProject,
  saveProject,
} from '../Website/system/project.js'

const file = (jaw, side = 'right') =>
  readFileSync(
    new URL('../CAD/Modular/' + jaw + '/' + side + '.stl', import.meta.url),
  )
const mesh = (jaw, side) => parseMesh(file(jaw, side), 'jaw.stl')
const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-5, x + ' vs ' + y)
const config = () => ({ ...preset(), jaw: 'custom' })
const encode = (data) =>
  Buffer.from(data.buffer, data.byteOffset, data.byteLength).toString('base64')

test('Project stock references load both closed fingers from the bundled CAD and omit private model data', () => {
  for (const name of ['flat', 'groove', 'mini']) {
    const stock = loadStock(file(name).toString('base64'))
    assert.equal(stock.closed, true)
    assert.deepEqual(stock.pair.right, mesh(name))
    assert.deepEqual(stock.info.left, bounds(mesh(name, 'left')))
    const c = preset()
    c.jaw = name
    const text = saveProject(c, stock.pair)
    assert.deepEqual(Object.keys(JSON.parse(text)).sort(), ['config', 'format'])
    assert.deepEqual(readProject(text), { c })
  }
})

test('Single-finger slots apply the transform before mirroring and leave the source intact', () => {
  for (const side of ['left', 'right']) {
    const original = mesh('mini', side)
    const opposite = side === 'left' ? 'right' : 'left'
    const pose = {
      scale: 1.5,
      yaw: 2,
      dx: side === 'left' ? -1 : 1,
      dy: 3,
      dz: -5,
    }
    const result = compile(side, [{ mesh: original, pose }])
    assert.equal(result.closed, true)
    const moved = transformMesh(original, pose)
    assert.deepEqual(result.pair[side], moved)
    assert.deepEqual(result.pair[opposite], mirrorMesh(moved))
    assert.deepEqual(original, mesh('mini', side))
  }
})

test('Alignment convention puts each converted slot 1 mm above the table and 5 mm from the centre', () => {
  // Z-up part modelled in cm. In world coordinates after conversion the
  // box of this triangle spans X 10..30, Y 0..20, Z 20..60, before shifts.
  const right = new Float32Array([1, -2, 0, 3, -2, 2, 3, -6, 0])
  const left = mirrorMesh(right)
  const m = compile('two', [
    { mesh: left, pose: { scale: 10, up: 'Z', dx: 5, dy: 1, dz: 12 } },
    { mesh: right, pose: { scale: 10, up: 'Z', dx: -5, dy: 1, dz: 12 } },
  ])
  assert.deepEqual(m.info.left.max, [-5, 21, 72])
  assert.deepEqual(m.info.right.min, [5, 1, 32])
  for (const report of Object.values(m.info)) {
    assert.equal((report.min[2] + report.max[2]) / 2, 52)
    assert.equal(report.min[1], 1)
  }
  assert.equal(m.closed, false)
  const c = config()
  const { model } = readProject(saveProject(c, m.pair))
  assert.equal(model.closed, false)
  assert(
    evaluate(c, model.pair, model.closed).problems.some(
      (entry) => entry.id === 'openmesh',
    ),
  )
})

test('Closed-pair file splits in world coordinates, detects centre crossings and enforces work volume', () => {
  const right = mesh('groove'),
    left = mesh('groove', 'left')
  const both = new Float32Array([...right, ...left])
  const shifted = transformMesh(both, { dx: 45 })
  const m = compile('pair', [{ mesh: shifted, pose: { dx: -45 } }])
  assert(m.closed)
  assert.equal(m.info.right.triangles, right.length / 9)
  near(m.info.right.min[0], bounds(right).min[0])
  near(m.info.left.max[0], bounds(left).max[0])
  assert.throws(() => compile('pair', [{ mesh: shifted }]), /pair/)
  assert.throws(
    () => compile('pair', [{ mesh: both, pose: { dx: 10 } }]),
    /pair/,
  )
  assert.throws(
    () => compile('right', [{ mesh: right, pose: { dz: 5000 } }]),
    /range/,
  )
  assert.throws(
    () => inspect({ left, right: transformMesh(right, { dx: -6000 }) }),
    /range/,
  )
})

test('Custom project keeps asymmetric meshes, camera parameters, motors, task and computed decisions on reload', () => {
  const c = config()
  Object.assign(c.camera, {
    fps: 29.97,
    width: 1280,
    height: 720,
    hfov: 51.385,
  })
  Object.assign(c.left, { rpm: 12, torque: 2.25, stop: 0.8 })
  Object.assign(c.right, { rpm: 44, torque: 5.0, stop: 1.1, open: 32 })
  Object.assign(c.part, { x: -0.5, width: 22, mass: 14 })
  Object.assign(c.task, { travel: 50, lift: 20, deadline: 3.75 })
  const model = compile('two', [
    { mesh: mesh('flat', 'left'), pose: { dx: 0.5 } },
    { mesh: mesh('mini'), pose: { dz: -1.75 } },
  ])
  assert.notEqual(model.info.left.triangles, model.info.right.triangles)
  const text = saveProject(c, model.pair)
  const replay = readProject(text)
  assert.deepEqual(replay, { c, model })
  assert.deepEqual(
    evaluate(c, model.pair),
    evaluate(replay.c, replay.model.pair),
  )
  replay.model.pair.left[0] += 1
  replay.c.left.rpm = 11
  assert.deepEqual(readProject(text), { c, model })
})

test('Project streams preserve typed-array byte ranges and produce a valid binary STL export', () => {
  const original = mesh('mini')
  const data = new Float32Array(original.length + 2).fill(100001)
  data.set(original, 1)
  const view = data.subarray(1, -1)
  const c = config()
  const { model } = readProject(
    saveProject(c, { left: mirrorMesh(view), right: view }),
  )
  assert.deepEqual(model.pair.right, original)
  const stl = binaryStl(view)
  const v = new DataView(stl)
  const triangles = original.length / 9
  assert.equal(v.getUint32(80, true), triangles)
  assert.equal(stl.byteLength, 84 + 50 * triangles)
  for (let n = 0; n < triangles; n++) {
    const offset = 84 + n * 50
    near(Math.hypot(...[0, 4, 8].map((k) => v.getFloat32(offset + k, true))), 1)
    assert.equal(v.getUint16(offset + 48, true), 0)
  }
  assert.deepEqual(parseMesh(stl, 'jaw.stl'), original)
})

test('Project schema rejects invalid values and discards unrecognised metadata', () => {
  for (const text of [
    '',
    '{',
    'null',
    '[]',
    '{}',
    '{"format":"another"}',
    '{"format":"griplab-1"}',
  ])
    assert.throws(() => readProject(text))
  assert.throws(() => readProject(' '.repeat(6 * 1024 * 1024 + 1)), /size/)
  const root = JSON.parse(saveProject(preset()))
  root.config.unrelated = 'ignored'
  root.config.camera.note = 'ignored'
  root.geometry = { left: 'ignored', right: 'ignored' }
  root.config.left = JSON.parse(
    '{"__proto__":{"a":1},' + JSON.stringify(root.config.left).slice(1),
  )
  assert.deepEqual(readProject(JSON.stringify(root)), { c: preset() })
  const bad = [
    ['left', 'rpm', 0],
    ['right', 'torque', -1],
    ['left', 'stop', 24],
    ['right', 'stop', 25],
    ['camera', 'width', 1280.5],
    ['camera', 'height', null],
    ['camera', 'enabled', 'false'],
    ['task', 'mode', 'unknown'],
    ['part', 'shape', 'sphere'],
    ['part', 'mass', '8'],
  ]
  for (const [group, key, value] of bad) {
    const p = structuredClone(root)
    p.config[group][key] = value
    assert.throws(() => readProject(JSON.stringify(p)))
  }
})

test('Project reader independently validates each embedded mesh and decoded byte count', () => {
  const root = { format: 'griplab-1', config: config() }
  const tri = new Float32Array([1, 1, 1, 1, 2, 1, 1, 1, 2])
  const valid = encode(tri)
  const read = (geometry) => readProject(JSON.stringify({ ...root, geometry }))
  for (const geometry of [
    undefined,
    null,
    {},
    { left: valid },
    { right: valid },
  ])
    assert.throws(() => read(geometry))
  for (const malformed of [
    null,
    '',
    '***',
    'AA==',
    encode(new Float32Array(9)),
    encode(new Float32Array([NaN, ...tri.slice(1)])),
    encode(new Float32Array([6000, ...tri.slice(1)])),
  ]) {
    assert.throws(() => read({ left: malformed, right: valid }))
    assert.throws(() => read({ left: valid, right: malformed }))
  }
  assert.throws(() => decode('A'.repeat(MAX_TRIANGLES * 48 + 4)), /size/)
})
