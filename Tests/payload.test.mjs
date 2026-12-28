import assert from 'node:assert/strict'
import test from 'node:test'
import { modularArchive, payloadArchives } from '../Website/modular-data.mjs'
import {
  masses,
  bracket,
  placementScore,
  parseTrial,
  routeFor,
  needsReview,
} from '../Website/src/payload.js'
import { trialKey } from '../Website/src/finger-profile.js'
const base = modularArchive()
const { packs, summary, csv } = payloadArchives(base)

test('Only exact tested masses and bracketing neighbours are offered', () => {
  for (const n of [NaN, 0, -1, 3.99, 16.01, Infinity])
    assert.deepEqual(bracket(n), [])
  for (const g of masses) assert.deepEqual(bracket(g), [g])
  assert.deepEqual(bracket(7.999), [6, 8])
  assert.deepEqual(bracket(8.0425), [8, 10])
  assert.deepEqual(bracket(14), [12, 16])
})

test('Fixed-mass deep links round trip without aliasing centred or offset references', () => {
  const routes = new Set()
  for (const r of base.runs)
    for (const grams of [0, ...masses]) {
      const path = routeFor(r, grams)
      routes.add(path)
      assert.deepEqual(parseTrial('#modular/' + path), {
        id: trialKey(r),
        grams,
      })
    }
  assert.equal(routes.size, 1134)
  assert.equal(parseTrial('#modular/mini/cylinder/16/0.15/7g').grams, 0)
})

test('Every heat map score matches the two integration rates and excludes all reviews', () => {
  const totals = { ok: 0, miss: 0, review: 0 }
  const exportRows = csv.trim().split(/\r?\n/).slice(1)
  assert.equal(exportRows.length, 972)
  for (const mass of masses) {
    const { runs, checks } = packs['payload' + mass]
    assert.equal(runs.length, 162)
    for (const r of runs) {
      const id = trialKey(r),
        check = checks[id]
      const review =
        check.a !== check.b || r.maxPenetrationMm > 0.25 || check.p > 0.25
      assert.equal(needsReview(r, check), review)
      const result = review ? 'review' : r.delivered ? 'ok' : 'miss'
      assert.equal(summary[mass][id], result)
      totals[result]++
      const line = exportRows.shift().split(',')
      assert.deepEqual(
        line.slice(0, 9),
        [
          mass,
          r.module,
          r.object,
          r.width,
          r.mu,
          r.offset,
          check.a,
          check.b,
          review,
        ].map(String),
      )
      for (const both of [true, false]) {
        const matches = runs.filter(
          (o) =>
            o.module === r.module &&
            o.object === r.object &&
            o.width === r.width &&
            (both || o.mu === r.mu),
        )
        const pass = matches.filter(
          (o) => summary[mass][trialKey(o)] === 'ok',
        ).length
        assert.equal(placementScore(summary[mass], r, both).pass, pass)
      }
    }
  }
  assert.deepEqual(totals, { ok: 467, miss: 473, review: 32 })
})
test('For a low-friction Ø20 cylinder, only the original V clears all three 8 g starts', () => {
  const scenario = { object: 'cylinder', width: 20, mu: 0.15 }
  const passes = (m) =>
    ['flat', 'groove', 'mini'].map(
      (module) => placementScore(summary[m], { ...scenario, module }).pass,
    )
  assert.deepEqual(passes(6), [3, 3, 3])
  assert.deepEqual(passes(8), [0, 3, 0])
  assert.deepEqual(passes(10), [0, 0, 0])
  assert.equal(
    placementScore(summary[8], { ...scenario, module: 'flat' }).review,
    1,
  )
})
