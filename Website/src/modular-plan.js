import { fingerProfile } from './finger-profile.js'
// Orthographic fallback for modular runs. All geometry is in mm. The object
// follows its own recorded pose, even if it leaves the gripper or tips over.
const rad = Math.PI / 180
function objectFaces(run, frame) {
  const [, , , ox, oy, oz, a, b, c, d] = frame
  const norm = Math.hypot(a, b, c, d) || 1
  const [i, j, k, s] = [a, b, c, d].map((n) => n / norm)
  function transform([x, z], y) {
    // v' = v + 2(q.w * (q.xyz × v) + q.xyz × (q.xyz × v))
    const u = 2 * (j * z - k * y),
      v = 2 * (k * x - i * z),
      w = 2 * (i * y - j * x)
    return [
      ox + x + s * u + j * w - k * v,
      oy + y + s * v + k * u - i * w,
      oz + z + s * w + i * v - j * u,
    ]
  }
  const r = run.width / 2,
    depth = run.depth / 2
  const hex = run.object === 'hex'
  const n = hex ? 6 : 36,
    radius = hex ? r / Math.cos(30 * rad) : r
  const points =
    run.object === 'box'
      ? [
          [-r, -depth],
          [r, -depth],
          [r, depth],
          [-r, depth],
        ]
      : Array.from({ length: n }, (_, index) => {
          const angle = (index * 2 * Math.PI) / n + (hex ? 30 * rad : 0)
          return [radius * Math.cos(angle), radius * Math.sin(angle)]
        })
  const bottom = points.map((p) => transform(p, -run.height / 2))
  const top = points.map((p) => transform(p, run.height / 2))
  return [
    bottom,
    [...top].reverse(),
    ...points.map((p, index) => {
      const next = (index + 1) % points.length
      return [bottom[index], top[index], top[next], bottom[next]]
    }),
  ]
}

