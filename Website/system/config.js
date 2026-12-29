// Geometry uses mm, angles use degrees, torque is held in N·cm.
export const defaults = {
  jaw: 'flat',
  spacing: 20,
  left: { torque: 3.2, rpm: 35, eff: 80, open: 24, stop: 0 },
  right: { torque: 3.2, rpm: 35, eff: 80, open: 24, stop: 0 },
  part: {
    shape: 'cylinder',
    width: 24,
    height: 18,
    depth: 16,
    mass: 18,
    mu: 0.45,
    x: 0,
    z: 52,
    yaw: 0,
  },
  camera: {
    enabled: true,
    width: 1920,
    height: 1080,
    distance: 280,
    hfov: 58,
    x: 0,
    z: 52,
    fps: 30,
    pixelError: 2,
    minPixels: 24,
  },
  task: {
    mode: 'place',
    stage: 'xz',
    lift: 30,
    travel: 65,
    vertical: 60,
    horizontal: 120,
    speed: 140,
    accel: 1,
    deadline: 4,
    margin: 1.5,
    grip: 0.15,
    tolerance: 1,
  },
}
export const examples = {
  cap: {},
  block: {
    part: {
      shape: 'box',
      width: 26,
      height: 19,
      depth: 22,
      mass: 22,
      mu: 0.55,
    },
    task: { mode: 'lift' },
  },
  nut: {
    jaw: 'mini',
    part: { shape: 'hex', width: 18, height: 14, mass: 9, mu: 0.55 },
  },
  heavy: { part: { mass: 95, mu: 0.22 } },
  short: { part: { width: 15, mass: 6, height: 16 } },
}
export function preset(id = 'cap') {
  const copy = structuredClone(defaults)
  for (const [k, v] of Object.entries(examples[id])) {
    if (typeof v === 'object') Object.assign(copy[k], v)
    else copy[k] = v
  }
  return copy
}
const motor = {
  torque: [0.001, 10000],
  rpm: [0.01, 6000],
  eff: [1, 100],
  open: [0.1, 120],
  stop: [0, 119.99],
}
export const limits = {
  jaw: ['flat', 'groove', 'mini', 'custom'],
  spacing: [1, 600],
  left: motor,
  right: motor,
  part: {
    shape: ['cylinder', 'box', 'hex'],
    width: [0.5, 400],
    height: [0.5, 400],
    depth: [0.5, 400],
    mass: [0.01, 50000],
    mu: [0, 3],
    x: [-500, 500],
    z: [1, 1000],
    yaw: [-180, 180],
  },
  camera: {
    enabled: [true, false],
    width: [32, 16384, 1],
    height: [32, 16384, 1],
    distance: [10, 5000],
    hfov: [1, 170],
    x: [-3000, 3000],
    z: [-3000, 3000],
    fps: [0.1, 1000],
    pixelError: [0, 500],
    minPixels: [1, 2048],
  },
  task: {
    mode: ['pinch', 'lift', 'place'],
    stage: ['none', 'y', 'xz'],
    lift: [1, 1000],
    travel: [1, 2000],
    vertical: [0, 2000],
    horizontal: [0, 3000],
    speed: [0.1, 5000],
    accel: [0.01, 20],
    deadline: [0.05, 600],
    margin: [1, 10],
    grip: [0.001, 2000],
    tolerance: [0.001, 100],
  },
}
export const get = (o, path) => path.split('.').reduce((a, b) => a[b], o)
export function set(o, path, v) {
  const parts = path.split('.')
  const leaf = parts.pop()
  const parent = parts.reduce((a, b) => a[b], o)
  if (!Object.hasOwn(parent, leaf)) throw Error('field')
  parent[leaf] = v
}
// Copy only known keys from untrusted project files.
export function checked(input) {
  function validate(node, spec, path = '') {
    if (Array.isArray(spec)) {
      if (typeof spec[0] === 'number') {
        if (!(
          Number.isFinite(node) &&
          node >= spec[0] &&
          node <= spec[1] &&
          (!spec[2] || Number.isInteger(node))
        ))
          throw Error(path)
      } else if (!spec.includes(node)) throw Error(path)
      return node
    }
    if (!node || typeof node !== 'object' || Array.isArray(node))
      throw Error(path || 'project')
    return Object.fromEntries(
      Object.entries(spec).map(([k, v]) => [
        k,
        validate(node[k], v, path ? path + '.' + k : k),
      ]),
    )
  }
  const c = validate(input, limits)
  for (const s of ['left', 'right'])
    if (c[s].stop >= c[s].open) throw Error(s + '.stop')
  return c
}
export function effective(c) {
  const task = { ...c.task }
  if (task.mode === 'pinch') task.lift = 0
  if (task.mode !== 'place') task.travel = 0
  return { ...c, task }
}
