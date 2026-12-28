import { readFileSync as read } from 'node:fs'
import { deepEqual, equal, ok } from 'node:assert/strict'
import { trialKey, fingerProfile } from './src/finger-profile.js'

const load = (file) => read('Experiments/Modular/' + file, 'utf8')
const parse = (file) => JSON.parse(load(file))

// Both CSVs contain only numeric fields and tokens with no quoting.
// Join by coordinates so a reordered solver run cannot mislabel a replay.
export function modularArchive() {
  const base = parse('runs.json'),
    extra = parse('extension.json')
  for (const field of ['dt', 'target', 'radius', 'events', 'hz', 'mujoco'])
    deepEqual(extra[field], base[field])
  const { inner, flank, stem } = fingerProfile('mini')
  deepEqual(extra.mini, { inner, flank, stem })
  const checks = {}
  for (const file of ['sensitivity.csv', 'extension.csv']) {
    const [header, ...rows] = load(file).trim().split(/\r?\n/)
    const keys = header.split(',')
    for (const row of rows) {
      const fields = row.split(',')
      equal(fields.length, keys.length)
      const values = Object.fromEntries(keys.map((k, i) => [k, fields[i]]))
      const id = trialKey(values)
      ok(!checks[id], id)
      checks[id] = {
        a: values.result4000,
        b: values.result8000,
        p: Number(values.penetration8000mm),
        error: Number(values.finalError8000mm),
      }
    }
  }
  const runs = [...base.runs.map((r) => ({ ...r, offset: 0 })), ...extra.runs]
  equal(new Set(runs.map(trialKey)).size, 162)
  equal(Object.keys(checks).length, runs.length)
  for (const r of runs) {
    const label = r.delivered
      ? 'delivered'
      : r.arrived
        ? 'arrived'
        : r.lifted
          ? 'lifted'
          : 'missed'
    equal(label, checks[trialKey(r)].a, trialKey(r))
    equal(r.frames[0][3], r.offset)
  }
  return { ...base, runs, checks }
}
