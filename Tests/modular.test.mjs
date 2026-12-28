import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) =>
  readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const archive = JSON.parse(read('Experiments/Modular/runs.json'))
const { events, runs, target, radius } = archive
const modules = ['flat', 'groove']
const key = (r) => [r.module, r.object, r.width, r.mu].join(',')
function near(actual, expected, tolerance, label) {
  assert.ok(
    Number.isFinite(actual) && Math.abs(actual - expected) <= tolerance,
    label + ' expected ' + expected + ', got ' + actual,
  )
}

test('Modular: 36 unique combinations with matching part dimensions, mass and torque limits', () => {
  const cases = []
  for (const name of modules)
    for (const shape of ['box', 'cylinder', 'hex'])
      for (const width of [16, 20, 24])
        for (const mu of [0.15, 0.65])
          cases.push([name, shape, width, mu].join(','))
  assert.equal(runs.length, 36)
  // The sensitivity generator consumes the archive in this Cartesian order.
  assert.deepEqual(runs.map(key), cases)
  for (const r of runs) {
    const w = r.width,
      id = key(r)
    const depth = { box: 16, cylinder: w, hex: (2 * w) / Math.sqrt(3) }
    const area = {
      box: 16 * w,
      cylinder: (Math.PI * w * w) / 4,
      hex: (Math.sqrt(3) * w * w) / 2,
    }
    assert.equal(r.height, 16, id)
    near(r.depth, depth[r.object], 0.000005, id)
    near(r.massG, area[r.object] * 16 * 0.0016, 0.00005, id)
    assert.equal(r.torqueNm, 0.024, id)
    for (const x of [r.maxTorqueNm, r.maxSkewDeg, r.maxPenetrationMm])
      assert.ok(Number.isFinite(x) && x >= 0, id)
    assert.ok(r.maxTorqueNm <= r.torqueNm, id)
  }
})

function step(index, start, end) {
  const u = Math.min(1, Math.max(0, (index - start) / (end - start)))
  return u ** 3 * (10 - 15 * u + 6 * u ** 2)
}
test('Modular: 25 fps snapshots preserve the prescribed carriage motion and unit quaternions', () => {
  assert.equal(archive.hz, 4000)
  assert.equal(archive.dt, 1 / 25)
  assert.deepEqual(target, [96, 0, 52])
  assert.equal(radius, 18)
  assert.deepEqual(events, {
    start: 0,
    close: 15,
    lift: 30,
    arrive: 50,
    lower: 65,
    release: 77,
    end: 87,
  })
  const { close, lift, arrive, lower, end } = events
  for (const r of runs) {
    assert.equal(r.frames.length, end + 1, key(r))
    assert.deepEqual(r.frames[0], [0, 0, 24, 0, 8, 52, 0, 0, 0, 1], key(r))
    assert.equal(r.frames[end][2], 24, key(r))
    for (const [i, f] of r.frames.entries()) {
      const id = key(r) + ' frame ' + i
      assert.equal(f.length, 10, id)
      assert.ok(f.every(Number.isFinite), id)
      // XYZ are rounded to 0.001 mm and quaternion components to 1e-6.
      near(f[0], 96 * step(i, lift, arrive), 0.00050001, id + ' X')
      near(
        f[1],
        36 * (step(i, close, lift) - step(i, arrive, lower)),
        0.00050001,
        id + ' Y',
      )
      near(Math.hypot(...f.slice(6)), 1, 1e-6, id + ' quaternion')
      // The coupled jaw angle is contact-dependent, unlike the X/Y rails.
      assert.ok(f[2] >= 0 && f[2] <= 24, id + ' angle')
    }
  }
})

function classify(frames) {
  const end = frames.at(-1)
  const error = (f) => Math.hypot(f[3] - target[0], f[5] - target[2])
  const held = (f) =>
    f[4] >= 40 && Math.hypot(f[3] - f[0], f[5] - target[2]) <= 15
  const lifted = held(frames[events.lift])
  const arrived = frames.slice(events.lift, events.arrive + 1).every(held)
  const delivered =
    arrived &&
    frames
      .slice(-6)
      .every(
        (f) =>
          error(f) <= radius &&
          Math.abs(f[4] - 8) <= 0.5 &&
          Math.hypot(f[3] - end[3], f[4] - end[4], f[5] - end[5]) <= 0.25,
      )
  const status = delivered
    ? 'delivered'
    : arrived
      ? 'arrived'
      : lifted
        ? 'lifted'
        : 'missed'
  return {
    lifted,
    arrived,
    delivered,
    status,
    peak: Math.max(...frames.map((f) => f[4])) - 8,
    error: error(end),
  }
}

