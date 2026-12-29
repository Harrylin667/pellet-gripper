import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { rad, sides, partPosition } from './scene-layout.js'

function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(geometry, material)
  o.position.set(x, y, z)
  o.castShadow = o.receiveShadow = true
  parent.add(o)
  return o
}

const block = (parent, mat, w, h, d, r, ...pos) =>
  mesh(parent, new RoundedBoxGeometry(w, h, d, 2, r), mat, ...pos)
const disk = (parent, mat, r, h, x, y, z, n = 40) =>
  mesh(parent, new T.CylinderGeometry(r, r, h, n), mat, x, y, z)
function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  parent.add(g)
  return g
}
function ring(parent, mat, r, line, x, y, z) {
  const o = mesh(parent, new T.RingGeometry(r - line, r, 96), mat, x, y, z)
  o.rotation.x = -Math.PI / 2
  o.castShadow = false
}
function lines(parent, segments, color, opacity = 1) {
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(segments, 3))
  parent.add(
    new T.LineSegments(
      geo,
      new T.LineBasicMaterial({
        color,
        transparent: true,
        opacity,
        depthWrite: false,
      }),
    ),
  )
}
export function disposeTree(root) {
  const materials = new Set()
  root.traverse((o) => {
    if (o.geometry) {
      o.geometry.dispose()
      materials.add(o.material)
    }
  })
  for (const m of materials) m.dispose()
  root.removeFromParent()
}

// Metallic housings and connecting arms indicate which independently
// controlled rotary axis drives each jaw. They are scaled for readability.
function drive(head, l, j, finish) {
  const { t, pivot, mount, top } = j
  const { armY, radius: r } = l
  const { silver, alloy, black, rubber, color, chrome } = finish
  const motor = group(head, pivot, armY, 0)
  const rotor = group(motor)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(t, 3))
  geo.computeVertexNormals()
  color.side = T.DoubleSide
  mesh(rotor, geo, color, -pivot, -armY, 0)
  // The displayed pivot is the parent of both the real mesh and its arm.
  const x = mount[0] - pivot,
    z = mount[1],
    length = Math.hypot(x, z)
  const arm = group(rotor)
  arm.rotation.y = Math.atan2(x, z)
  const w = Math.min(7, r * 0.87)
  block(arm, black, w, 2.8, length + w, 0.8, 0, 0, length / 2)
  block(arm, alloy, w * 0.9, 1.5, length + w * 0.91, 0.62, 0, 0.95, length / 2)
  if (length > w * 2.3) {
    const k = length - 1.85 * w
    block(arm, black, w * 0.4, 0.25, k, 0.12, 0, 1.72, length / 2)
    block(arm, color, w * 0.22, 0.26, k * 0.83, 0.12, 0, 1.75, length / 2)
  }
  const post = armY - top
  disk(arm, chrome, w * 0.34, post, 0, -post / 2, length)
  disk(arm, black, w * 0.415, 0.6, 0, 1.92, length)
  disk(arm, silver, w * 0.35, 0.65, 0, 2.22, length)
  disk(arm, rubber, w * 0.17, 0.05, 0, 2.57, length, 6)
  // Planetary housing, shaft stack and spline.
  const housing = group(motor)
  housing.scale.setScalar(r)
  disk(housing, black, 0.64, 0.45, 0, 0.035, 0)
  disk(housing, chrome, 0.33, 0.56, 0, 0.48, 0)
  disk(housing, alloy, 0.58, 0.19, 0, 0.75, 0)
  disk(housing, rubber, 1, 0.14, 0, 0.91, 0)
  disk(housing, silver, 0.98, 0.75, 0, 1.31, 0)
  disk(housing, black, 1, 0.11, 0, 1.72, 0)
  disk(housing, color, 0.99, 0.19, 0, 1.88, 0)
  disk(housing, black, 0.96, 1.34, 0, 2.65, 0)
  for (const y of [2.09, 2.24, 2.39, 2.54])
    disk(housing, rubber, 1, 0.075, 0, y, 0)
  disk(housing, alloy, 0.98, 0.08, 0, 3.32, 0)
  disk(housing, rubber, 0.97, 0.19, 0, 3.45, 0)
  disk(housing, black, 0.87, 0.05, 0, 3.56, 0)
  disk(housing, chrome, 0.38, 0.08, 0, 3.61, 0)
  disk(housing, black, 0.28, 0.04, 0, 3.67, 0)
  disk(housing, alloy, 0.19, 0.04, 0, 3.7, 0, 6)
  for (let i = 0; i < 4; i++) {
    const a = (Math.PI * (i + 0.5)) / 2
    disk(
      housing,
      silver,
      0.077,
      0.025,
      0.71 * Math.sin(a),
      3.59,
      0.71 * Math.cos(a),
      12,
    )
  }
  // A small index stripe on the forward face of each stationary motor.
  block(housing, color, 0.42, 0.095, 0.026, 0.012, 0, 2.96, 0.961)
  return rotor
}

