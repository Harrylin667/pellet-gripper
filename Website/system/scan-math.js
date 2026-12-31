import { checked, limits } from './config.js'

const valid = (n, [lo, hi]) => Number.isFinite(n) && n >= lo && n <= hi
const round = (n, places = 3) => Number(n.toFixed(places))

// Detection is performed in a bounded, aspect-preserving working canvas.
// Scaling and position refer to the original full frame and the top plane.
export function fromImage(c, input) {
  const {
    frame,
    work,
    part,
    height,
    mass,
    mu,
    mode,
    reference,
    mm,
    points,
    usePosition,
  } = input
  if (!part || part.issue) throw Error(part?.issue || 'empty')
  const k = c.camera,
    gap = k.distance - height
  if (
    !valid(height, limits.part.height) ||
    !valid(mass, limits.part.mass) ||
    !valid(mu, limits.part.mu)
  )
    throw Error('material')
  if (gap <= 0) throw Error('gap')
  if (
    !valid(frame.width, limits.camera.width) ||
    !valid(frame.height, limits.camera.height) ||
    !valid(work.width, [1, 1600]) ||
    !valid(work.height, [1, 1600])
  )
    throw Error('resolution')
  const sx = frame.width / work.width,
    sy = frame.height / work.height
  if (Math.abs(sx / sy - 1) > 0.015) throw Error('resolution')
  const shortest =
    part.shape === 'box' ? Math.min(part.width, part.depth) : part.width
  if (!(shortest >= 19.5)) throw Error('small')
  let pixelsPerMm, calibration
  if (mode === 'camera') {
    pixelsPerMm = frame.width / (2 * gap * Math.tan((k.hfov * Math.PI) / 360))
    calibration = { mode }
  } else if (mode === 'demo' && frame.source === 'demo') {
    pixelsPerMm = 8
    calibration = { mode }
  } else if (mode === 'reference' || mode === 'ruler') {
    if (!(Number.isFinite(mm) && mm > 0)) throw Error('length')
    let span
    if (mode === 'reference') {
      if (
        !reference ||
        reference === part ||
        reference.issue ||
        reference.width < 20
      )
        throw Error('reference')
      span = reference.width * sx
    } else {
      if (points.length !== 2) throw Error('points')
      span = Math.hypot(
        (points[0][0] - points[1][0]) * sx,
        (points[0][1] - points[1][1]) * sy,
      )
    }
    if (!(span >= 12)) throw Error('length')
    pixelsPerMm = span / mm
    calibration = { mode, spanPx: round(span), mm }
  } else throw Error('mode')
  const hfov =
    mode === 'camera'
      ? k.hfov
      : (360 / Math.PI) * Math.atan(frame.width / (2 * pixelsPerMm * gap))
  if (!valid(hfov, limits.camera.hfov)) throw Error('fov')
  const dim = (part.width * sx) / pixelsPerMm
  const depth =
    part.shape === 'box' ? (part.depth * sx) / pixelsPerMm : c.part.depth
  if (!valid(dim, limits.part.width) || !valid(depth, limits.part.depth))
    throw Error('size')
  const x = k.x + (part.cx * sx - frame.width / 2) / pixelsPerMm
  const z = k.z + (part.cy * sy - frame.height / 2) / pixelsPerMm
  if (usePosition && (!valid(x, limits.part.x) || !valid(z, limits.part.z)))
    throw Error('position')
  const camera = {
    ...k,
    enabled: true,
    width: frame.width,
    height: frame.height,
    hfov: round(hfov, 6),
  }
  if (valid(frame.fps, limits.camera.fps)) camera.fps = frame.fps
  const patch = {
    ...c.part,
    shape: part.shape,
    width: round(dim),
    depth: round(depth),
    yaw: part.shape === 'cylinder' ? 0 : round(part.yaw, 2),
    height,
    mass,
    mu,
  }
  if (usePosition) Object.assign(patch, { x: round(x), z: round(z) })
  const config = checked({ ...c, part: patch, camera })
  const measurement = {
    source: frame.source,
    scale: calibration,
    pixelsPerMm: round(pixelsPerMm, 6),
    fit: round(part.fit, 4),
    nativeWidthPx: round(part.width * sx),
    centerPx: [round(part.cx * sx), round(part.cy * sy)],
    positionApplied: usePosition,
    estimatedCenterMm: [round(x), round(z)],
    shape: patch.shape,
    width: patch.width,
    depth: patch.shape === 'box' ? patch.depth : undefined,
    yaw: patch.yaw,
    height,
    cameraDistance: k.distance,
    frame: [frame.width, frame.height],
  }
  return { config, measurement }
}
