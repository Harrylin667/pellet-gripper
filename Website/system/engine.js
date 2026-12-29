import { analyzeGeometry } from './geometry.js'
import { checked, effective } from './config.js'

const rad = Math.PI / 180,
  G = 9.81
const peakSlope = 1.875,
  peakCurvature = 10 / Math.sqrt(3)
const sides = ['left', 'right']
export const gravity = G
// Orthogonal footprint extents for a fixed top-down pinhole camera.
export function footprint(p) {
  if (p.shape === 'cylinder') return [p.width, p.width]
  const a = p.yaw * rad
  if (p.shape === 'box')
    return [
      Math.abs(Math.cos(a)) * p.width + Math.abs(Math.sin(a)) * p.depth,
      Math.abs(Math.cos(a)) * p.depth + Math.abs(Math.sin(a)) * p.width,
    ]
  const angles = Array.from(
    { length: 6 },
    (_, i) => (Math.PI * (1 + 2 * i)) / 6 - a,
  )
  return [Math.cos, Math.sin].map(
    (f) => ((p.width * 2) / Math.sqrt(3)) * Math.max(...angles.map(f)),
  )
}
export function vision(c) {
  const k = c.camera,
    p = c.part
  if (!k.enabled) return { enabled: false, ok: true, delay: 0, error: 0 }
  const [w, d] = footprint(p)
  const tan = Math.tan((k.hfov * rad) / 2)
  const spanX = 2 * Math.max(0, k.distance - p.height) * tan
  const mm = spanX / k.width
  const spanZ = k.height * mm
  const needX = w + 2 * Math.abs(p.x - k.x),
    needZ = d + 2 * Math.abs(p.z - k.z)
  // Rotation increases the axis-aligned box, not the number of samples
  // across the actual thin feature. Use the minimum caliper width.
  const size = p.shape === 'box' ? Math.min(p.width, p.depth) : p.width
  const minDist =
    p.height + Math.max(needX, (needZ * k.width) / k.height) / (2 * tan)
  const maxDist =
    p.height +
    (Math.min(
      size / k.minPixels,
      k.pixelError ? c.task.tolerance / k.pixelError : Infinity,
    ) *
      k.width) /
      (2 * tan)
  const pixels = mm ? size / mm : 0
  const error = k.pixelError * mm
  const inside = spanX + 1e-9 >= needX && spanZ + 1e-9 >= needZ
  const ok =
    inside && pixels + 1e-9 >= k.minPixels && error <= c.task.tolerance + 1e-9
  return {
    enabled: true,
    ok,
    spanX,
    spanZ,
    pixels,
    inside,
    mm,
    error,
    delay: 1 / k.fps,
    minDist,
    maxDist,
  }
}
// Rest-to-rest quintic time under prescribed peak velocity and acceleration limits.
export function axisMotion(mm, task) {
  if (!mm) return { time: 0, accel: 0 }
  const time = Math.max(
    (peakSlope * mm) / task.speed,
    Math.sqrt((peakCurvature * mm) / (task.accel * 1000)),
  )
  return { time, accel: (peakCurvature * mm) / (1000 * time * time) }
}
function chain(c, g) {
  const s = c.task
  const y = axisMotion(s.lift, s),
    x = axisMotion(s.travel, s)
  const close = Math.max(
    ...sides.map(
      (k) => (peakSlope * Math.max(0, c[k].open - g[k].angle)) / (6 * c[k].rpm),
    ),
  )
  const delay = c.camera.enabled ? 1 / c.camera.fps : 0
  const durations = {
    scan: delay,
    close,
    raise: y.time,
    move: x.time,
    lower: s.travel ? y.time : 0,
    release: s.travel ? close : 0,
  }
  const time = Object.values(durations).reduce((a, b) => a + b, 0)
  return { durations, time, ax: x.accel, ay: y.accel }
}
// A simple symmetric two-contact screen. Estimate the part of each friction
// cone already used by directing the resultant along the contact chord.
export function capacity(c, g, clock) {
  const p = c.part,
    s = c.task
  const L = g.left,
    R = g.right
  if (
    !g.opposed ||
    !L.point ||
    !R.point ||
    !L.outward ||
    !R.outward ||
    L.status !== 'contact' ||
    R.status !== 'contact'
  )
    return null
  const dx = R.point[0] - L.point[0],
    dz = R.point[1] - L.point[1]
  const dist = Math.hypot(dx, dz)
  if (dist < 0.001 || Math.min(L.lever, R.lever) < 0.01) return null
  const unit = [dx / dist, dz / dist]
  const align = Math.min(
    1,
    ...sides.map((k, i) => {
      const n = g[k].outward
      return (i ? 1 : -1) * (n[0] * unit[0] + n[1] * unit[1])
    }),
  )
  const residual = align > 0 ? (1 + p.mu * p.mu) * align * align - 1 : -1
  const muVertical = Math.sqrt(Math.max(0, residual))
  const available = sides.map(
    (k) => (10 * c[k].torque * (c[k].eff / 100)) / g[k].lever,
  )
  const force = Math.min(...available)
  const perKg =
    s.lift && muVertical > 0 ? (G + clock.ay) / (2 * muVertical) + clock.ax : 0
  const feasible = residual >= -1e-10 && (!s.lift || muVertical > 0)
  const demand = feasible
    ? s.margin * Math.max(s.grip, (perKg * p.mass) / 1000)
    : null
  const massLimit =
    perKg > 0 && force >= s.margin * s.grip
      ? (force / s.margin / perKg) * 1000
      : 0
  const torque =
    demand === null
      ? null
      : sides.map((k) => (demand * g[k].lever) / 10 / (c[k].eff / 100))
  const offset = Math.abs(
    (L.point[0] - p.x) * unit[1] - (L.point[1] - p.z) * unit[0],
  )
  return {
    left: available[0],
    right: available[1],
    available: force,
    demand,
    torque,
    muVertical,
    align,
    massLimit,
    offset,
    ratio: demand === null ? 0 : force / demand,
    ok: feasible && force >= demand,
  }
}

