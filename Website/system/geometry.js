// Horizontal, rigid rotary jaws. Millimetres, Y up, Z forward.
// A part is an upright extrusion. Clip each triangle to its vertical slab,
// then find first contact between that projection and the part footprint.
// This preserves concavities, cavities and the angular path of every feature.
// It models a stationary part until both motors stop, without slip or compliance.

const DEG = Math.PI / 180
const EPS = 1e-7 // mm
const ANGLE_EPS = 1e-9 // radians
const dot = (a, b) => a.x * b.x + a.z * b.z
const sub = (a, b) => ({ x: a.x - b.x, z: a.z - b.z })
const norm = (a) => Math.hypot(a.x, a.z)
const turn = (p, c, s) => ({ x: p.x * c + p.z * s, z: p.z * c - p.x * s })
const lerp = (p, q, t) => ({
  x: p.x + t * (q.x - p.x),
  y: p.y + t * (q.y - p.y),
  z: p.z + t * (q.z - p.z),
})

function line(a, b) {
  const v = sub(b, a)
  const len = norm(v)
  if (len < EPS) return null
  const n = { x: v.z / len, z: -v.x / len }
  return { a, b, v, n, d: dot(n, a), len }
}

function outline(part) {
  if (part.shape === 'cylinder') return null
  const w = part.width / 2,
    d = part.depth / 2
  const corners =
    part.shape === 'hex'
      ? Array.from({ length: 6 }, (_, j) => {
          const a = (30 + j * 60) * DEG,
            r = part.width / Math.sqrt(3)
          return [r * Math.cos(a), r * Math.sin(a)]
        })
      : [
          [-w, -d],
          [w, -d],
          [w, d],
          [-w, d],
        ]
  const yaw = (part.yaw ?? 0) * DEG
  return corners.map(([x, z]) => turn({ x, z }, Math.cos(yaw), Math.sin(yaw)))
}
function faces(corners) {
  return corners.map((p, i) => line(p, corners[(i + 1) % corners.length]))
}

function clip(vertices, y, above) {
  const keep = (p) => (above ? p.y >= y : p.y <= y)
  const out = []
  let p = vertices.at(-1)
  for (const q of vertices) {
    if (keep(p) !== keep(q)) out.push(lerp(p, q, (y - p.y) / (q.y - p.y)))
    if (keep(q)) out.push(q)
    p = q
  }
  return out
}

// Height of a projected triangle at (x,z). Use the ray-crossing half-open
// convention at shared edges, so a triangulated cap is counted only once.
function heightAt(tri, x, z) {
  let odd = false
  for (let i = 0; i < 3; i++) {
    const a = tri[i],
      b = tri[(i + 1) % 3]
    if (
      a.z > z !== b.z > z &&
      x < a.x + ((z - a.z) * (b.x - a.x)) / (b.z - a.z)
    )
      odd = !odd
  }
  if (!odd) return null
  const [a, b, c] = tri,
    u = sub(b, a),
    v = sub(c, a)
  const det = u.x * v.z - u.z * v.x
  if (!det) return null
  const f = ((x - a.x) * v.z - (z - a.z) * v.x) / det
  const g = (u.x * (z - a.z) - u.z * (x - a.x)) / det
  return a.y + (b.y - a.y) * f + (c.y - a.y) * g
}

function overlapsAtOpen(a, b, center, radius, edges) {
  if (!edges) {
    const v = sub(b, a)
    const t = Math.max(
      0,
      Math.min(1, dot(sub(center, a), v) / (dot(v, v) || 1)),
    )
    return norm(sub(lerp(a, b, t), center)) <= radius + EPS
  }
  let lo = 0,
    hi = 1
  for (const { n, d } of edges) {
    const p = dot(n, a) - d - EPS,
      q = dot(n, b) - d - EPS
    if (p > 0 && q > 0) return false
    if (p > 0) lo = Math.max(lo, p / (p - q))
    if (q > 0) hi = Math.min(hi, p / (p - q))
    if (lo > hi) return false
  }
  return true
}

// For a point rotating around the origin, n·R(point)=distance reduces
// to A cos(q)+B sin(q)=distance. Test both roots, including tangencies.
function roots(p, sign, n, d, best, hit) {
  const a = dot(n, p),
    b = sign * (n.x * p.z - n.z * p.x)
  const radius = Math.hypot(a, b)
  if (radius === 0 || Math.abs(d) > radius + 1e-10) return
  const phase = Math.atan2(b, a)
  const half = Math.acos(Math.min(1, Math.max(-1, d / radius)))
  for (let angle of [phase - half, phase + half]) {
    if (angle < -ANGLE_EPS) angle += 2 * Math.PI
    if (angle > best.open + ANGLE_EPS || angle < best.angle - ANGLE_EPS)
      continue
    angle = Math.max(best.stop, Math.min(best.open, angle))
    hit(angle, turn(p, Math.cos(angle), sign * Math.sin(angle)))
  }
}

