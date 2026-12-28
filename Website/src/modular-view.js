import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// The lab plays back in mm and in Three's Y-up system. Angles, workpiece
// position and orientation come from the archive, even when contact is lost.
export function modularBench(run) {
  const group = new T.Group()
  const mesh = (geo, mat, x = 0, y = 0, z = 0) => {
    const m = new T.Mesh(geo, mat)
    m.position.set(x, y, z)
    group.add(m)
    m.receiveShadow = true
    return m
  }
  const standard = (color, metalness = 0.12, roughness = 0.45) =>
    new T.MeshStandardMaterial({ color, metalness, roughness })
  const tint = standard(0xa6b1c1, 0.36)
  const top = standard(0xa9b5c6, 0.12)
  const ink = standard(0x485465)
  const blue = standard(0x1265cd)
  const white = standard(0xffffff)
  const rubber = standard(0x262e3c)
  const block = (w, h, d, r, m, x, y, z) =>
    mesh(new RoundedBoxGeometry(w, h, d, 3, r), m, x, y, z)
  // The physical floor is a plane. These markings are coplanar visual guides.
  block(206, 5, 104, 2, tint, 48, -3, 36)
  block(204, 1.8, 102, 0.86, top, 48, -0.9, 36)
  block(199, 2.3, 96, 0.8, rubber, 48, -6.4, 36)
  for (const [x, m] of [
    [0, ink],
    [96, blue],
  ]) {
    const ring = mesh(new T.RingGeometry(17.35, 18, 96), m, x, 0.04, 52)
    ring.rotation.x = -Math.PI / 2
    for (let a = 0; a < 4; a++) {
      const u = (a * Math.PI) / 2
      const tick = block(
        3,
        0.05,
        0.42,
        0.01,
        m,
        x + 20 * Math.cos(u),
        0.03,
        52 + 20 * Math.sin(u),
      )
      tick.rotation.y = -u
    }
  }
  for (let i = 0; i < 3; i++)
    for (const sign of [1, -1]) {
      block(
        4,
        0.05,
        0.68,
        0.02,
        ink,
        41 + 7 * i,
        0.03,
        52 + sign * 1.32,
      ).rotation.y = sign * 0.73
    }
  for (const x of [-45, 141])
    for (const z of [-6, 78]) {
      mesh(new T.CylinderGeometry(1.8, 1.8, 0.16, 32), ink, x, 0.01, z)
      mesh(new T.CylinderGeometry(0.95, 0.95, 0.18, 6), tint, x, 0.02, z)
    }
  // Use facets for the hex stock with X across flats. CylinderGeometry starts on +Z.
  let shape =
    run.object === 'box'
      ? new RoundedBoxGeometry(run.width, run.height, run.depth, 4, 0.42)
      : new T.CylinderGeometry(
          run.depth / 2,
          run.depth / 2,
          run.height,
          run.object === 'hex' ? 6 : 72,
        )
  const piece = mesh(shape, standard(0xf77616, 0.28, 0.31))
  piece.castShadow = true
  // Orientation marks on top move with the piece (no collision geometry).
  const witness = new T.Mesh(new T.RingGeometry(2.5, 2.92, 32), white)
  witness.position.set(0, run.height / 2 + 0.025, 0)
  witness.rotation.x = -Math.PI / 2
  piece.add(witness)
  const stripe = new T.Mesh(new T.BoxGeometry(0.6, 0.04, 2), white)
  stripe.position.set(0, run.height / 2 + 0.025, -4.65)
  piece.add(stripe)
  return {
    group,
    pose(index, mech) {
      const [x, y, a, ox, oy, oz, ...q] = run.frames[index]
      mech.root.position.set(x, y, 0)
      mech.pose(a)
      piece.position.set(ox, oy, oz)
      piece.quaternion.fromArray(q).normalize()
    },
    dispose() {
      const materials = new Set()
      group.traverse((m) => {
        if (m.geometry) {
          m.geometry.dispose()
          materials.add(m.material)
        }
      })
      materials.forEach((m) => m.dispose())
    },
  }
}