// Invert one subsystem at a time, keeping the requested task and all
// other settings fixed. Each drive can finish earlier and wait for its mate.
function requirements(c, camera, g, clock, grip, problems) {
  const certain = !problems.some(
    (p) => p.group === 'geometry' || (p.group === 'force' && p.id !== 'weak'),
  )
  const axesOK = !problems.some((p) => p.group === 'motion' && p.id !== 'slow')
  const d = clock.durations
  const budget =
    (c.task.deadline - d.scan - d.raise - d.move - d.lower) /
    (c.task.travel ? 2 : 1)
  // Keep aspect ratio exactly, with integer image dimensions.
  const gcd = (a, b) => (b ? gcd(b, a % b) : a)
  let resolution = null
  if (camera.enabled && camera.inside) {
    const k = c.camera,
      div = gcd(k.width, k.height)
    const factor = Math.max(
      k.minPixels / camera.pixels,
      camera.error / c.task.tolerance,
      32 / k.width,
      32 / k.height,
    )
    const n = Math.ceil(div * factor - 1e-10)
    resolution = [(k.width / div) * n, (k.height / div) * n]
  }
  return {
    resolution,
    rpm:
      certain && axesOK && budget > 1e-10
        ? sides.map(
            (k) => (peakSlope * (c[k].open - g[k].angle)) / (6 * budget),
          )
        : null,
    torque: certain ? (grip?.torque ?? null) : null,
    massGrams: certain && c.task.lift && grip?.torque ? grip.massLimit : null,
  }
}
export function evaluate(input, pair, closed = true) {
  const c = effective(checked(input)),
    s = c.task
  const camera = vision(c)
  const geometry = analyzeGeometry(c, pair)
  const clock = chain(c, geometry)
  const grip = capacity(c, geometry, clock)
  const problems = []
  const note = (group, id, level = 'fail', side = null) =>
    problems.push({ group, id, level, side })
  if (camera.enabled) {
    if (!camera.inside) note('vision', 'fov')
    if (camera.mm && camera.pixels + 1e-9 < c.camera.minPixels)
      note('vision', 'pixels')
    if (camera.error > s.tolerance + 1e-9) note('vision', 'error')
  }
  if (!closed) note('geometry', 'openmesh', 'review')
  if (geometry.floor < -1e-4) note('geometry', 'floor')
  if (geometry.overlap <= 1e-5) note('geometry', 'height')
  // Conservative swept envelope of the part relative to a fixed camera.
  // This can only flag a possible intersection with the optical centre.
  if (
    camera.enabled &&
    camera.inside &&
    s.lift &&
    c.camera.distance <= c.part.height + s.lift
  ) {
    const [w, d] = footprint(c.part)
    const dx = c.camera.x - c.part.x
    if (
      Math.abs(c.camera.z - c.part.z) <= d / 2 &&
      (Math.abs(dx) <= w / 2 ||
        Math.abs(dx - s.travel) <= w / 2 ||
        (c.camera.distance >= s.lift && dx >= 0 && dx <= s.travel))
    )
      note('motion', 'clearance', 'review')
  }
  if (geometry.heightMismatch) note('geometry', 'heightMismatch', 'review')
  if (geometry.uncertain) note('geometry', 'approx', 'review')
  if (geometry.collision) note('geometry', 'collision')
  for (const k of sides) {
    const j = geometry[k]
    if (j.status !== 'contact') note('geometry', j.status, 'fail', k)
    else if (j.angle - c[k].stop < 0.2) note('geometry', 'limit', 'review', k)
  }
  if (!grip && sides.every((k) => geometry[k].status === 'contact'))
    note('geometry', 'opposed', 'review')
  if (grip) {
    if (grip.offset > Math.max(0.5, c.part.width * 0.08))
      note('force', 'moment', 'review')
    if (grip.demand === null)
      note('force', 'cone', c.part.mu === 0 && s.lift ? 'fail' : 'review')
    else
      for (const k of sides)
        if (grip[k] < grip.demand) note('force', 'weak', 'fail', k)
  }
  if (s.lift && s.stage === 'none') note('motion', 'liftAxis')
  else if (s.lift > s.vertical) note('motion', 'liftRange')
  if (s.travel && s.stage !== 'xz') note('motion', 'travelAxis')
  else if (s.travel > s.horizontal) note('motion', 'travelRange')
  if (clock.time > s.deadline) note('motion', 'slow')
  const status = problems.some((i) => i.level === 'fail')
    ? 'fail'
    : problems.length
      ? 'review'
      : 'pass'
  const sizing = requirements(c, camera, geometry, clock, grip, problems)
  return { status, problems, geometry, camera, clock, grip, sizing }
}