function footprintNormal(point, center, edges) {
  if (!edges) {
    const r = sub(point, center),
      l = norm(r) || 1
    return [r.x / l, r.z / l]
  }
  // At polygon corners the bisector is only a representative direction.
  let x = 0,
    z = 0
  for (const { d, n } of edges) {
    if (Math.abs(dot(n, point) - d) < 1e-5) {
      x += n.x
      z += n.z
    }
  }
  const l = Math.hypot(x, z) || 1
  return [x / l, z / l]
}

function solveFinger(mesh, pivot, sign, motor, part, corners, heights) {
  const { open, stop } = motor
  const best = {
    angle: stop * DEG,
    stop: stop * DEG,
    open: open * DEG,
    point: null,
  }
  const empty = (status, angle) => ({
    status,
    angle,
    point: null,
    lever: 0,
    pointY: null,
    side: false,
    outward: null,
  })
  const center = { x: part.x - pivot, z: part.z }
  const radius = part.width / 2
  const points = corners?.map((v) => ({ x: v.x + center.x, z: v.z + center.z }))
  const edges = points && faces(points)
  const c = Math.cos(best.open),
    s = sign * Math.sin(best.open)
  const localCenter = turn(center, c, -s)
  const localEdges = points && faces(points.map((p) => turn(p, c, -s)))
  const bound = points ? Math.max(...corners.map(norm)) : radius
  const minR = Math.max(0, norm(center) - bound),
    maxR = norm(center) + bound

  // The part's outside X support line can reject whole swept triangles.
  // With motor travel below 180°, a rotating vertex has at most one
  // X extremum in the remaining interval. Check both ends and exclude
  // a possible interior minimum using the derivative signs.
  const support =
    sign * center.x +
    (corners ? Math.max(...corners.map((p) => sign * p.x)) : radius) +
    EPS
  let startC = Math.cos(best.angle),
    startS = Math.sin(best.angle)
  const endS = s * sign
  function beyond(i) {
    const x = sign * (mesh[i] - pivot),
      z = mesh[i + 2]
    return (
      x * startC + z * startS > support &&
      x * c + z * endS > support &&
      (z * startC - x * startS >= 0 || z * c - x * endS <= 0)
    )
  }
  let triangle = -1
  function record(angle, point, y0, y1 = y0) {
    const tied = best.point && Math.abs(angle - best.angle) <= ANGLE_EPS
    if (!tied) heights.length = 0
    // At first touch each clipped triangle meets the convex part in a
    // convex set. Its Y extent spans all tied roots on that triangle.
    // Keep disconnected pads separate, even at identical angles.
    const band = heights.at(-1)
    if (band?.triangle === triangle) {
      band.lo = Math.min(band.lo, y0, y1)
      band.hi = Math.max(band.hi, y0, y1)
    } else {
      heights.push({ triangle, lo: Math.min(y0, y1), hi: Math.max(y0, y1) })
    }
    // Choose a representative point nearest the centre height, then
    // the one with the longer moment arm. Preserve the full edge above.
    const y = Math.max(
      Math.min(y0, y1),
      Math.min(part.height / 2, Math.max(y0, y1)),
    )
    if (tied) {
      const delta =
        Math.abs(y - part.height / 2) - Math.abs(best.y - part.height / 2)
      if (
        delta > EPS ||
        (Math.abs(delta) < EPS && norm(point) <= norm(best.point))
      )
        return
    }
    startC = Math.cos(angle)
    startS = Math.sin(angle)
    best.angle = angle
    best.point = point
    best.y = y
  }
  function traceEdge(a, b) {
    const edge = line(a, b)
    // Radial intervals are invariant under rotation, even when the part
    // is offset. This rejects bolt holes and other distant mesh details.
    const max = Math.max(norm(a), norm(b))
    if (max < minR - EPS) return
    if (edge) {
      const t = Math.min(1, Math.max(0, -dot(edge.v, a) / edge.len ** 2))
      if (norm(lerp(a, b, t)) > maxR + EPS) return
    } else if (max > maxR + EPS) return

    // Jaw vertex against one fixed face (or a circle).
    const endY = edge ? a.y : b.y
    if (edges) {
      for (const f of edges)
        roots(a, sign, f.n, f.d, best, (q, p) => {
          const length = dot(sub(p, f.a), f.v) / f.len
          if (length >= -EPS && length <= f.len + EPS) record(q, p, a.y, endY)
        })
    } else {
      const d = (dot(a, a) + dot(center, center) - radius ** 2) / 2
      roots(a, sign, center, d, best, (q, p) => record(q, p, a.y, endY))
    }

    // Reverse the frame to test a fixed part vertex against a moving
    // finite segment, or a circle centre against its two offset lines.
    if (!edge) return
    function test(q, p) {
      const length = dot(sub(p, a), edge.v) / edge.len
      if (length < -EPS || length > edge.len + EPS) return
      const contact = lerp(a, b, Math.max(0, Math.min(1, length / edge.len)))
      record(q, turn(contact, Math.cos(q), sign * Math.sin(q)), contact.y)
    }
    if (points) {
      for (const p of points) roots(p, -sign, edge.n, edge.d, best, test)
    } else {
      roots(center, -sign, edge.n, edge.d + radius, best, test)
      roots(center, -sign, edge.n, edge.d - radius, best, test)
    }
  }

  let above = 0,
    below = 0
  const low = EPS,
    high = part.height - EPS
  const lower2 = Math.max(0, minR - EPS) ** 2,
    upper2 = (maxR + EPS) ** 2
  for (let i = 0; i < mesh.length; i += 9) {
    triangle = i
    if (beyond(i) && beyond(i + 3) && beyond(i + 6)) continue
    // Radius tests on the triangle's whole bounding rectangle also
    // retain any face intersected by the containment ray.
    const x0 = Math.min(mesh[i], mesh[i + 3], mesh[i + 6]) - pivot
    const x1 = Math.max(mesh[i], mesh[i + 3], mesh[i + 6]) - pivot
    const z0 = Math.min(mesh[i + 2], mesh[i + 5], mesh[i + 8])
    const z1 = Math.max(mesh[i + 2], mesh[i + 5], mesh[i + 8])
    if (
      Math.max(0, x0, -x1) ** 2 + Math.max(0, z0, -z1) ** 2 > upper2 ||
      Math.max(-x0, x1) ** 2 + Math.max(-z0, z1) ** 2 < lower2
    )
      continue
    const min = Math.min(mesh[i + 1], mesh[i + 4], mesh[i + 7])
    const max = Math.max(mesh[i + 1], mesh[i + 4], mesh[i + 7])
    let poly = [0, 3, 6].map((j) => ({
      x: mesh[i + j] - pivot,
      y: mesh[i + j + 1],
      z: mesh[i + j + 2],
    }))
    // A projected face can contain the entire footprint without any edge
    // crossing. Also check containment when a closed shell encloses the part.
    const y = heightAt(poly, localCenter.x, localCenter.z)
    if (y !== null) {
      if (y >= low && y <= high) return empty('blocked', open)
      if (y > part.height / 2) above++
      else below++
    }
    if (min > high || max < low) continue
    if (min < low) poly = clip(poly, low, true)
    if (max > high) poly = clip(poly, high, false)
    for (let j = 0; j < poly.length; j++) {
      const a = poly[j],
        b = poly[(j + 1) % poly.length]
      if (overlapsAtOpen(a, b, localCenter, radius, localEdges))
        return empty('blocked', open)
      traceEdge(a, b)
    }
  }
  if (above % 2 && below % 2) return empty('blocked', open)
  if (!best.point) return empty('miss', stop)
  return {
    status: 'contact',
    angle: best.angle / DEG,
    point: [best.point.x + pivot, best.point.z],
    pointY: best.y,
    lever: norm(best.point),
    side: sign * (best.point.x - center.x) > 1e-5,
    outward: footprintNormal(best.point, center, edges),
  }
}

