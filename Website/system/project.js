import { checked } from './config.js'
import {
  bounds,
  parseMesh,
  splitPair,
  mirrorMesh,
  transformMesh,
  MAX_TRIANGLES,
} from './mesh.js'

export function decode(text, cap = MAX_TRIANGLES * 36) {
  if (typeof text !== 'string' || text.length > 4 * Math.ceil(cap / 3))
    throw Error('size')
  const bin = atob(text)
  if (bin.length > cap) throw Error('size')
  return Uint8Array.from(bin, (v) => v.charCodeAt(0))
}
function encode(mesh) {
  const raw = new Uint8Array(mesh.buffer, mesh.byteOffset, mesh.byteLength)
  let s = ''
  for (let i = 0; i < raw.length; i += 8192)
    s += String.fromCharCode(...raw.subarray(i, i + 8192))
  return btoa(s)
}
export function loadStock(source) {
  const right = parseMesh(decode(source), 'right.stl')
  return inspect({ right, left: mirrorMesh(right) })
}
export function inspect(pair) {
  const { left, right } = pair
  const info = { left: bounds(left), right: bounds(right) }
  if (
    Object.values(info).some(
      (b) => b.min.some((n) => n < -5000) || b.max.some((n) => n > 5000),
    )
  )
    throw Error('range')
  return { pair, info, closed: info.left.closed && info.right.closed }
}
export function compile(mode, parts) {
  if (
    !['pair', 'two', 'left', 'right'].includes(mode) ||
    !Array.isArray(parts) ||
    parts.length !== (mode === 'two' ? 2 : 1)
  )
    throw Error('invalid')
  const list = parts.map(({ mesh, pose }) => transformMesh(mesh, pose))
  const a = list[0]
  if (mode === 'pair') return inspect(splitPair(a))
  if (mode === 'two') return inspect({ left: a, right: list[1] })
  return inspect(
    mode === 'left'
      ? { left: a, right: mirrorMesh(a) }
      : { right: a, left: mirrorMesh(a) },
  )
}
export function saveProject(c, pair) {
  return JSON.stringify({
    format: 'griplab-1',
    config: checked(c),
    ...(c.jaw === 'custom'
      ? { geometry: { left: encode(pair.left), right: encode(pair.right) } }
      : {}),
  })
}
export function readProject(text) {
  if (text.length > 6 * 1024 * 1024) throw Error('size')
  const root = JSON.parse(text)
  if (root?.format !== 'griplab-1') throw Error('project')
  const c = checked(root.config)
  if (c.jaw !== 'custom') return { c }
  const decodeMesh = (key) => {
    const b = decode(root.geometry?.[key])
    if (!b.length || b.length % 36 || b.length > 36 * MAX_TRIANGLES)
      throw Error('invalid')
    return new Float32Array(b.buffer)
  }
  return {
    c,
    model: inspect({ left: decodeMesh('left'), right: decodeMesh('right') }),
  }
}
export function binaryStl(mesh) {
  const size = mesh.length / 9,
    raw = new ArrayBuffer(84 + size * 50)
  const v = new DataView(raw)
  v.setUint32(80, size, true)
  for (let i = 0; i < size; i++) {
    const p = i * 9,
      at = 84 + 50 * i
    const a = [0, 1, 2].map((k) => mesh[p + k + 3] - mesh[p + k]),
      b = [0, 1, 2].map((k) => mesh[p + k + 6] - mesh[p + k])
    const n = [0, 1, 2].map(
      (_, j) =>
        a[(j + 1) % 3] * b[(j + 2) % 3] - a[(j + 2) % 3] * b[(j + 1) % 3],
    )
    const length = Math.hypot(...n) || 1
    n.forEach((x, k) => v.setFloat32(at + 4 * k, x / length, true))
    for (let j = 0; j < 9; j++) v.setFloat32(at + 12 + j * 4, mesh[p + j], true)
  }
  return raw
}
