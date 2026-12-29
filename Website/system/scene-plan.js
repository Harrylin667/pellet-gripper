import { rad, sides, partPosition } from './scene-layout.js'

function rect(ctx, color, x, y, w, h, r = 0) {
  ctx.beginPath()
  if (r && ctx.roundRect) ctx.roundRect(x, y, w, h, r)
  else ctx.rect(x, y, w, h)
  ctx.fillStyle = color
  ctx.fill()
}
function line(ctx, color, width, x, y, u, v) {
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(u, v)
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.stroke()
}
function disk(ctx, color, x, y, r) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fillStyle = color
  ctx.fill()
}
function circle(ctx, color, width, x, y, r) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.stroke()
}
function polygon(ctx, color, pts) {
  ctx.beginPath()
  for (const [x, y] of pts) ctx.lineTo(x, y)
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
}

function deck(ctx, l, unit) {
  const { cx, cz, width: w, depth: d, c, ring: r, travel } = l
  const p = c.part,
    x = cx - w / 2,
    z = cz - d / 2
  rect(ctx, '#e4e9f0', x, z, w, d, 2.5)
  const spacing = Math.max(10, Math.ceil(Math.max(w, d) / 300) * 10)
  for (let u = x + spacing; u < x + w; u += spacing)
    line(ctx, '#d6dee9', unit * 0.6, u, z, u, z + d)
  for (let v = z + spacing; v < z + d; v += spacing)
    line(ctx, '#d6dee9', unit * 0.6, x, v, x + w, v)
  for (const u of [x + 5, x + w - 5])
    for (const v of [z + 5, z + d - 5]) {
      disk(ctx, '#a2afbe', u, v, 1.65)
      disk(ctx, '#4d5968', u, v, 0.8)
    }
  circle(ctx, '#8a97a8', unit, p.x, p.z, r)
  if (travel) {
    const tx = p.x + travel
    circle(ctx, '#3973c9', 1.2 * unit, tx, p.z, r)
    line(ctx, '#3973c9', unit, tx - r / 3, p.z, tx + r / 3, p.z)
    line(ctx, '#3973c9', unit, tx, p.z - r / 3, tx, p.z + r / 3)
    if (Math.abs(travel) > r * 2 + 5) {
      const s = Math.sign(travel)
      ctx.setLineDash([3 * unit, 3 * unit])
      line(ctx, '#3973c9', unit, p.x + s * (r + 1), p.z, tx - s * (r + 1), p.z)
      ctx.setLineDash([])
    }
  }
}

// All projected triangles use one winding to produce a union, even when
// a mesh's front and back faces coincide in plan.
function projected(j) {
  const path = new Path2D(),
    t = j.t
  for (let i = 0; i < t.length; i += 9) {
    const ax = t[i] - j.pivot,
      az = t[i + 2]
    const bx = t[i + 3] - j.pivot,
      bz = t[i + 5]
    const cx = t[i + 6] - j.pivot,
      cz = t[i + 8]
    const a = (bx - ax) * (cz - az) - (bz - az) * (cx - ax)
    if (!a) continue
    path.moveTo(ax, az)
    if (a > 0) {
      path.lineTo(bx, bz)
      path.lineTo(cx, cz)
    } else {
      path.lineTo(cx, cz)
      path.lineTo(bx, bz)
    }
    path.closePath()
  }
  return path
}

export function drawPlan(ctx, l, s, w, h) {
  const { c, cx, cz, width, depth, radius: r } = l
  const [px, py] = partPosition(l, s),
    p = c.part
  const ratioY = Math.min(
    0.32,
    Math.max(0.17, (p.height + l.lift) / (depth + p.height + l.lift)),
  )
  const topH = l.lift ? h * (1 - ratioY) : h
  const scale = Math.min((w - 28) / width, (topH - 22) / depth)
  if (scale <= 0) return
  ctx.save()
  ctx.translate(w / 2, topH / 2)
  ctx.scale(scale, scale)
  ctx.translate(-cx, -cz)
  deck(ctx, l, 1 / scale)
  ctx.save()
  ctx.translate(px - p.x, 0)
  polygon(ctx, '#ff8f1f', l.footprint)
  circle(
    ctx,
    '#fff2dd',
    1.4 / scale,
    p.x,
    p.z,
    Math.max(
      0,
      Math.min(p.width, p.shape === 'box' ? p.depth : p.width) * 0.17,
    ),
  )
  ctx.restore()
  ctx.translate(s.travel, 0)
  rect(ctx, '#606b7b', -c.spacing / 2 - r, -r, c.spacing + 2 * r, r * 2, 2)
  for (const side of sides) {
    const j = l.jaws[side]
    ctx.save()
    ctx.translate(j.pivot, 0)
    ctx.rotate(-j.sign * s[side] * rad)
    const color = j.sign > 0 ? '#0b8b7a' : '#1e6fc7'
    ctx.fillStyle = color
    ctx.fill((j.path ??= projected(j)))
    const [x, z] = j.mount
    ctx.lineCap = 'round'
    line(ctx, '#3e4958', 0.86 * r, 0, 0, x - j.pivot, z)
    line(ctx, '#adb8c7', 0.63 * r, 0, 0, x - j.pivot, z)
    disk(ctx, '#596674', x - j.pivot, z, 0.18 * r)
    disk(ctx, '#242b35', 0, 0, r)
    circle(ctx, color, 0.16 * r, 0, 0, r * 0.8)
    disk(ctx, '#acb4be', 0, 0, r * 0.4)
    disk(ctx, '#455367', 0, 0, r * 0.21)
    ctx.restore()
  }
  ctx.restore()
  if (l.lift) {
    // Front elevation of the moving stock with the same X scale as the plan.
    const v = Math.min(scale, (h - topH - 21) / (p.height + l.lift))
    const y = h - 14,
      loY = y - l.lift * v,
      thick = p.height * v
    const xs = l.footprint.map(([x]) => x - p.x)
    const left = Math.min(...xs),
      right = Math.max(...xs)
    const u = (x) => w / 2 + (x - cx) * scale
    line(ctx, '#94a3b7', 1, u(cx - width / 2), y, u(cx + width / 2), y)
    ctx.setLineDash([4, 3])
    line(ctx, '#9eb2cb', 1, u(p.x), loY, u(p.x + l.travel), loY)
    line(ctx, '#9eb2cb', 1, u(p.x), y, u(p.x), loY)
    line(ctx, '#9eb2cb', 1, u(p.x + l.travel), y, u(p.x + l.travel), loY)
    ctx.setLineDash([])
    rect(
      ctx,
      '#f29026',
      u(px + left),
      y - py * v - thick,
      (right - left) * scale,
      thick,
      1,
    )
  }
}