function table(root, l, finish) {
  const { cx, cz, width: w, depth: d, c, ring: r, travel } = l
  const { silver, black, table, alloy, ink, mark } = finish
  const p = c.part
  block(root, black, w - 5, 3, d - 5, 1.4, cx, -4.3, cz)
  block(root, silver, w, 4, d, 1.9, cx, -2.7, cz)
  block(root, table, w - 1.5, 1.7, d - 1.5, 0.8, cx, -0.85, cz)
  const grid = [],
    step = Math.max(10, Math.ceil(Math.max(w, d) / 300) * 10)
  for (let x = cx; x <= cx + w / 2 - 5; x += step)
    for (const sx of x === cx ? [x] : [x, 2 * cx - x])
      grid.push(sx, 0.025, cz - d / 2 + 5, sx, 0.025, cz + d / 2 - 5)
  for (let z = cz; z <= cz + d / 2 - 5; z += step)
    for (const sz of z === cz ? [z] : [z, 2 * cz - z])
      grid.push(cx - w / 2 + 5, 0.025, sz, cx + w / 2 - 5, 0.025, sz)
  lines(root, grid, 0x919cb0, 0.17)
  for (const x of [cx - w / 2 + 5, cx + w / 2 - 5])
    for (const z of [cz - d / 2 + 5, cz + d / 2 - 5]) {
      disk(root, alloy, 1.68, 0.17, x, 0.04, z)
      disk(root, black, 0.82, 0.17, x, 0.07, z, 6)
    }
  // The two circles denote stations, not a predicted tolerance.
  ring(root, ink, r, 0.4, p.x, 0.08, p.z)
  if (Math.abs(travel) > 0.001) {
    const x = p.x + travel,
      z = p.z
    ring(root, mark, r, 0.58, x, 0.08, z)
    const stripe = []
    for (let i = 0; i < 4; i++) {
      const a = (Math.PI * i) / 2
      for (const [a1, a2] of [
        [0, r * 0.29],
        [r * 0.82, r + 2],
      ])
        stripe.push(
          x + a1 * Math.sin(a),
          0.1,
          z + a1 * Math.cos(a),
          x + a2 * Math.sin(a),
          0.1,
          z + a2 * Math.cos(a),
        )
    }
    const gap = Math.abs(travel) - 2 * r
    if (gap > 6) {
      const s = Math.sign(travel)
      const n = Math.ceil((gap - 4) / 5),
        stride = (gap - 4) / n
      for (let i = 0; i < n; i++) {
        const u = p.x + (r + 2 + i * stride) * s
        stripe.push(u, 0.1, z, u + 0.55 * stride * s, 0.1, z)
      }
    }
    lines(root, stripe, 0x316cbd, 0.85)
  }
  const shade = mesh(
    root,
    new T.PlaneGeometry(Math.max(w, d) * 4, Math.max(w, d) * 4),
    new T.ShadowMaterial({ opacity: 0.1 }),
    cx,
    -5.84,
    cz,
  )
  shade.castShadow = false
  shade.rotation.x = -Math.PI / 2
}