// Sample simultaneous travel independently of part contact. Broad phase
// uses rotating bounding boxes, but only intersecting triangles (or nested
// closed meshes on entry) can report a collision.
function bounds(mesh, indices = null) {
  const lo = [Infinity, Infinity, Infinity],
    hi = [-Infinity, -Infinity, -Infinity]
  function include(i) {
    for (let j = i; j < i + 9; j += 3)
      for (let k = 0; k < 3; k++) {
        lo[k] = Math.min(lo[k], mesh[j + k])
        hi[k] = Math.max(hi[k], mesh[j + k])
      }
  }
  if (indices) for (const i of indices) include(i)
  else for (let i = 0; i < mesh.length; i += 9) include(i)
  return { mesh, indices, lo, hi, count: indices?.length ?? mesh.length / 9 }
}
function children(box) {
  if (box.children) return box.children
  const widths = box.hi.map((x, i) => x - box.lo[i])
  const axis = widths.indexOf(Math.max(...widths))
  const mesh = box.mesh
  const centroid = (i) =>
    mesh[i + axis] + mesh[i + axis + 3] + mesh[i + axis + 6]
  const ids = box.indices ?? Array.from({ length: box.count }, (_, i) => i * 9)
  ids.sort((a, b) => centroid(a) - centroid(b))
  const mid = ids.length >> 1
  box.children = [bounds(mesh, ids.slice(0, mid)), bounds(mesh, ids.slice(mid))]
  return box.children
}
function pose(pivot, angle) {
  const c = Math.cos(angle),
    s = Math.sin(angle)
  return {
    bounds(box) {
      const { lo, hi } = box
      const x = (lo[0] + hi[0]) / 2 - pivot,
        z = (lo[2] + hi[2]) / 2
      const w = (hi[0] - lo[0]) / 2,
        d = (hi[2] - lo[2]) / 2
      return {
        x: pivot + c * x + s * z,
        z: c * z - s * x,
        w: Math.abs(c) * w + Math.abs(s) * d,
        d: Math.abs(c) * d + Math.abs(s) * w,
      }
    },
    vertex(mesh, i) {
      const x = mesh[i] - pivot,
        z = mesh[i + 2]
      return [pivot + c * x + s * z, mesh[i + 1], c * z - s * x]
    },
    inverse([x, y, z]) {
      return {
        x: pivot + c * (x - pivot) - s * z,
        y,
        z: c * z + s * (x - pivot),
      }
    },
  }
}
function triangles(box, T) {
  const ids = box.indices ?? Array.from({ length: box.count }, (_, i) => 9 * i)
  return ids.map((i) => [0, 3, 6].map((k) => T.vertex(box.mesh, i + k)))
}
const minus3 = ([x, y, z], [a, b, c]) => [x - a, y - b, z - c]
const cross = ([x, y, z], [a, b, c]) => [
  y * c - z * b,
  z * a - x * c,
  x * b - y * a,
]
function triangleHit(A, B) {
  // Separating-axis test, including in-plane directions for coplanar faces.
  function separate([x, y, z]) {
    const l = Math.hypot(x, y, z)
    if (l < 1e-14) return false
    const f = (p) => x * p[0] + y * p[1] + z * p[2]
    const a = f(A[0]),
      b = f(A[1]),
      c = f(A[2]),
      d = f(B[0]),
      e = f(B[1]),
      g = f(B[2])
    return (
      Math.max(a, b, c) + l * EPS < Math.min(d, e, g) ||
      Math.max(d, e, g) + l * EPS < Math.min(a, b, c)
    )
  }
  const e = (t) => [minus3(t[1], t[0]), minus3(t[2], t[1]), minus3(t[0], t[2])]
  const a = e(A),
    b = e(B),
    n = cross(a[0], a[1]),
    m = cross(b[0], b[1])
  if (separate(n) || separate(m)) return false
  for (const u of a) {
    if (separate(cross(n, u))) return false
    for (const v of b) if (separate(cross(u, v))) return false
  }
  for (const v of b) if (separate(cross(m, v))) return false
  return true
}
// A file can contain several disconnected shells. If none of their
// boundary triangles cross, one vertex per connected shell suffices for
// a containment test at the initial pose. Weld by exact imported position.
function representatives({ mesh, count }) {
  const roots = new Int32Array(count).fill(-1),
    seen = new Map()
  function find(k) {
    let owner = k
    while (roots[owner] >= 0) owner = roots[owner]
    while (k !== owner) {
      const next = roots[k]
      roots[k] = owner
      k = next
    }
    return owner
  }
  for (let i = 0; i < count; i++) {
    for (let j = i * 9; j < i * 9 + 9; j += 3) {
      const key = mesh[j] + ',' + mesh[j + 1] + ',' + mesh[j + 2]
      const prior = seen.get(key)
      if (prior === undefined) seen.set(key, i)
      else {
        const a = find(prior),
          b = find(i)
        if (a !== b) roots[b] = a
      }
    }
  }
  const vertices = []
  for (let i = 0; i < count; i++) if (roots[i] === -1) vertices.push(i * 9)
  return vertices
}
function contains(p, mesh) {
  let hits = 0
  for (let i = 0; i < mesh.length; i += 9) {
    if (Math.max(mesh[i + 1], mesh[i + 4], mesh[i + 7]) <= p.y) continue
    const t = [0, 3, 6].map((j) => ({
      x: mesh[i + j],
      y: mesh[i + j + 1],
      z: mesh[i + j + 2],
    }))
    const y = heightAt(t, p.x, p.z)
    if (y !== null && y > p.y) hits++
  }
  return hits % 2 === 1
}
function interference(c, L, R, left, right) {
  const lOpen = c.left.open,
    rOpen = c.right.open
  const steps = Math.max(
    1,
    Math.ceil(2 * Math.max(lOpen - left.angle, rOpen - right.angle)),
  )
  // Avoid quadratic workloads from interleaved high-detail imports.
  // Exhaustion produces an explicit review outcome, never a clear pass.
  let remaining = 150000
  function nested(outer, outerPose, inner, innerPose) {
    const { lo, hi } = outer
    for (const i of representatives(inner)) {
      const p = outerPose.inverse(innerPose.vertex(inner.mesh, i))
      if (
        p.x < lo[0] ||
        p.x > hi[0] ||
        p.y < lo[1] ||
        p.y > hi[1] ||
        p.z < lo[2] ||
        p.z > hi[2]
      )
        continue
      remaining -= outer.count
      if (remaining < 0) return false
      if (contains(p, outer.mesh)) return true
    }
    return false
  }
  for (let j = 0; j <= steps; j++) {
    const t = j / steps
    const l = pose(-c.spacing / 2, -(lOpen + (left.angle - lOpen) * t) * DEG)
    const r = pose(c.spacing / 2, (rOpen + (right.angle - rOpen) * t) * DEG)
    let boundsOverlap = false
    function intersect(a, b) {
      if (--remaining < 0) return false
      if (a.lo[1] > b.hi[1] + EPS || b.lo[1] > a.hi[1] + EPS) return false
      const p = l.bounds(a),
        q = r.bounds(b)
      if (
        Math.abs(p.x - q.x) > p.w + q.w + EPS ||
        Math.abs(p.z - q.z) > p.d + q.d + EPS
      )
        return false
      if (a === L && b === R) boundsOverlap = true
      if (Math.max(a.count, b.count) <= 4) {
        const A = triangles(a, l),
          B = triangles(b, r)
        for (const u of A)
          for (const v of B) {
            if (--remaining < 0) return false
            if (triangleHit(u, v)) return true
          }
        return false
      }
      return a.count > b.count
        ? children(a).some((branch) => intersect(branch, b))
        : children(b).some((branch) => intersect(a, branch))
    }
    if (intersect(L, R))
      return { collision: true, collisionAt: t, uncertain: false }
    if (
      j === 0 &&
      boundsOverlap &&
      remaining >= 0 &&
      (nested(L, l, R, r) || nested(R, r, L, l))
    )
      return { collision: true, collisionAt: 0, uncertain: false }
    if (remaining < 0)
      return { collision: false, collisionAt: null, uncertain: true }
  }
  return { collision: false, collisionAt: null, uncertain: false }
}

