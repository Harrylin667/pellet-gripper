// Local top-face silhouette fitting. Pixel coordinates use the upper-left
// image edge as origin, with a pixel centre at (column + 0.5, row + 0.5).
// Positive yaw follows the gripper convention, +X rotating toward -Z.
const rad = Math.PI / 180
const median = (a) => a.sort((x, y) => x - y)[a.length >> 1]

// Estimate a separate affine background for each colour using opposite
// strips. Medians tolerate outliers on a minority of the image perimeter.
// Alpha is composited onto white, as in the image preview.
function foreground({ width: w, height: h, data }, threshold) {
  function pixel(x, y, k) {
    const at = 4 * (w * y + x)
    return 255 + ((data[at + k] - 255) * data[at + 3]) / 255
  }
  const channels = []
  for (let k = 0; k < 3; k++) {
    const dx = [],
      dy = [],
      border = []
    for (let i = 0; i < 96; i++) {
      const x = Math.floor(((i + 0.5) * w) / 96),
        y = Math.floor(((i + 0.5) * h) / 96)
      const u = i % 3
      const a = pixel(u, y, k),
        b = pixel(w - 1 - u, y, k)
      const c = pixel(x, u, k),
        d = pixel(x, h - 1 - u, k)
      dx.push((b - a) / (w - 1 - 2 * u))
      dy.push((d - c) / (h - 1 - 2 * u))
      // A clipped part can cover most of one edge. Include gradients
      // taken along the other edges as well as across the full frame.
      const xx = x >> 1,
        yy = y >> 1,
        hw = w >> 1,
        hh = h >> 1
      for (const row of [u, h - 1 - u])
        dx.push((pixel(xx + hw, row, k) - pixel(xx, row, k)) / hw)
      for (const col of [u, w - 1 - u])
        dy.push((pixel(col, yy + hh, k) - pixel(col, yy, k)) / hh)
      border.push([u, y, a], [w - 1 - u, y, b], [x, u, c], [x, h - 1 - u, d])
    }
    const sx = median(dx),
      sy = median(dy)
    const intercept = median(border.map(([x, y, z]) => z - x * sx - y * sy))
    channels.push({ sx, sy, intercept })
  }
  const raw = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) {
    const row = channels.map((c) => c.intercept + y * c.sy)
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      for (let k = 0; k < 3; k++) {
        const base = Math.max(0, Math.min(255, row[k] + x * channels[k].sx))
        if (Math.abs(pixel(x, y, k) - base) > threshold) {
          raw[i] = 1
          break
        }
      }
    }
  }
  // Binary median eliminates isolated specks but keeps silhouette edges.
  const mask = raw.slice()
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = w * y + x
      const n =
        raw[i - w - 1] +
        raw[i - w] +
        raw[i - w + 1] +
        raw[i - 1] +
        raw[i] +
        raw[i + 1] +
        raw[i + w - 1] +
        raw[i + w] +
        raw[i + w + 1]
      mask[i] = n >= 5 ? 1 : 0
    }
  return mask
}

function objects(mask, w, h) {
  const queue = new Int32Array(w * h)
  const keep = []
  function add(i) {
    if (mask[i]) {
      mask[i] = 0
      queue[last++] = i
    }
  }
  let last = 0
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue
    last = 0
    add(i)
    let x0 = w,
      x1 = 0,
      y0 = h,
      y1 = 0
    for (let j = 0; j < last; j++) {
      const at = queue[j],
        x = at % w,
        y = Math.floor(at / w)
      x0 = Math.min(x0, x)
      x1 = Math.max(x1, x)
      y0 = Math.min(y0, y)
      y1 = Math.max(y1, y)
      if (x) add(at - 1)
      if (x + 1 < w) add(at + 1)
      if (y) add(at - w)
      if (y + 1 < h) add(at + w)
    }
    // Bound storage and fitting time even for very textured input.
    if (
      last < 48 ||
      x1 - x0 < 5 ||
      y1 - y0 < 5 ||
      (keep.length === 20 && last <= keep[19].pixels.length)
    )
      continue
    keep.push({ pixels: queue.slice(0, last), x0, y0, x1, y1 })
    keep.sort((a, b) => b.pixels.length - a.pixels.length)
    if (keep.length > 20) keep.pop()
  }
  return keep
}

// Use the outside endpoints of horizontal and vertical scan lines. A bore
// or an internal marking should not shrink the estimated outside dimension.
function outline({ pixels, x0, y0, x1, y1 }, w) {
  const rows = y1 - y0 + 1,
    cols = x1 - x0 + 1
  const left = new Int32Array(rows).fill(cols),
    right = new Int32Array(rows)
  const top = new Int32Array(cols).fill(rows),
    bottom = new Int32Array(cols)
  for (const i of pixels) {
    const x = (i % w) - x0,
      y = Math.floor(i / w) - y0
    left[y] = Math.min(left[y], x)
    right[y] = Math.max(right[y], x + 1)
    top[x] = Math.min(top[x], y)
    bottom[x] = Math.max(bottom[x], y + 1)
  }
  const points = []
  for (let i = 0; i < rows; i++) {
    const y = i + 0.5 - rows / 2
    points.push([left[i] - cols / 2, y], [right[i] - cols / 2, y])
  }
  for (let i = 0; i < cols; i++) {
    const x = i + 0.5 - cols / 2
    points.push([x, top[i] - rows / 2], [x, bottom[i] - rows / 2])
  }
  return points
}

