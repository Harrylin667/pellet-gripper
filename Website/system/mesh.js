// Local triangle import for the gripper lab. Never load materials, textures,
// sidecar files or code. All coordinate arrays use nonindexed XYZ triples.
export const MAX_FILE_BYTES = 8 * 1024 * 1024
export const MAX_TRIANGLES = 50000
const MAX_VERTICES = 100000
const MAX_COORD = 1e6

function fail(code) {
  throw Object.assign(new Error(code), { code })
}

function verify(mesh) {
  if (!mesh?.length || mesh.length % 9 !== 0) fail('invalid')
  if (mesh.length > MAX_TRIANGLES * 9) fail('triangles')
  for (let i = 0; i < mesh.length; i += 9) {
    for (let j = i; j < i + 9; j++) {
      if (!Number.isFinite(mesh[j]) || Math.abs(mesh[j]) > MAX_COORD)
        fail('coordinates')
    }
    // Validate after conversion to Float32, including after user transforms.
    // Extremely thin CAD triangles may be valid in the original unit system.
    const a = mesh[i + 3] - mesh[i],
      b = mesh[i + 4] - mesh[i + 1],
      c = mesh[i + 5] - mesh[i + 2]
    const d = mesh[i + 6] - mesh[i],
      e = mesh[i + 7] - mesh[i + 1],
      f = mesh[i + 8] - mesh[i + 2]
    if (b * f === c * e && c * d === a * f && a * e === b * d)
      fail('degenerate')
  }
  return mesh
}

const decimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i
function number(s) {
  if (s.length > 64 || !decimal.test(s) || Math.abs(Number(s)) > MAX_COORD)
    fail('coordinates')
  return Number(s)
}

function* records(bytes, obj) {
  let source
  try {
    source = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    fail('invalid')
  }
  if (/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(source)) fail('invalid')
  // Avoid an array of millions of empty lines for a malformed text file.
  for (const match of source.matchAll(/[^\r\n]+/g)) {
    const line = (obj ? match[0].split('#', 1)[0] : match[0]).trim()
    if (!line) continue
    if (line.length > 8192) fail('triangles')
    yield line.split(/\s+/)
  }
}

function stl(bytes) {
  // Binary headers may also start with "solid". A valid record count gives
  // the exact length, including each two-byte attribute field.
  if (bytes.length >= 84) {
    const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    const count = data.getUint32(80, true)
    if (84 + count * 50 === bytes.length) {
      if (count > MAX_TRIANGLES) fail('triangles')
      if (!count) fail('degenerate')
      const mesh = new Float32Array(count * 9)
      for (let n = 0; n < count; n++) {
        const start = 84 + n * 50 + 12
        for (let j = 0; j < 9; j++)
          mesh[9 * n + j] = data.getFloat32(start + 4 * j, true)
      }
      return mesh
    }
  }
  // Multiple complete solids in one ASCII file are allowed.
  const xyz = []
  let state = 'solid',
    vertices = 0,
    seen = false
  for (const [token, ...args] of records(bytes, false)) {
    const op = token.toLowerCase()
    if (state === 'facet' && op === 'endsolid') {
      state = 'solid'
      continue
    }
    if (op !== state) fail('invalid')
    if (op === 'solid') {
      seen = true
      state = 'facet'
    } else if (op === 'facet') {
      if (args.length !== 4 || args[0].toLowerCase() !== 'normal')
        fail('invalid')
      args.slice(1).forEach(number)
      if (xyz.length >= MAX_TRIANGLES * 9) fail('triangles')
      state = 'outer'
    } else if (op === 'outer') {
      if (args.length !== 1 || args[0].toLowerCase() !== 'loop') fail('invalid')
      state = 'vertex'
      vertices = 0
    } else if (op === 'vertex') {
      if (args.length !== 3) fail('invalid')
      xyz.push(...args.map(number))
      if (++vertices === 3) state = 'endloop'
    } else if (op === 'endloop') {
      if (args.length) fail('invalid')
      state = 'endfacet'
    } else {
      if (args.length) fail('invalid')
      state = 'facet'
    }
  }
  if (!seen || state !== 'solid') fail('invalid')
  if (!xyz.length) fail('degenerate')
  return new Float32Array(xyz)
}