test('Modular: lift, uninterrupted transit and settled delivery follow the exported poses', () => {
  for (const r of runs) {
    const outcome = classify(r.frames)
    for (const flag of ['lifted', 'arrived', 'delivered'])
      assert.equal(r[flag], outcome[flag], key(r) + ' ' + flag)
    near(r.peakLiftMm, outcome.peak, 1e-8, key(r) + ' peak lift')
    near(r.finalErrorMm, outcome.error, 0.00050001, key(r) + ' final error')
  }
})

test('Modular: sensitivity rows match 4 kHz traces and preserve the 8 kHz discrepancy', () => {
  const [header, ...rows] = read('Experiments/Modular/sensitivity.csv')
    .trim()
    .split(/\r?\n/)
  assert.equal(
    header,
    'module,object,width,mu,result4000,result8000,penetration4000mm,penetration8000mm,finalError4000mm,finalError8000mm',
  )
  assert.equal(rows.length, runs.length)
  const remaining = new Map(runs.map((r) => [key(r), r]))
  const differences = []
  for (const row of rows) {
    const fields = row.split(',')
    assert.equal(fields.length, 10, row)
    const id = fields.slice(0, 4).join(',')
    const r = remaining.get(id)
    assert.ok(r, 'Unknown or duplicate case ' + id)
    remaining.delete(id)
    const [baseline, check, depth, depth8, error, error8] = fields.slice(4)
    assert.equal(baseline, classify(r.frames).status, id)
    assert.ok(['missed', 'lifted', 'arrived', 'delivered'].includes(check), id)
    for (const n of [depth, depth8, error, error8])
      assert.ok(n.trim() && Number.isFinite(+n) && +n >= 0, id)
    assert.equal(+depth, r.maxPenetrationMm, id)
    assert.equal(+error, r.finalErrorMm, id)
    if (baseline !== check) differences.push([id, baseline, check])
  }
  assert.equal(remaining.size, 0)
  // Only summaries are archived at 8 kHz. Keep this unstable case visible.
  assert.deepEqual(differences, [['flat,box,24,0.65', 'delivered', 'lifted']])
})

test('Modular: both CAD reports share the mount and match the closest projected jaw gap', () => {
  const cad = JSON.parse(read('CAD/Modular/verification.json'))
  assert.deepEqual(Object.keys(cad).sort(), modules)
  for (const name of modules) {
    const report = cad[name],
      p = report.parameters_mm_deg
    assert.equal(p.name, name)
    assert.deepEqual(
      [p.inner, p.flank],
      name === 'flat' ? [9.6, 0] : [11.807746, 35],
    )
    assert.deepEqual(
      [p.pivot, p.opening, p.bore, p.recess, p.root_top],
      [10, 24, 2.2, 4.2, 20.2],
    )
    assert.deepEqual(p.holes_z, [30, 36])
    near((p.outside + p.root_inner) / 2, 17.9, 1e-6, name + ' mounting axis')
    near(
      report.minimum_recess_wall_mm,
      (p.outside - p.root_inner - p.recess) / 2,
      1e-6,
      name + ' recess wall',
    )
    assert.ok(report.volume_each_mm3 > 0)
    const { left, right } = report.stl_triangles
    assert.ok(Number.isInteger(left) && left > 0)
    assert.equal(left, right)
    for (const object of ['box', 'cylinder']) {
      const angle = report.first_touch_deg[object]
      assert.ok(Number.isFinite(angle) && angle > 0 && angle < p.opening)
    }
    const tip =
      p.inner - ((p.reach - p.rear) * Math.tan((p.flank * Math.PI) / 180)) / 2
    const gaps = report.nearest_gap_mm_by_deg
    assert.equal(Object.keys(gaps).length, p.opening + 1)
    for (let deg = 0; deg <= p.opening; deg++) {
      const a = (deg * Math.PI) / 180
      const x = (u, z) =>
        p.pivot + (u - p.pivot) * Math.cos(a) + z * Math.sin(a)
      near(
        gaps[deg],
        2 * Math.min(x(tip, p.rear), x(p.root_inner, p.root_start)),
        1e-6,
        name + ' ' + deg + '°',
      )
    }
  }
})
