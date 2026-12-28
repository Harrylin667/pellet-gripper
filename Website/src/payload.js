import { trialKey } from './finger-profile.js'

export const masses = [4, 6, 8, 10, 12, 16]
export const tools = ['flat', 'groove', 'mini']
export const checkpoint = (r) =>
  r.delivered
    ? 'delivered'
    : r.arrived
      ? 'arrived'
      : r.lifted
        ? 'lifted'
        : 'missed'

export function needsReview(run, check) {
  return check.a !== check.b || Math.max(run.maxPenetrationMm, check.p) > 0.25
}

// Keep existing four- and five-component URLs intact. Only the six published
// masses can resolve to optional assets.
export function parseTrial(hash) {
  const path = hash.split('/').slice(1)
  const grams = masses.find((g) => path.at(-1) === g + 'g') || 0
  if (grams) path.pop()
  return { id: path.join('/'), grams }
}
export const routeFor = (run, grams) =>
  trialKey(run) + (grams ? '/' + grams + 'g' : '')

// A bracket identifies runs to inspect, never an interpolated simulation.
export function bracket(value) {
  if (!Number.isFinite(value) || value < masses[0] || value > masses.at(-1))
    return []
  const i = masses.findIndex((m) => m >= value)
  return masses[i] === value ? [value] : [masses[i - 1], masses[i]]
}

export function placementScore(summary, r, both = false) {
  const labels = []
  for (const mu of both ? [0.15, 0.65] : [r.mu]) {
    for (const offset of [-2, 0, 2]) {
      const mark = summary[trialKey({ ...r, mu, offset })]
      if (!['ok', 'miss', 'review'].includes(mark))
        throw Error('Missing placement result')
      labels.push(mark)
    }
  }
  return {
    pass: labels.filter((v) => v === 'ok').length,
    review: labels.filter((v) => v === 'review').length,
    total: labels.length,
  }
}
