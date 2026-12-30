import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { search, orientations } from '../Website/system/search.js'
import { preset } from '../Website/system/config.js'
import { loadStock } from '../Website/system/project.js'
import { evaluate } from '../Website/system/engine.js'

const stocks = Object.fromEntries(
  ['flat', 'groove', 'mini'].map((jaw) => {
    const url = new URL('../CAD/Modular/' + jaw + '/right.stl', import.meta.url)
    return [jaw, loadStock(readFileSync(url).toString('base64'))]
  }),
)
const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-7, x + ' vs ' + y)

test('Orientations keep the current angle, drop equivalent samples and respect fixed yaw', () => {
  const round = preset()
  round.part.yaw = -173.75
  assert.deepEqual(orientations(round), [-173.75])
  const block = preset('block')
  assert.deepEqual(
    orientations(block),
    Array.from({ length: 12 }, (_, i) => i * 15),
  )
  block.part.yaw = -15
  assert.equal(orientations(block).length, 12)
  assert(orientations(block).includes(-15))
  assert(!orientations(block).includes(165))
  block.part.yaw = 14.5
  assert.equal(orientations(block).length, 13)
  assert(orientations(block).includes(14.5))
  assert.deepEqual(orientations(block, true), [14.5])
  block.part.depth = block.part.width
  block.part.yaw = 135
  assert.deepEqual(orientations(block), [0, 15, 30, 60, 75, 135])
  const nut = preset('nut')
  nut.part.yaw = -180
  assert.deepEqual(
    orientations(nut),
    [-180, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55],
  )
  nut.part.yaw = 26.5
  assert.equal(orientations(nut).length, 13)
})

test('The 24 mm cylinder has one complete nine-position pass and explicit worst-case metrics', async () => {
  const c = preset()
  const before = structuredClone(c)
  const progress = []
  const { total, candidates } = await search(c, stocks, {}, (p) =>
    progress.push(p),
  )
  assert.equal(total, 27)
  assert.deepEqual(progress[0], { done: 0, total: 27 })
  assert.deepEqual(progress.at(-1), { done: 27, total: 27 })
  for (let i = 1; i < progress.length; i++) {
    assert(progress[i - 1].done < progress[i].done)
    assert.equal(progress[i].total, total)
  }
  assert.deepEqual(c, before)
  assert.equal(candidates.filter((v) => v.pass === 9).length, 1)
  const best = candidates[0]
  assert.equal(best.jaw, 'flat')
  assert.equal(best.center, 'pass')
  near(best.minRatio, 1.4302944031)
  near(best.maxTime, 2.1376947862)
  assert.deepEqual(
    best.trials.map((t) => [t.x, t.z]),
    [
      [-1, 51],
      [0, 51],
      [1, 51],
      [-1, 52],
      [0, 52],
      [1, 52],
      [-1, 53],
      [0, 53],
      [1, 53],
    ],
  )
  for (const item of candidates) {
    assert.equal(item.pass + item.fail + item.review, 9)
    for (const t of item.trials) {
      const stock = stocks[t.jaw]
      const r = evaluate(
        { ...c, jaw: t.jaw, part: { ...c.part, x: t.x, z: t.z, yaw: t.yaw } },
        stock.pair,
        stock.closed,
      )
      assert.equal(t.status, r.status)
      assert.equal(t.time, r.clock.time)
      assert.equal(t.ratio, r.grip?.demand != null ? r.grip.ratio : null)
      assert.deepEqual(
        t.issues,
        r.problems.map((p) => (p.side ? p.side + '-' + p.id : p.id)),
      )
    }
  }
})

test('Block ranks minimum force ratio before duration and resolves numerical ties stably', async () => {
  const c = preset('block')
  const { total, candidates } = await search(c, stocks)
  assert.equal(total, 324)
  assert.equal(candidates.length, 36)
  assert.equal(candidates.filter((x) => x.pass === 9).length, 18)
  const [best, tie, flat] = candidates
  assert.deepEqual([best.jaw, best.yaw, best.pass], ['mini', 45, 9])
  near(best.minRatio, 1.4139202022)
  near(best.maxTime, 0.5925459896)
  assert.deepEqual([tie.jaw, tie.yaw], ['mini', 135])
  assert.equal(flat.jaw, 'flat')
  near(best.minRatio, flat.minRatio)
  assert(best.maxTime < flat.maxTime)
  // The mini 60-degree run finishes sooner but offers less grip reserve.
  const fast = candidates.find((r) => r.jaw === 'mini' && r.yaw === 60)
  assert(fast.maxTime < best.maxTime && fast.minRatio < best.minRatio)
  c.jaw = 'mini'
  c.part.yaw = 135
  const current = await search(c, stocks, { currentOnly: true })
  assert.equal(current.total, 108)
  assert.equal(current.candidates[0].yaw, 135)
})