// Minimum distance between the two unions of contact heights.
// An overlapping height is necessary for the planar force estimate,
// but does not establish force closure or simultaneous load sharing.
function heightGap(left, right) {
  const byHeight = (a, b) => a.lo - b.lo
  left.sort(byHeight)
  right.sort(byHeight)
  let gap = Infinity
  for (let i = 0, j = 0; i < left.length && j < right.length;) {
    const a = left[i],
      b = right[j]
    if (a.hi < b.lo) {
      gap = Math.min(gap, b.lo - a.hi)
      i++
    } else if (b.hi < a.lo) {
      gap = Math.min(gap, a.lo - b.hi)
      j++
    } else return 0
  }
  return gap
}

export function analyzeGeometry(c, pair) {
  const corners = outline(c.part)
  const L = bounds(pair.left),
    R = bounds(pair.right)
  const floor = Math.min(L.lo[1], R.lo[1])
  const overlap = Math.max(
    0,
    Math.min(L.hi[1], R.hi[1], c.part.height) - Math.max(L.lo[1], R.lo[1], 0),
  )
  const leftHeights = [],
    rightHeights = []
  const left = solveFinger(
    pair.left,
    -c.spacing / 2,
    -1,
    c.left,
    c.part,
    corners,
    leftHeights,
  )
  const right = solveFinger(
    pair.right,
    c.spacing / 2,
    1,
    c.right,
    c.part,
    corners,
    rightHeights,
  )
  const contactHeightGap =
    left.status === 'contact' && right.status === 'contact'
      ? heightGap(leftHeights, rightHeights)
      : null
  return {
    contactHeightGap,
    heightMismatch: contactHeightGap !== null && contactHeightGap > 1e-4,
    left,
    right,
    floor,
    overlap,
    opposed: left.side && right.side,
    ...interference(c, L, R, left, right),
  }
}