export function model(l, result) {
  const root = new T.Group(),
    head = group(root)
  const { c, armY, radius: r, jaws } = l
  const mat = (color, metalness = 0.22, roughness = 0.42) =>
    new T.MeshStandardMaterial({ color, roughness, metalness })
  const f = {
    table: mat(0xc3cad5, 0.21, 0.59),
    alloy: mat(0x9da7b6, 0.76, 0.29),
    silver: mat(0xd5dbe4, 0.68, 0.28),
    chrome: mat(0xd1d6de, 0.9, 0.2),
    rubber: mat(0x181d24, 0.12, 0.64),
    black: mat(0x363e48, 0.53, 0.38),
    left: mat(0x1766d7, 0.26, 0.37),
    right: mat(0x069887, 0.27, 0.37),
    ink: mat(0x718199),
    mark: mat(0x3279d2),
  }
  table(root, l, f)
  // A stationary yoke spans the motor pair. Both arm pivots move with the table carriage.
  block(
    head,
    f.black,
    c.spacing + 2 * r,
    0.24 * r,
    2.08 * r,
    0.115 * r,
    0,
    armY + r * 1,
    0,
  )
  block(
    head,
    f.alloy,
    c.spacing + 2 * r,
    0.1 * r,
    2.08 * r,
    0.04 * r,
    0,
    armY + r * 1.16,
    0,
  )
  block(
    head,
    f.black,
    c.spacing + 1.25 * r,
    r * 0.69,
    r * 0.45,
    0.13 * r,
    0,
    armY + r * 1.28,
    -r * 1.04,
  )
  const rotors = sides.map((side) =>
    drive(head, l, jaws[side], { ...f, color: f[side] }),
  )
  const p = c.part
  const geo =
    p.shape === 'box'
      ? new T.BoxGeometry(p.width, p.height, p.depth)
      : new T.CylinderGeometry(
          p.shape === 'hex' ? p.width / Math.sqrt(3) : p.width / 2,
          p.shape === 'hex' ? p.width / Math.sqrt(3) : p.width / 2,
          p.height,
          p.shape === 'hex' ? 6 : 96,
        )
  const stock = mesh(root, geo, mat(0xff8918, 0.18, 0.32))
  stock.rotation.y = p.shape === 'cylinder' ? 0 : rad * (p.yaw || 0)
  const targetR =
    Math.min(p.width, p.shape === 'box' ? p.depth : p.width) * 0.17
  ring(
    stock,
    mat(0xffefd2, 0.14),
    targetR,
    targetR * 0.16,
    0,
    p.height / 2 + 0.025,
    0,
  )
  const contacts = sides.map((side) => {
    const contact = result?.geometry?.[side]
    if (!contact?.point || contact.status !== 'contact') return null
    const [x, z] = contact.point
    const dot = mesh(
      head,
      new T.SphereGeometry(0.72, 14, 10),
      new T.MeshBasicMaterial({ color: 0xfffbcb }),
      x,
      contact.pointY ?? p.height / 2,
      z,
    )
    dot.castShadow = false
    return { dot, angle: contact.angle, side }
  })
  return {
    root,
    pose(s) {
      head.position.set(s.travel, s.lift, 0)
      rotors[0].rotation.y = -s.left * rad
      rotors[1].rotation.y = s.right * rad
      const [x, y, z] = partPosition(l, s)
      stock.position.set(x, y + p.height / 2, z)
      for (const item of contacts)
        if (item)
          item.dot.visible =
            Math.abs(s[item.side] - item.angle) < 0.05 &&
            Math.abs(y - s.lift) < 0.1 &&
            Math.abs(x - p.x - s.travel) < 0.1
    },
  }
}
