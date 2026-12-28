import { masses, needsReview, checkpoint } from './src/payload.js'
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

// Ship only the grid of outcomes with the base lab. Each 88-frame archive
// is an optional, independently addressable script in the Pages build.
export function payloadArchives(base) {
  const packs = {},
    summary = {}
  const csv = [
    [
      'mass_g',
      'module',
      'object',
      'width_mm',
      'mu',
      'x_mm',
      'result4000',
      'result8000',
      'review',
      'peak_lift_mm',
      'final_error4000_mm',
      'final_error8000_mm',
      'penetration4000_mm',
      'penetration8000_mm',
    ],
  ]
  const keys = new Set(base.runs.map(trialKey))
  for (const g of masses) {
    const data = parse('payload-' + g + '.json')
    equal(data.massG, g)
    for (const field of ['dt', 'target', 'radius', 'events', 'hz', 'mujoco'])
      deepEqual(data[field], base[field])
    const runs = [],
      checks = {},
      labels = {}
    for (const { check, ...r } of data.runs) {
      const id = trialKey(r)
      ok(keys.has(id) && !checks[id], id)
      equal(r.massG, g)
      equal(r.frames.length, base.events.end + 1)
      equal(r.frames[0][3], r.offset)
      ok(['delivered', 'arrived', 'lifted', 'missed'].includes(check.result))
      ok(
        [check.penetrationMm, check.finalErrorMm, r.maxPenetrationMm].every(
          (x) => Number.isFinite(x) && x >= 0,
        ),
      )
      const pair = {
        a: checkpoint(r),
        b: check.result,
        p: check.penetrationMm,
        error: check.finalErrorMm,
      }
      const review = needsReview(r, pair)
      checks[id] = pair
      labels[id] = review ? 'review' : r.delivered ? 'ok' : 'miss'
      runs.push(r)
      csv.push([
        g,
        r.module,
        r.object,
        r.width,
        r.mu,
        r.offset,
        pair.a,
        pair.b,
        review,
        r.peakLiftMm,
        r.finalErrorMm,
        pair.error,
        r.maxPenetrationMm,
        pair.p,
      ])
    }
    equal(runs.length, keys.size)
    packs['payload' + g] = { runs, checks, massG: g }
    summary[g] = labels
  }
  return {
    packs,
    summary,
    csv: csv.map((row) => row.join(',')).join('\r\n') + '\r\n',
  }
}
