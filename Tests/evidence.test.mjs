import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { evaluate, variants, baseline } from '../Engineering/model.mjs'
const read = (path) => readFileSync(new URL('../' + path, import.meta.url))
const cad = JSON.parse(read('CAD/verification.json'))
const summary = JSON.parse(read('Experiments/summary.json'))
const runs = JSON.parse(gunzipSync(read('Experiments/runs.json.gz')))
test('CAD solid volumes and absolute distances agree across all presets', () => {
  for (const [i, v] of variants.entries()) {
    const design = cad['V' + (i + 1)],
      p = { ...baseline, ...v }
    assert.ok(
      Math.abs(evaluate(p, 0).material - 2 * design.solid_volume_each_mm3) <
        0.0001,
    )
    for (const [a, d] of Object.entries(design.nearest_gap_mm_by_angle_deg))
      assert.ok(Math.abs(evaluate(p, +a).rear - d) < 0.0001)
  }
})
test('archive contains only finite positions and nested cohorts', () => {
  assert.equal(runs.length, 63)
  for (const { frames, events, config, ids, result } of runs) {
    assert.equal(frames.length, events.end + 1)
    for (const f of frames) {
      assert.equal(f.balls.length, config.count * 3)
      assert.ok(f.balls.every(Number.isFinite))
    }
    for (const i of ids.delivered) assert.ok(ids.arrive.includes(i))
    for (const i of ids.arrive) assert.ok(ids.pickup.includes(i))
    assert.equal(ids.pickup.length - ids.arrive.length, result.lost)
    assert.equal(ids.delivered.length, result.delivered)
  }
  assert.deepEqual(runs[0], JSON.parse(read('Experiments/replay.json')))
})
test('matched layouts and means', () => {
  for (const d of summary) {
    const group = runs.filter(
      (r) => r.config.design === d.design && r.config.hz === 4000,
    )
    assert.equal(group.length, d.n)
    assert.equal(
      group.reduce((s, r) => s + r.result.delivered, 0) / d.n,
      d.meanDelivered,
    )
    for (let i = 0; i < d.n; i++)
      assert.deepEqual(group[i].frames[0].balls, runs[i].frames[0].balls)
  }
})
