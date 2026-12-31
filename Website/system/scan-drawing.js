// A local scale fixture. Pass only raster pixels to the detector.
export function sampleScene() {
  const canvas = document.createElement('canvas')
  canvas.width = 1120
  canvas.height = 600
  const g = canvas.getContext('2d')
  const sheet = g.createLinearGradient(0, 0, 1120, 600)
  sheet.addColorStop(0, '#eff3f7')
  sheet.addColorStop(1, '#dde5ec')
  g.fillStyle = sheet
  g.fillRect(0, 0, 1120, 600)
  function solid(x, y, angle, a, b, draw) {
    g.save()
    g.translate(x, y)
    g.rotate((-angle * Math.PI) / 180)
    const color = g.createLinearGradient(-80, -80, 80, 80)
    color.addColorStop(0, a)
    color.addColorStop(1, b)
    g.fillStyle = color
    g.beginPath()
    draw()
    g.closePath()
    g.shadowColor = 'rgba(31,45,75,0.12)'
    g.shadowBlur = 15
    g.shadowOffsetY = 7
    g.fill()
    g.shadowColor = 'transparent'
    g.clip()
    g.lineWidth = 8
    g.strokeStyle = '#ffffff42'
    g.stroke()
    g.restore()
  }
  solid(203, 277, 0, '#ffac34', '#e87412', () =>
    g.arc(0, 0, 96, 0, Math.PI * 2),
  )
  solid(560, 300, 45, '#518be7', '#174fa2', () => g.rect(-104, -72, 208, 144))
  solid(905, 296, 15, '#28beb3', '#037b71', () => {
    for (let i = 0; i < 6; i++) {
      const a = ((1 + i * 2) * Math.PI) / 6
      g.lineTo(
        (144 / Math.sqrt(3)) * Math.cos(a),
        (144 / Math.sqrt(3)) * Math.sin(a),
      )
    }
  })
  return canvas
}

// Overlay numbers are linked to a list of native buttons for keyboard access.
export function overlay(ctx, parts, index, points, scale) {
  ctx.save()
  for (const [id, p] of parts.entries()) {
    const selected = id === index
    const color = p.issue ? '#a4500d' : selected ? '#005ec4' : '#263446'
    ctx.save()
    ctx.translate(p.cx, p.cy)
    ctx.rotate((-p.yaw * Math.PI) / 180)
    const pad = 4 * scale
    ctx.beginPath()
    if (p.shape === 'cylinder') ctx.arc(0, 0, p.width / 2 + pad, 0, Math.PI * 2)
    else if (p.shape === 'box')
      ctx.rect(
        -p.width / 2 - pad,
        -p.depth / 2 - pad,
        p.width + pad * 2,
        p.depth + pad * 2,
      )
    else
      for (let i = 0; i < 6; i++) {
        const a = ((1 + i * 2) * Math.PI) / 6,
          r = (p.width + 2 * pad) / Math.sqrt(3)
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r)
      }
    ctx.closePath()
    if (!selected) ctx.setLineDash([5 * scale, 3 * scale])
    ctx.lineWidth = (selected ? 4 : 3) * scale
    ctx.strokeStyle = '#ffffffd4'
    ctx.stroke()
    ctx.lineWidth = (selected ? 2.2 : 1.2) * scale
    ctx.strokeStyle = color
    ctx.stroke()
    ctx.restore()
    ctx.save()
    ctx.translate(p.cx, p.cy)
    ctx.beginPath()
    ctx.arc(0, 0, 12 * scale, 0, 2 * Math.PI)
    ctx.fillStyle = color
    ctx.fill()
    ctx.lineWidth = 1.5 * scale
    ctx.strokeStyle = '#fff'
    ctx.stroke()
    ctx.fillStyle = '#fff'
    ctx.font = '600 ' + Math.round(12 * scale) + 'px system-ui'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(String(id + 1), 0, 0)
    ctx.restore()
  }
  if (points.length) {
    ctx.lineCap = 'round'
    for (const [d, color] of [
      [5, '#fff'],
      [2, '#111e3c'],
    ]) {
      ctx.beginPath()
      for (const [x, y] of points) ctx.lineTo(x, y)
      ctx.strokeStyle = color
      ctx.lineWidth = d * scale
      ctx.stroke()
      for (const [x, y] of points) {
        ctx.beginPath()
        ctx.arc(x, y, d * 1.5 * scale, 0, 2 * Math.PI)
        ctx.fillStyle = color
        ctx.fill()
      }
    }
  }
  ctx.restore()
}
