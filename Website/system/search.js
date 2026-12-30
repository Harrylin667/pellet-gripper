import { checked, limits } from './config.js'
import { evaluate } from './engine.js'

// Preserve the entered angle so selecting the current setup never rewrites it
// to a different, geometrically equivalent angle.
export function orientations(c, fixedAngle = false) {
  const { shape, width, depth, yaw } = c.part
  if (fixedAngle || shape === 'cylinder') return [yaw]
  const period = shape === 'hex' ? 60 : width === depth ? 90 : 180
  const step = shape === 'hex' ? 5 : 15
  const angles = []
  for (let a = 0; a < period; a += step) {
    if ((yaw - a) % period !== 0) angles.push(a)
  }
  angles.push(yaw)
  return angles.sort((a, b) => a - b)
}

function runTrial(c, stock, jaw, yaw, x, z) {
  const point = { jaw, yaw, x, z }
  // Never clamp an off-domain sample onto another point or count it twice.
  if (
    x < limits.part.x[0] ||
    x > limits.part.x[1] ||
    z < limits.part.z[0] ||
    z > limits.part.z[1]
  )
    return {
      ...point,
      status: 'review',
      issues: ['outside-domain'],
      ratio: null,
      time: null,
    }
  const q = { ...c, jaw, part: { ...c.part, yaw, x, z } }
  const v = evaluate(q, stock.pair, stock.closed)
  const ratio = v.grip?.demand != null ? v.grip.ratio : null
  return {
    ...point,
    status: v.status,
    issues: v.problems.map(({ side, id }) => (side ? side + '-' + id : id)),
    ratio,
    time: v.clock.time,
  }
}

// Compare at precision well below the solver's tolerances. Symmetric
// orientations can otherwise trade places due to floating-point noise.
function score(value, missing) {
  return Number.isFinite(value) ? Number(value.toPrecision(11)) : missing
}

function compare(c, a, b) {
  const current = (v) => v.jaw === c.jaw && v.yaw === c.part.yaw
  return (
    (b.pass === 9) - (a.pass === 9) ||
    (b.center === 'pass') - (a.center === 'pass') ||
    b.pass - a.pass ||
    a.fail - b.fail ||
    score(b.minRatio, -1) - score(a.minRatio, -1) ||
    score(a.maxTime, Number.MAX_VALUE) - score(b.maxTime, Number.MAX_VALUE) ||
    current(b) - current(a)
  )
}

function summarize(jaw, yaw, trials) {
  const pass = trials.filter((t) => t.status === 'pass').length
  const fail = trials.filter((t) => t.status === 'fail').length
  const ratios = trials.map((t) => t.ratio)
  const times = trials.map((t) => t.time)
  return {
    jaw,
    yaw,
    pass,
    review: trials.length - pass - fail,
    fail,
    center: trials[4].status,
    minRatio: ratios.every(Number.isFinite) ? Math.min(...ratios) : null,
    maxTime: times.every(Number.isFinite) ? Math.max(...times) : null,
    trials,
  }
}

// Work in short slices to keep cancellation responsive even when a browser
// has to run this locally without a worker. Publish only complete rankings.
export async function search(
  c,
  stocks,
  options = {},
  onProgress = () => {},
  cancelled = () => false,
) {
  if (cancelled()) return null
  const config = checked(c)
  const angles = orientations(config, options.fixedAngle)
  const jaws = options.currentOnly
    ? [[config.jaw, stocks[config.jaw]]]
    : Object.entries(stocks)
  const total = jaws.length * angles.length * 9
  const candidates = []
  const d = config.task.tolerance
  let done = 0
  onProgress({ done, total })
  let last = performance.now()
  for (const [jaw, stock] of jaws) {
    if (!stock?.pair || typeof stock.closed !== 'boolean') throw Error('stock')
    for (const yaw of angles) {
      const trials = []
      for (let i = 0; i < 9; i++) {
        if (cancelled()) return null
        const x = config.part.x + ((i % 3) - 1) * d
        const z = config.part.z + (Math.floor(i / 3) - 1) * d
        trials.push(runTrial(config, stock, jaw, yaw, x, z))
        done++
        if (
          done < total &&
          (done === 1 || performance.now() - last >= 16 || done % 27 === 0)
        ) {
          onProgress({ done, total })
          await new Promise((resolve) => setTimeout(resolve, 0))
          last = performance.now()
        }
      }
      candidates.push(summarize(jaw, yaw, trials))
    }
  }
  candidates.sort((a, b) => compare(config, a, b))
  onProgress({ done, total })
  return cancelled() ? null : { total, candidates }
}