// Ideal vertical camera before the fingers enter. The top and bottom faces
// are projected independently using their actual distances from the pinhole.
export function drawSensor(ctx, l, w, h) {
  const { camera: cam, part: p } = l.c
  const aspect = cam.width / cam.height
  const wi = Math.min(w * 0.92, h * 0.88 * aspect),
    hi = wi / aspect
  if (!(wi > 0 && hi > 0)) return
  const focal = wi / (2 * Math.tan(cam.hfov * rad * 0.5)),
    bottomScale = focal / cam.distance
  ctx.save()
  ctx.translate(w / 2, h / 2)
  rect(ctx, '#303843', -wi / 2 - 3, -hi / 2 - 3, wi + 6, hi + 6, 7)
  ctx.beginPath()
  if (ctx.roundRect) ctx.roundRect(-wi / 2, -hi / 2, wi, hi, 4)
  else ctx.rect(-wi / 2, -hi / 2, wi, hi)
  ctx.clip()
  rect(ctx, '#f1f3f6', -wi / 2, -hi / 2, wi, hi)
  ctx.save()
  ctx.scale(bottomScale, bottomScale)
  ctx.translate(-cam.x, -cam.z)
  deck(ctx, l, 1 / bottomScale)
  ctx.restore()
  const projection = (k) =>
    l.footprint.map(([x, z]) => [(x - cam.x) * k, (z - cam.z) * k])
  if (cam.distance > p.height) {
    const bottom = projection(bottomScale),
      top = projection(focal / (cam.distance - p.height))
    for (let i = 0; i < top.length; i++) {
      const next = (i + 1) % top.length
      polygon(ctx, '#b55d0e', [bottom[i], bottom[next], top[next], top[i]])
    }
    polygon(ctx, '#ff931f', top)
    const pts = [...bottom, ...top]
    const left = Math.min(...pts.map((pt) => pt[0])),
      right = Math.max(...pts.map((pt) => pt[0]))
    const upper = Math.min(...pts.map((pt) => pt[1])),
      lower = Math.max(...pts.map((pt) => pt[1]))
    const color =
      left < -wi / 2 || right > wi / 2 || upper < -hi / 2 || lower > hi / 2
        ? '#b05915'
        : '#087c6e'
    for (const [x, sx] of [
      [left - 4, 1],
      [right + 4, -1],
    ])
      for (const [y, sy] of [
        [upper - 4, 1],
        [lower + 4, -1],
      ]) {
        line(ctx, color, 1.8, x, y, x + sx * 8, y)
        line(ctx, color, 1.8, x, y, x, y + sy * 8)
      }
    // When the target leaves the sensor completely, show which way to
    // re-aim the camera instead of leaving an ambiguous empty frame.
    if (right < -wi / 2 || left > wi / 2 || lower < -hi / 2 || upper > hi / 2) {
      const x = p.x - cam.x,
        z = p.z - cam.z
      const inset = Math.min(10, wi / 8, hi / 8)
      const t =
        1 /
        Math.max(Math.abs(x) / (wi / 2 - inset), Math.abs(z) / (hi / 2 - inset))
      ctx.save()
      ctx.translate(x * t, z * t)
      ctx.rotate(Math.atan2(z, x))
      polygon(ctx, '#c7690b', [
        [0, 0],
        [-inset, -0.7 * inset],
        [-inset, 0.7 * inset],
      ])
      ctx.restore()
    }
  } else {
    // The sensor plane intersects or lies below the top surface.
    circle(ctx, '#b05915', 2, 0, 0, 21)
    line(ctx, '#b05915', 2, -15, 15, 15, -15)
  }
  for (const a of [-1, 1]) {
    line(ctx, '#2b3b51ab', 1.2, 0, a * 4, 0, a * 15)
    line(ctx, '#2b3b51ab', 1.2, a * 4, 0, a * 15, 0)
  }
  disk(ctx, '#274054', 0, 0, 1.25)
  ctx.restore()
}
