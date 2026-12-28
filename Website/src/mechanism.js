import { fingerProfile } from './finger-profile.js'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { rad } from '../../Engineering/model.mjs'

// One unit = 1 mm. The exploded offsets are diagram translations only.
export function mechanism(p) {
  const root = new T.Group(),
    groups = [],
    rotors = [],
    surfaces = [],
    parts = Array.from({ length: 6 }, () => [])
  const mat = (color, metalness = 0.14, roughness = 0.39) =>
    new T.MeshStandardMaterial({ color, roughness, metalness })
  const ink = mat(0x1c2330),
    black = mat(0x11151c),
    poly = mat(0x495365, 0.1, 0.51),
    silver = mat(0xd5dbe1, 0.8, 0.27),
    steel = mat(0x778495, 0.82, 0.29),
    shell = mat(0xd5d8db, 0.46, 0.36),
    amber = mat(0xffa010, 0.43, 0.28),
    orange = mat(0xf35d14, 0.15, 0.37)
  function group(parent, id, lift = 0, dx = 0) {
    let g = new T.Group()
    g.userData = { id, lift, dx }
    groups.push(g)
    parts[id].push(g)
    parent.add(g)
    return g
  }
  function mesh(g, geo, m, x, y, z) {
    let o = new T.Mesh(geo, m)
    o.position.set(x, y, z)
    o.userData.part = g.userData.id
    g.add(o)
    o.castShadow = o.receiveShadow = true
    surfaces.push(o)
    return o
  }
  function box(g, m, w, h, d, x, y, z, r = 0.18) {
    return mesh(
      g,
      r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d),
      m,
      x,
      y,
      z,
    )
  }
  function cyl(g, m, r, h, x, y, z, n = 36) {
    return mesh(g, new T.CylinderGeometry(r, r, h, n), m, x, y, z)
  }
  function slab(g, m, shape, h, x, y, z, b = 0.1) {
    const geo = new T.ExtrudeGeometry(shape, {
      depth: h - 2 * b,
      bevelThickness: b,
      bevelSize: b,
      bevelSegments: 2,
      curveSegments: 16,
    })
    geo.rotateX(Math.PI / 2)
    return mesh(g, geo, m, x, y + h / 2 - b, z)
  }
  function hole(s, x, z, r) {
    const path = new T.Path()
    path.absarc(x, z, r, 0, 2 * Math.PI, true)
    s.holes.push(path)
  }
  function bolt(g, x, y, z, r = 1) {
    cyl(g, steel, r * 1.85, 0.32, x, y + 0.16, z)
    cyl(g, silver, r * 1.52, 1.5, x, y + 1.04, z, 6)
    cyl(g, steel, r * 0.89, 0.27, x, y + 1.91, z)
    cyl(g, black, r * 0.52, 0.06, x, y + 2.06, z, 6)
  }
  const body = group(root, 0, 16)
  const plate = new T.Shape(
    [
      [-27, -16],
      [27, -16],
      [27, 12],
      [16, 22],
      [-16, 22],
      [-27, 12],
    ].map((a) => new T.Vector2(...a)),
  )
  for (let s of [-1, 1]) hole(plate, s * 5, 17, 1.35)
  slab(body, shell, plate, 3, 0, 31, 0, 0.28)
  box(body, shell, 54, 12, 2.8, 0, 38.3, -14.9, 0.46)
  for (let s of [-1, 1]) {
    cyl(body, steel, 2.6, 1, s * 10, 29, 0)
    let b = cyl(body, steel, 2.3, 1, s * 20, 39, -13.15, 6)
    b.rotation.x = Math.PI / 2
    cyl(body, black, 1, 0.1, s * 20, 39, -12.6, 6).rotation.x = Math.PI / 2
  }
  const servo = group(root, 1, 34)
  box(servo, ink, 23, 20, 12, -5, 42.5, 0, 0.85)
  box(servo, black, 23.2, 2.4, 12.25, -5, 48, 0, 0.4)
  box(servo, black, 23.2, 1, 12.25, -5, 37, 0, 0.23)
  box(servo, ink, 32, 2.2, 12, -5, 33.6, 0, 0.4)
  for (let s of [-1, 1]) {
    bolt(servo, -5 + 13.6 * s, 34.7, 0, 1.2)
    for (let z of [-4, 4])
      cyl(servo, steel, 0.72, 0.17, -5 + s * 9.45, 52.55, z, 12)
  }
  box(servo, black, 18.3, 7.2, 0.32, -5, 42.35, 6.06)
  box(servo, orange, 18, 1, 0.36, -5, 44.94, 6.1)
  box(servo, orange, 18, 0.47, 0.36, -5, 39.66, 6.1)
  const cv = document.createElement('canvas')
  cv.width = 512
  cv.height = 132
  const ctx = cv.getContext('2d')
  ctx.fillStyle = '#14171c'
  ctx.fillRect(0, 0, 512, 132)
  ctx.fillStyle = '#eee'
  ctx.font = 'bold 79px Arial'
  ctx.textAlign = 'center'
  ctx.fillText('M I C R O', 256, 92)
  const tex = new T.CanvasTexture(cv)
  tex.colorSpace = T.SRGBColorSpace
  mesh(
    servo,
    new T.PlaneGeometry(15, 4),
    new T.MeshStandardMaterial({ map: tex }),
    -5,
    42.25,
    6.33,
  )
  ;[0x472615, 0xd03919, 0xff9205].forEach((c, i) => {
    let curve = new T.CatmullRomCurve3(
      [
        [-16, 43, 1],
        [-22, 43, 1],
        [-30, 45, -1],
        [-36, 45, -10],
        [-34, 39, -22],
        [-25, 35, -30],
        [-16, 36, -30],
      ].map(([x, y, z]) => new T.Vector3(x, y + i * 1.28, z)),
    )
    mesh(
      servo,
      new T.TubeGeometry(curve, 50, 0.61, 10, false),
      mat(c, 0.1, 0.5),
      0,
      0,
      0,
    )
  })
  box(servo, ink, 8, 5, 3, -12, 37.3, -30, 0.36)
  for (let i = 0; i < 3; i++)
    box(servo, steel, 0.12, 0.78, 1.46, -7.98, 36 + i * 1.33, -30, 0)
  for (const s of [-1, 1]) {
    const pivot = new T.Group()
    root.add(pivot)
    rotors.push(pivot)
    pivot.position.x = s * 10
    const gear = group(pivot, 2, 3)
    let shape = new T.Shape()
    for (let i = 0; i < 30; i++)
      for (let [t, r] of [
        [-0.5, 9.04],
        [-0.29, 9.04],
        [-0.135, 10.69],
        [0.135, 10.69],
        [0.29, 9.04],
      ]) {
        const a = ((i + t + (s > 0 ? 0.5 : 0)) * Math.PI) / 15
        shape[i === 0 && t === -0.5 ? 'moveTo' : 'lineTo'](
          r * Math.cos(a),
          r * Math.sin(a),
        )
      }
    shape.closePath()
    hole(shape, 0, 0, 1.24)
    slab(gear, ink, shape, 4, 0, 26.5, 0, 0.05)
    cyl(gear, steel, 2.6, 0.52, 0, 24.25, 0)
    // A single rigid arm with bolt centers on a line and spare adjustment holes.
    const arm = group(pivot, 3, -7),
      mount = group(pivot, 4, -7),
      jaw = group(pivot, 5, -27, s * 8)
    const x = s * (p.gap / 2 + p.width - 0.8 - 10),
      w = p.width,
      start = s * (p.gap / 2 - 10),
      cx = start + (s * w) / 2,
      l = p.length,
      z = 12 + l / 2
    const armShape = new T.Shape()
    armShape.moveTo(-3.25, 0)
    armShape.absarc(0, 0, 3.25, Math.PI, 2 * Math.PI, false)
    armShape.lineTo(x + 3.25, 27)
    armShape.lineTo(x + 3.25, 39)
    armShape.absarc(x, 39, 3.25, 0, Math.PI, false)
    armShape.lineTo(x - 3.25, 27)
    armShape.closePath()
    for (let k of [12, 17, 22]) hole(armShape, (x * k) / 27, k, 1.16)
    for (let k of [30, 36]) hole(armShape, x, k, 1.15)
    slab(arm, black, armShape, 2.6, 0, 22.7, 0, 0.12)
    cyl(arm, steel, 1.2, 1, 0, 24.45, 0)
    cyl(arm, silver, 2, 1.3, 0, 20.83, 0, 6)
    cyl(arm, black, 0.75, 0.08, 0, 20.15, 0, 6)
    for (let k of [30, 36]) {
      cyl(mount, amber, 2.42, 1.2, x, 20.8, k)
      cyl(mount, steel, 0.97, 6.8, x, 20.6, k)
      bolt(mount, x, 24, k, 1.26)
    }
    if (p.modularRun) {
      // Coordinates match the CAD reference pair at zero angle. The jaw
      // group inherits each ±10 mm pivot. Profiles are not scaled scoops.
      const blue = mat(
        p.modularRun.module === 'mini' ? 0x087366 : 0x1257b5,
        0.36,
        0.32,
      )
      const profile = new T.Shape()
      const {
        inner: valley,
        lip: edge,
        flank,
        stem,
      } = fingerProfile(p.modularRun.module)
      const outline = [
        [edge, 40],
        [20.4, 40],
        [20.4, 64],
        [edge, 64],
      ]
      if (flank) outline.push([valley, 52])
      for (const [j, [px, pz]] of outline.entries())
        profile[j ? 'lineTo' : 'moveTo'](s * (px - 10), pz)
      profile.closePath()
      slab(jaw, blue, profile, 16.2, 0, 9.1, 0, 0)
      box(jaw, blue, stem, 19.2, 16, x, 10.6, 34, 0.14)
      for (const z of [30, 36]) cyl(jaw, steel, 1.94, 1.78, x, 2.09, z)
      continue
    }
    // A subtle printed grain and a contact falloff where the walls meet the floor.
    const pad = document.createElement('canvas')
    pad.width = 128
    pad.height = 448
    const c = pad.getContext('2d')
    c.fillStyle = '#566072'
    c.fillRect(0, 0, 128, 448)
    for (let u = 2; u < 128; u += 3) {
      c.fillStyle = '#14172021'
      c.fillRect(u, 0, 1, 448)
    }
    for (const [x1, y1, x2, y2] of [
      [s === 1 ? 116 : 12, 0, 64, 0],
      [0, 12, 0, 48],
      [0, 436, 0, 400],
    ]) {
      let grad = c.createLinearGradient(x1, y1, x2, y2)
      grad.addColorStop(0, '#12192991')
      grad.addColorStop(1, '#12192900')
      c.fillStyle = grad
      c.fillRect(0, 0, 128, 448)
    }
    const printed = mat(0xffffff, 0.09, 0.62)
    printed.map = new T.CanvasTexture(pad)
    printed.map.colorSpace = T.SRGBColorSpace
    box(jaw, printed, w, 1.2, l, cx, 0.6, z, 0.22)
    box(jaw, poly, 1.6, 16, l, x, 9.2, z, 0.18)
    if (p.guard > 0)
      for (let zz of [12.8, 11.2 + l])
        box(
          jaw,
          poly,
          w - 1.6 - (p.setback ?? 3),
          p.guard,
          1.6,
          cx + (s * ((p.setback ?? 3) - 1.6)) / 2,
          1.2 + p.guard / 2,
          zz,
          0.17,
        )
    box(jaw, poly, 5, 3, 14, x, 18.7, 33, 0.29)
    // Printed lay lines on the outer face
    for (let i = 1; i < 24; i++)
      box(jaw, poly, 0.1, 0.12, l - 0.45, x + s * 0.795, 1.2 + i * 0.65, z, 0)
  }
  return {
    root,
    parts,
    surfaces,
    pose(angle, e = 0) {
      rotors.forEach((g, i) => (g.rotation.y = (i ? 1 : -1) * angle * rad))
      for (let g of groups)
        g.position.set(g.userData.dx * e, g.userData.lift * e, 0)
    },
    highlight(id) {
      const materials = new Set()
      for (let o of surfaces) {
        if (!materials.has(o.material)) {
          o.material.emissive.setHex(0)
          materials.add(o.material)
        }
      }
      // Per-object highlight avoids colouring unrelated components sharing the same finish.
      for (let o of surfaces) {
        if (o.userData.base) {
          o.material = o.userData.base
          delete o.userData.base
        }
        if (o.userData.part === id) {
          o.userData.base = o.material
          o.material = o.userData.glow ??= o.material.clone()
          o.material.emissive.setHex(0x633009)
        }
      }
    },
    dispose() {
      for (let o of surfaces) {
        o.geometry.dispose()
        o.material.map?.dispose()
        o.material.dispose()
        o.userData.base?.dispose()
        o.userData.glow?.dispose()
      }
      tex.dispose()
    },
  }
}
