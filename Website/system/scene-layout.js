// Shared scene measurements. Only the two supplied finger meshes and the
// upright workpiece have analytical meaning. Drive housings, linkages,
// markings and the worktable are illustrative and do not constrain the solve.
export const rad = Math.PI / 180
export const sides = ['left', 'right']

export function outline(part) {
  const { shape, width, depth, x, z, yaw } = part
  const a = shape === 'cylinder' ? 0 : (yaw || 0) * rad,
    cos = Math.cos(a),
    sin = Math.sin(a)
  const n = shape === 'hex' ? 6 : 96
  const radius = shape === 'hex' ? width / Math.sqrt(3) : width / 2
  const pts =
    shape === 'box'
      ? [
          [-width / 2, -depth / 2],
          [width / 2, -depth / 2],
          [width / 2, depth / 2],
          [-width / 2, depth / 2],
        ]
      : Array.from({ length: n }, (_, i) => [
          Math.sin((i * 2 * Math.PI) / n) * radius,
          Math.cos((i * 2 * Math.PI) / n) * radius,
        ])
  return pts.map(([u, v]) => [x + u * cos + v * sin, z + v * cos - u * sin])
}

function bounds() {
  const b = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity }
  b.add = (x, z, r = 0) => {
    b.minX = Math.min(b.minX, x - r)
    b.maxX = Math.max(b.maxX, x + r)
    b.minZ = Math.min(b.minZ, z - r)
    b.maxZ = Math.max(b.maxZ, z + r)
  }
  return b
}

function mount(t, top) {
  // Use the area centroid of the highest level faces for the display
  // attachment. For a curved imported face fall back to a highest vertex.
  let x = 0,
    z = 0,
    sum = 0
  for (let i = 0; i < t.length; i += 9) {
    if (!sum) {
      for (let j = i; j < i + 9; j += 3) {
        if (t[j + 1] === top) {
          x = t[j]
          z = t[j + 2]
          break
        }
      }
    }
    if (t[i + 1] !== top || t[i + 4] !== top || t[i + 7] !== top) continue
    const a = Math.abs(
      (t[i + 3] - t[i]) * (t[i + 8] - t[i + 2]) -
        (t[i + 5] - t[i + 2]) * (t[i + 6] - t[i]),
    )
    if (!a) continue
    if (!sum) x = z = 0
    sum += a
    x += (a * (t[i] + t[i + 3] + t[i + 6])) / 3
    z += (a * (t[i + 2] + t[i + 5] + t[i + 8])) / 3
  }
  return sum ? [x / sum, z / sum] : [x, z]
}

export function layout(c, pair) {
  const b = bounds(),
    p = c.part,
    travel = c.task.travel,
    lift = c.task.lift
  const jaws = {}
  const radius = Math.max(0.1, Math.min(c.spacing * 0.41, 10))
  for (const side of sides) {
    const t = pair[side],
      sign = side === 'left' ? -1 : 1,
      pivot = (sign * c.spacing) / 2
    b.add(pivot, 0, radius * 1.25)
    let top = -Infinity,
      bottom = Infinity
    // Sample display extents at 5° steps. The mechanical tests use their
    // own, finer intersection algorithm in geometry.js.
    const steps = Math.max(1, Math.ceil(c[side].open / 5))
    for (let k = 0; k <= steps; k++) {
      const a = (sign * rad * k * c[side].open) / steps,
        co = Math.cos(a),
        si = Math.sin(a)
      for (let i = 0; i < t.length; i += 3) {
        const x = t[i] - pivot,
          z = t[i + 2]
        b.add(pivot + x * co + z * si, z * co - x * si)
        if (!k) {
          top = Math.max(top, t[i + 1])
          bottom = Math.min(bottom, t[i + 1])
        }
      }
    }
    jaws[side] = { side, sign, pivot, top, bottom, mount: mount(t, top), t }
  }
  const footprint = outline(p)
  const ring =
    Math.max(...footprint.map(([x, z]) => Math.hypot(x - p.x, z - p.z))) + 3
  b.add(p.x, p.z, ring + 3)
  const padding = Math.max(
    8,
    Math.min(20, Math.max(b.maxX - b.minX, b.maxZ - b.minZ) / 8),
  )
  const width = b.maxX - b.minX + 2 * padding + Math.abs(travel),
    depth = b.maxZ - b.minZ + 2 * padding
  const cx = (b.minX + b.maxX + travel) / 2,
    cz = (b.minZ + b.maxZ) / 2
  const armY = Math.max(p.height, jaws.left.top, jaws.right.top) + 2.8
  const peak = armY + radius * 3.9 + lift
  return {
    c,
    jaws,
    radius,
    armY,
    peak,
    footprint,
    ring,
    width,
    depth,
    cx,
    cz,
    travel,
    lift,
  }
}

export function partPosition(l, s) {
  const p = l.c.part
  if (s.placed) return [p.x + l.travel, 0, p.z]
  return s.held ? [p.x + s.travel, s.lift, p.z] : [p.x, 0, p.z]
}
