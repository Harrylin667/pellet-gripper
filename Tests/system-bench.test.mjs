import test from 'node:test'
import assert from 'node:assert/strict'
import {
  benchKey,
  benchCsv,
  benchStats,
  benchJournal,
} from '../Website/system/bench.js'
import { preset } from '../Website/system/config.js'

const config = preset()
const left = Float32Array.of(1, 2, 3, 4, 5, 6, 7, 8, 9)
const right = Float32Array.of(-1, 2, 3, -4, 5, 6, -7, 8, 9)
const model = { pair: { left, right } }
const key = benchKey(config, model)
const record = {
  key,
  at: 1700000000000,
  observed: 'success',
  predicted: 'pass',
  seconds: 2.15,
  note: '',
}

test('Grouping separates configuration and both finger contents, including typed array slices', () => {
  const c = preset()
  assert.equal(benchKey({ ...c, extra: true }, model), key)
  c.right.torque += 0.01
  assert.notEqual(benchKey(c, model), key)
  const inserted = Float32Array.of(99, ...left, 99)
  const sliced = { pair: { left: inserted.subarray(1, 10), right } }
  assert.equal(benchKey(config, sliced), key)
  inserted[4] += 0.25
  assert.notEqual(benchKey(config, sliced), key)
  const custom = { ...config, jaw: 'custom' }
  const a = benchKey(custom, model)
  assert.notEqual(a, key)
  assert.notEqual(a, benchKey(custom, { pair: { left: right, right: left } }))
  assert.notEqual(
    a,
    benchKey(custom, { pair: { left, right: right.slice().reverse() } }),
  )
})
test('Observed outcomes include unknown predictions in rates but exclude them from disagreement counts', () => {
  assert.equal(benchStats([]).successRate, null)
  const rows = [
    record,
    { ...record, predicted: 'fail' },
    { ...record, predicted: 'review' },
    { ...record, predicted: 'review', observed: 'jam' },
    { ...record, predicted: 'fail', observed: 'miss' },
    { ...record, observed: 'slip' },
    { ...record, observed: 'timeout' },
  ]
  assert.deepEqual(benchStats(rows), {
    count: 7,
    success: 3,
    successRate: 3 / 7,
    mismatches: 3,
    unresolved: 2,
    failureCounts: { jam: 1, slip: 1, miss: 1, timeout: 1 },
  })
})
test('Undo is isolated by key, a new journal sees previous records, and storage is capped', () => {
  let data
  const getStore = () => ({
    getItem: () => data,
    setItem: (k, v) => (data = v),
  })
  const a = benchJournal(getStore)
  a.append(record)
  a.append({ ...record, key: 'other' })
  const b = benchJournal(getStore)
  assert.deepEqual(b.forSetup(key), [record])
  b.undo(key)
  assert.equal(a.forSetup(key).length, 0)
  assert.equal(a.forSetup('other').length, 1)
  data = JSON.stringify(
    Array.from({ length: 500 }, (_, at) => ({ ...record, at })),
  )
  a.append(record)
  assert.equal(a.forSetup(key).length, 500)
  assert.equal(a.forSetup(key)[0].at, 1)
  assert.equal(a.forSetup(key).at(-1).at, record.at)
  assert(!data.includes('pair'))
})
test('Unavailable storage uses in-page history, invalid records cannot affect results', () => {
  const a = benchJournal(() => {
    throw Error('unavailable')
  })
  a.append(record)
  assert.equal(a.persistent, false)
  assert.deepEqual(a.forSetup(key), [record])
  for (const patch of [
    { note: 'x'.repeat(121) },
    { predicted: 'ok' },
    { observed: '<script>' },
    { seconds: 0 },
    { seconds: Infinity },
  ])
    assert.throws(() => a.append({ ...record, ...patch }))
  const b = benchJournal(() => ({
    getItem: () =>
      JSON.stringify([null, {}, record, { ...record, predicted: 'bad' }]),
    setItem: () => {
      throw Error('full')
    },
  }))
  assert.deepEqual(b.forSetup(key), [record])
  b.append(record)
  assert.equal(b.forSetup(key).length, 2)
  assert.equal(b.persistent, false)
})
test('CSV escapes notes including quotes, commas and spreadsheet expressions', () => {
  const csv = benchCsv(config, [
    { ...record, note: '  =SUM(1,2) "夹"\n' },
    { ...record, note: '@cmd', predicted: 'review', seconds: null },
  ])
  assert.ok(csv.includes('"\'=SUM(1,2) ""夹"""'))
  assert.ok(csv.includes('review,success,,,"\'@cmd"'))
  assert.equal(csv.trim().split('\r\n').length, 3)
  assert.ok(csv.includes('false,2.15'))
})