test('An 18 mm hex can pass at nominal placement yet fail six offsets', async () => {
  const { total, candidates } = await search(preset('nut'), stocks)
  assert.equal(total, 324)
  assert(candidates.every((x) => x.pass < 9))
  const best = candidates[0]
  assert.deepEqual(
    [best.jaw, best.yaw, best.center, best.pass, best.fail],
    ['flat', 15, 'pass', 3, 6],
  )
  assert.equal(best.minRatio, null)
  const offCentre = candidates.find((r) => r.jaw === 'mini' && r.yaw === 30)
  assert.equal(offCentre.pass, 3)
  assert.equal(offCentre.center, 'review')
  assert.equal(offCentre.fail, 0)
  const at30 = candidates.find((r) => r.jaw === 'flat' && r.yaw === 30)
  assert.deepEqual(
    at30.trials.map((t) => t.status),
    Array(3).fill(['fail', 'pass', 'fail']).flat(),
  )
})

test('Independent controls allow a locked custom design and reject unresolved or weak trials', async () => {
  const c = preset()
  c.jaw = 'custom'
  const available = { ...stocks, custom: stocks.flat }
  const all = await search(c, available)
  assert.equal(all.total, 36)
  assert.equal(all.candidates[0].jaw, 'custom')
  const opts = { fixedAngle: true, currentOnly: true }
  const open = await search(
    c,
    { ...stocks, custom: { ...stocks.flat, closed: false } },
    opts,
  )
  assert.equal(open.total, 9)
  assert.equal(open.candidates[0].review, 9)
  assert(open.candidates[0].trials.every((t) => t.issues.includes('openmesh')))
  c.right.torque = 0.1
  const weak = await search(c, available, opts)
  assert.equal(weak.candidates[0].fail, 9)
  assert(
    weak.candidates[0].trials.every(
      (t) => t.issues.includes('right-weak') && !t.issues.includes('left-weak'),
    ),
  )
  c.right.torque = 3.2
  c.part.x = -500
  c.part.z = 1000
  const edge = await search(c, available, opts)
  const row = edge.candidates[0]
  assert.equal(row.review, 5)
  assert.equal(row.maxTime, null)
  assert.equal(row.minRatio, null)
  assert.deepEqual(row.trials[6], {
    jaw: 'custom',
    yaw: 0,
    x: -501,
    z: 1001,
    status: 'review',
    issues: ['outside-domain'],
    time: null,
    ratio: null,
  })
  await assert.rejects(search(c, stocks, opts), /stock/)
})

test('A non-standard fixed angle appears for every jaw without rounding or rotating it', async () => {
  const c = preset('block')
  c.part.yaw = -42.125
  const { total, candidates } = await search(c, stocks, { fixedAngle: true })
  assert.equal(total, 27)
  assert.equal(candidates.length, 3)
  assert(
    candidates.every(
      (r) => r.yaw === c.part.yaw && r.trials.every((t) => t.yaw === r.yaw),
    ),
  )
})

test('Cancellation never returns partial results and malformed inputs cannot become recommendations', async () => {
  const c = preset('block')
  const updates = []
  const record = (p) => updates.push(p)
  assert.equal(await search(c, stocks, {}, record, () => true), null)
  assert.deepEqual(updates, [])
  let stop = false
  const result = await search(
    c,
    stocks,
    {},
    (p) => {
      record(p)
      if (p.done > 0) stop = true
    },
    () => stop,
  )
  assert.equal(result, null)
  assert(updates.at(-1).done < updates.at(-1).total)
  c.task.tolerance = 0
  await assert.rejects(search(c, stocks), /tolerance/)
})