function convexQuad([a, b, c, d]) {
  // Only triangulate quads whose planar, convex boundary is unambiguous.
  const sub = (a, b) => a.map((x, i) => x - b[i])
  const cross = ([x, y, z], [i, j, k]) => [
    y * k - z * j,
    z * i - x * k,
    x * j - y * i,
  ]
  const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2]
  const n = cross(sub(b, a), sub(c, a))
  const length = Math.hypot(...n)
  if (!length) fail('degenerate')
  const v = sub(d, a)
  if (Math.abs(dot(n, v)) > 1e-6 * length * Math.hypot(...v)) fail('invalid')
  const edges = [sub(b, a), sub(c, b), sub(d, c), sub(a, d)]
  return edges.every((e, i) => dot(cross(e, edges[(i + 1) % 4]), n) > 0)
}

function obj(bytes) {
  const vertices = [],
    xyz = []
  const metadata = new Set(['o', 'g', 's', 'usemtl', 'mtllib'])
  function point(ref) {
    // OBJ position indices are 1-based or relative to the current vertex list.
    if (
      ref.length > 64 ||
      !/^[+-]?\d+(?:\/(?:[+-]?\d+)?\/[+-]?\d+|\/[+-]?\d+)?$/.test(ref)
    )
      fail('invalid')
    const index = Number(ref.split('/', 1)[0])
    if (
      !Number.isSafeInteger(index) ||
      !index ||
      Math.abs(index) > vertices.length
    )
      fail('invalid')
    return vertices[index > 0 ? index - 1 : vertices.length + index]
  }
  for (const [op, ...args] of records(bytes, true)) {
    if (metadata.has(op)) continue
    if (op === 'v') {
      if (vertices.length >= MAX_VERTICES) fail('triangles')
      if (![3, 4, 6, 7].includes(args.length)) fail('invalid')
      const values = args.map(number)
      // Accept Cartesian positions and common RGB/RGBA vertex extensions.
      if (values.length === 4 && values[3] !== 1) fail('invalid')
      vertices.push(values.slice(0, 3))
    } else if (op === 'vt' || op === 'vn') {
      if (!args.length || args.length > 3 || (op === 'vn' && args.length !== 3))
        fail('invalid')
      args.forEach(number)
    } else if (op === 'f') {
      if (args.length !== 3 && args.length !== 4) fail('invalid')
      if (xyz.length + (args.length - 2) * 9 > MAX_TRIANGLES * 9)
        fail('triangles')
      const face = args.map(point)
      const [a, b, c, d] = face
      if (d && !convexQuad(face)) fail('invalid')
      xyz.push(...a, ...b, ...c)
      if (d) xyz.push(...a, ...c, ...d)
    } else fail('invalid')
  }
  if (!xyz.length) fail('degenerate')
  return new Float32Array(xyz)
}

export function parseMesh(input, filename) {
  const extension =
    typeof filename === 'string' &&
    /\.(obj|stl)$/i.exec(filename)?.[1].toLowerCase()
  if (!extension) fail('format')
  if (!(input instanceof ArrayBuffer) && !ArrayBuffer.isView(input))
    fail('invalid')
  if (input.byteLength > MAX_FILE_BYTES) fail('size')
  if (!input.byteLength) fail('invalid')
  const bytes = ArrayBuffer.isView(input)
    ? new Uint8Array(input.buffer, input.byteOffset, input.byteLength)
    : new Uint8Array(input)
  return verify(extension === 'stl' ? stl(bytes) : obj(bytes))
}