export function drawModularPlan(ctx, w, h, zoom, run, frameIndex, t) {
  const frame = run?.frames?.[frameIndex]
  if (!frame || w < 28 || h < 80) return
  const [gx, gy, degrees, ox, oy, oz] = frame
  const faces = objectFaces(run, frame)
  const theta = degrees * rad
  const { inner, lip, stem } = fingerProfile(run.module)
  const stemLeft = 17.9 - stem / 2,
    stemRight = 17.9 + stem / 2
  const mini = run.module === 'mini'
  const head = [
    [lip, 40],
    [20.4, 40],
    [20.4, 64],
    [lip, 64],
    [inner, 52],
  ]
  const blue = mini ? '#128778' : '#2578db',
    edge = mini ? '#075c53' : '#1859aa',
    steel = '#445568'
  const row = (h - 12) / 2
  const scale = Math.min((w - 24) / 194, (row - 24) / 98) * zoom
  const focus = Math.max(0, Math.min(1, (zoom - 1) * 1.45))
  const centerX = 48 + focus * (gx - 48)

  function path(points, stroke, width, fill) {
    ctx.beginPath()
    ctx.moveTo(...points[0])
    for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i])
    if (fill) {
      ctx.closePath()
      ctx.fillStyle = fill
      ctx.fill()
    }
    ctx.lineWidth = width
    ctx.strokeStyle = stroke
    ctx.stroke()
  }
  function disk(x, y, r, fill, stroke) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fillStyle = fill
    ctx.fill()
    if (stroke) {
      ctx.strokeStyle = stroke
      ctx.lineWidth = 0.75
      ctx.stroke()
    }
  }
  function part(x, y, width, height, fill, r = 0) {
    ctx.beginPath()
    if (r && ctx.roundRect) ctx.roundRect(x, y, width, height, r)
    else ctx.rect(x, y, width, height)
    ctx.fillStyle = fill
    ctx.fill()
  }

  function workpiece(plan) {
    for (const face of faces) {
      // The two cameras point down -Y and -Z. Outward normals let a tilted
      // cylinder and a hexagonal prism retain their distinct silhouettes.
      const [p, q, r] = face
      const [a, b, c] = q.map((v, i) => v - p[i])
      const [d, e, f] = r.map((v, i) => v - p[i])
      const nx = b * f - c * e,
        ny = c * d - a * f,
        nz = a * e - b * d
      if ((plan ? ny : nz) <= 1e-8) continue
      const light = 52 + (-9 * nx + 8 * ny + 4 * nz) / Math.hypot(nx, ny, nz)
      const color = 'hsl(23 96% ' + light + '%)'
      const pts = face.map(([x, y, z]) => [x, plan ? z : -y])
      path(pts, color, 0.82 / scale, color)
    }
    disk(ox, plan ? oz : -oy, 1.15, '#fff5dc')
  }

  function overhead() {
    ctx.setLineDash([3, 3])
    path(
      [
        [0, 52],
        [96, 52],
      ],
      '#bfccdb',
      0.6,
    )
    disk(0, 52, 18, '#f5f7fa', '#bdc9d6')
    disk(96, 52, 18, '#e6f3ff', '#3982cd')
    ctx.setLineDash([])
    path(
      [
        [92, 52],
        [100, 52],
      ],
      '#5596d8',
      0.7,
    )
    path(
      [
        [96, 48],
        [96, 56],
      ],
      '#5596d8',
      0.7,
    )
    ctx.translate(gx, 0)
    part(-27, -16, 54, 36, '#d6dfe9', 4)
    part(-27, -14, 54, 3, '#afbecf', 1)
    for (const side of [-1, 1]) {
      ctx.save()
      ctx.translate(side * 10, 0)
      ctx.rotate(-side * theta)
      ctx.scale(side, 1)
      ctx.translate(-10, 0)
      path(
        [
          [10, 0],
          [17.9, 27],
          [17.9, 39],
        ],
        steel,
        6,
      )
      disk(10, 0, 5.5, steel)
      disk(10, 0, 2.2, '#d9e4ee')
      part(stemLeft, 26, stem, 16, blue)
      path(head, edge, 0.55, blue)
      path(
        [
          [lip, 40],
          [inner, 52],
          [lip, 64],
        ],
        mini ? '#83dec9' : '#72c1ff',
        0.95,
      )
      for (const z of [30, 36]) disk(17.9, z, 1.25, '#e5f1ff')
      ctx.restore()
    }
  }

  function front() {
    part(-48, 0, 192, 4, '#e5eaf1', 1)
    path(
      [
        [-48, 0],
        [144, 0],
      ],
      '#b3c1cf',
      0.68,
    )
    ctx.setLineDash([3, 2])
    path(
      [
        [78, 0],
        [114, 0],
      ],
      '#3982cd',
      1.35,
    )
    ctx.setLineDash([])
    ctx.translate(gx, -gy)
    part(-16, -52, 23, 20, steel, 2)
    part(-27, -32, 54, 4, '#afbecf', 0.8)
    const xAt = ([x, z]) =>
      10 + (x - 10) * Math.cos(theta) + z * Math.sin(theta)
    const xs = head.map(xAt)
    const left = Math.min(...xs),
      right = Math.max(...xs)
    for (const side of [-1, 1]) {
      ctx.save()
      ctx.scale(side, 1)
      path(
        [
          [10, -28],
          [xAt([17.9, 33]), -20],
        ],
        steel,
        5,
      )
      const start = xAt([stemLeft, 26])
      part(start, -20.2, xAt([stemRight, 42]) - start, 19.2, edge)
      part(left, -17.2, right - left, 16.2, blue, 0.5)
      part(left, -17.2, 0.85, 16.2, mini ? '#83dec9' : '#72c1ff')
      ctx.restore()
    }
  }

  ctx.save()
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.setLineDash([])
  part(0, 0, w, h, '#f2f4f7')
  for (const plan of [true, false]) {
    ctx.save()
    ctx.translate(0, plan ? 4 : row + 8)
    part(4, 0, w - 8, row, '#fcfdfe', 13)
    ctx.font = '600 11px system-ui, sans-serif'
    ctx.fillStyle = '#425467'
    ctx.textAlign = 'left'
    ctx.fillText(
      plan ? t('Top view', '俯视图') : t('Front view', '正视图'),
      16,
      17,
    )
    ctx.textAlign = 'right'
    ctx.fillStyle = '#63758a'
    const detail = plan
      ? t('Target Ø36 mm', '目标区 Ø36 mm')
      : t('Center Y ', '中心高度 ') + oy.toFixed(1) + ' mm'
    ctx.fillText(detail, w - 16, 17)
    ctx.beginPath()
    ctx.rect(6, 21, w - 12, row - 24)
    ctx.clip()
    const centerY = plan ? 28 + 24 * focus : -44 + (36 - gy) * focus
    ctx.translate(w / 2, (row + 18) / 2)
    ctx.scale(scale, scale)
    ctx.translate(-centerX, -centerY)
    ctx.save()
    if (plan) overhead()
    else front()
    ctx.restore()
    // Keep the workpiece visible through the projected lips in the front view.
    workpiece(plan)
    ctx.restore()
  }
  ctx.restore()
}