const normalise = (a, period) =>
  ((((a + period / 2) % period) + period) % period) - period / 2

function bestAngle(period, at) {
  let best
  const tryAngle = (a) => {
    const value = at(a)
    if (!best || value.error < best.error) best = { ...value, yaw: a }
  }
  for (let d = 0; d < period; d += 2) tryAngle(d)
  const winner = best.yaw
  for (let i = -19; i <= 19; i++) tryAngle(winner + i / 10)
  return best
}

function classify(obj, w, h) {
  const { x0, x1, y0, y1 } = obj
  const points = outline(obj, w)
  const n = points.length
  const px = Float64Array.from(points, (p) => p[0])
  const py = Float64Array.from(points, (p) => p[1])
  const us = new Float64Array(n),
    vs = new Float64Array(n)
  // In each frame fit distances to the nearest side. For a regular hexagon
  // the max projection onto its three opposing normals equals the apothem.
  function radial(angle, hex) {
    const c = Math.cos(angle * rad),
      s = Math.sin(angle * rad)
    let d = 0,
      sq = 0
    for (let i = 0; i < n; i++) {
      const x = px[i],
        y = py[i]
      const u = Math.abs(x * c - y * s),
        v = Math.abs(x * s + y * c)
      const f = hex
        ? Math.max(u, u / 2 + (v * Math.sqrt(3)) / 2)
        : Math.sqrt(x * x + y * y)
      d += f
      sq += f * f
    }
    const radius = d / n
    return {
      shape: hex ? 'hex' : 'cylinder',
      width: 2 * radius,
      depth: 2 * radius,
      error: Math.sqrt(Math.max(0, sq / n - radius * radius)),
    }
  }
  function rectangle(angle) {
    const c = Math.cos(angle * rad),
      s = Math.sin(angle * rad)
    let a = 0,
      b = 0
    for (let i = 0; i < n; i++) {
      const u = (us[i] = Math.abs(px[i] * c - py[i] * s))
      const v = (vs[i] = Math.abs(px[i] * s + py[i] * c))
      a = Math.max(a, u)
      b = Math.max(b, v)
    }
    // Refine the bounding rectangle by averaging at each pair of edges.
    let count = 0,
      du = 0,
      dv = 0
    for (let i = 0; i < n; i++) {
      if (a - us[i] < b - vs[i]) {
        du += us[i]
        count++
      } else dv += vs[i]
    }
    if (count) a = du / count
    if (count < n) b = dv / (n - count)
    let sq = 0
    for (let i = 0; i < n; i++) {
      const f = Math.max(us[i] - a, vs[i] - b)
      sq += f * f
    }
    return {
      shape: 'box',
      width: 2 * a,
      depth: 2 * b,
      error: Math.sqrt(sq / n),
    }
  }
  const box = bestAngle(90, rectangle)
  if (box.depth > box.width) {
    const swap = box.width
    box.width = box.depth
    box.depth = swap
    box.yaw += 90
  }
  const circle = { ...radial(0, false), yaw: 0 }
  const hex = bestAngle(60, (a) => radial(a, true))
  const result = [circle, hex, box].sort((a, b) => a.error - b.error)[0]
  const { shape, width, depth, error } = result
  const yaw = normalise(result.yaw, shape === 'hex' ? 60 : 180)
  const cx = (x0 + x1 + 1) / 2,
    cy = (y0 + y1 + 1) / 2
  const fit = Math.max(0, 1 - (2 * error) / depth)
  const clipped = x0 === 0 || y0 === 0 || x1 === w - 1 || y1 === h - 1
  const issue = clipped
    ? 'border'
    : depth < 20
      ? 'small'
      : error > 0.45 + 0.014 * depth || obj.pixels.length < 0.16 * width * depth
        ? 'irregular'
        : null
  return {
    shape,
    cx,
    cy,
    width,
    depth,
    yaw: Number(yaw.toFixed(1)),
    fit,
    issue,
  }
}

// fit measures geometric agreement of the sampled outer edges, not a
// probability. Touching parts or unseen surfaces still need human review.
export function detectParts({ width, height, data }, { threshold = 36 } = {}) {
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1 ||
    width > 1600 ||
    height > 1600
  )
    throw Error('resolution')
  if (
    !(data instanceof Uint8ClampedArray || data instanceof Uint8Array) ||
    data.length !== width * height * 4
  )
    throw Error('pixels')
  if (!Number.isFinite(threshold) || threshold < 0 || threshold > 255)
    throw Error('threshold')
  if (width < 8 || height < 8) return []
  return objects(foreground({ width, height, data }, threshold), width, height)
    .map((obj) => classify(obj, width, height))
    .sort((a, b) => Number(!!a.issue) - Number(!!b.issue))
}