export function bounds(mesh) {
  verify(mesh)
  const min = [Infinity, Infinity, Infinity]
  const max = [-Infinity, -Infinity, -Infinity]
  // Weld exact coordinates for an oriented edge check. This cannot detect
  // every pathology, including self-intersections or disconnected solids.
  const ids = new Map(),
    edges = new Map()
  let closed = true
  function vertex(i) {
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], mesh[i + k])
      max[k] = Math.max(max[k], mesh[i + k])
    }
    if (!closed) return 0
    const key = mesh[i] + ',' + mesh[i + 1] + ',' + mesh[i + 2]
    let id = ids.get(key)
    if (id === undefined) ids.set(key, (id = ids.size + 1))
    return id
  }
  function edge(a, b, c) {
    if (!closed) return
    const key = Math.min(a, b) * (MAX_TRIANGLES * 3 + 1) + Math.max(a, b)
    const prev = edges.get(key)
    // Opposite direction, different third vertex, exactly two incident faces.
    const current = a < b ? c : -c
    if (prev === undefined) edges.set(key, current)
    else if (prev * current < 0 && prev !== -current) edges.set(key, 0)
    else closed = false
  }
  for (let i = 0; i < mesh.length; i += 9) {
    const a = vertex(i),
      b = vertex(i + 3),
      c = vertex(i + 6)
    edge(a, b, c)
    edge(b, c, a)
    edge(c, a, b)
  }
  const size = max.map((v, k) => v - min[k])
  if (size.some((x) => x === 0) || edges.size * 2 !== mesh.length / 3)
    closed = false
  return { min, max, size, triangles: mesh.length / 9, closed }
}

export function transformMesh(
  mesh,
  { scale = 1, up = 'Y', yaw = 0, flip = false, dx = 0, dy = 0, dz = 0 } = {},
) {
  verify(mesh)
  if (
    ![scale, yaw, dx, dy, dz].every(Number.isFinite) ||
    scale <= 0 ||
    typeof flip !== 'boolean' ||
    !['X', 'Y', 'Z'].includes(up)
  )
    fail('transform')
  const rad = ((yaw % 360) * Math.PI) / 180
  const snap = (n) => (Math.abs(n) < 1e-14 ? 0 : n)
  const c = snap(Math.cos(rad)),
    s = snap(Math.sin(rad))
  const out = new Float32Array(mesh.length)
  for (let i = 0; i < mesh.length; i += 3) {
    let x = mesh[i],
      y = mesh[i + 1],
      z = mesh[i + 2]
    if (up === 'X') [x, y] = [-y, x]
    if (up === 'Z') [y, z] = [z, -y]
    if (flip) {
      y = -y
      z = -z
    }
    out[i] = (x * c + z * s) * scale + dx
    out[i + 1] = y * scale + dy
    out[i + 2] = (z * c - x * s) * scale + dz
  }
  return verify(out)
}

export function mirrorMesh(mesh) {
  verify(mesh)
  const out = new Float32Array(mesh.length)
  // Reflection reverses handedness. Swap vertices 2 and 3 to keep winding.
  for (let i = 0; i < mesh.length; i += 9) {
    for (let j = 0; j < 9; j += 3) {
      const k = i + (j === 0 ? 0 : 9 - j)
      out[i + j] = -mesh[k]
      out[i + j + 1] = mesh[k + 1]
      out[i + j + 2] = mesh[k + 2]
    }
  }
  return out
}

export function splitPair(mesh) {
  verify(mesh)
  let count = 0
  for (let i = 0; i < mesh.length; i += 9) {
    const lo = Math.min(mesh[i], mesh[i + 3], mesh[i + 6])
    const hi = Math.max(mesh[i], mesh[i + 3], mesh[i + 6])
    if ((lo < 0 && hi > 0) || (lo === 0 && hi === 0)) fail('pair')
    if (lo < 0) count += 9
  }
  if (!count || count === mesh.length) fail('pair')
  const left = new Float32Array(count),
    right = new Float32Array(mesh.length - count)
  let l = 0,
    r = 0
  for (let i = 0; i < mesh.length; i += 9) {
    const side = Math.min(mesh[i], mesh[i + 3], mesh[i + 6]) < 0
    const base = side ? l : r
    const out = side ? left : right
    for (let k = 0; k < 9; k++) out[base + k] = mesh[i + k]
    if (side) l += 9
    else r += 9
  }
  return { left, right }
}