// Kinematic illustration of the tested command only. Never synthesize the
// successful transfer of a part after a failed or inconclusive estimate.
export function poseAt(input, r, u) {
  const c = effective(input),
    d = r.clock.durations
  const g = r.geometry
  const names = Object.keys(d)
  const stop = r.status !== 'pass'
  const before =
    !r.camera.ok ||
    g.floor < -0.0001 ||
    g.collision ||
    sides.some((s) => g[s].status === 'blocked')
  const steps = before ? ['scan'] : stop ? ['scan', 'close'] : names
  const end = steps.reduce((sum, k) => sum + d[k], 0)
  let rem = Math.min(1, Math.max(0, u)) * end
  let phase = steps.at(-1)
  const ratios = {}
  for (const k of names) {
    const a =
      steps.includes(k) && d[k] > 0 ? Math.min(1, Math.max(0, rem / d[k])) : 0
    if (steps.includes(k) && d[k] > 0 && rem > 0) phase = k
    ratios[k] = a ** 3 * (10 - 15 * a + 6 * a * a)
    rem -= d[k]
  }
  if (u === 0) phase = d.scan ? 'scan' : 'close'
  const shoulder = ratios.close - ratios.release
  const q = (k) => c[k].open + (g[k].angle - c[k].open) * shoulder
  return {
    left: q('left'),
    right: q('right'),
    lift: c.task.lift * (ratios.raise - ratios.lower),
    travel: c.task.travel * ratios.move,
    held: !stop && ratios.close >= 1 - 1e-9 && ratios.release === 0,
    placed: !stop && ratios.release > 0,
    phase,
    time: end * u,
    end,
  }
}
