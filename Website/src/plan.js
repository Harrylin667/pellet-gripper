import { drawModularPlan } from './modular-plan.js'
// Canvas plan view for devices without WebGL 2. X goes right, Z goes down.
// The side strip under a recorded run is X/Y. Neither view solves new contacts.
import { loadAsset } from './assets.js'
import { opening, rad } from '../../Engineering/model.mjs'

const palette = [
  '#ec632e',
  '#029ccb',
  '#d54156',
  '#f0b50a',
  '#7fac29',
  '#9c62ce',
  '#f17eb4',
]
export function planViewer(el, t) {
  const canvas = document.createElement('canvas')
  el.replaceChildren(canvas)
  el.classList.add('plan')
  const ctx = canvas.getContext('2d')
  let page = '',
    params,
    angle = 0,
    frame = 0,
    zoom = 1,
    hidden = [],
    focus = -1,
    dirty = true
  const resize = new ResizeObserver(() => {
    dirty = true
  })
  resize.observe(el)
  function rect(x, y, w, h, fill, stroke, r = 0) {
    ctx.beginPath()
    if (r && ctx.roundRect) ctx.roundRect(x, y, w, h, r)
    else ctx.rect(x, y, w, h)
    ctx.fillStyle = fill
    ctx.fill()
    if (stroke) {
      ctx.strokeStyle = stroke
      ctx.lineWidth = 0.42
      ctx.stroke()
    }
  }
  function circle(x, y, r, fill, stroke) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, 2 * Math.PI)
    ctx.fillStyle = fill
    ctx.fill()
    if (stroke) {
      ctx.strokeStyle = stroke
      ctx.lineWidth = 0.35
      ctx.stroke()
    }
  }
  function line(x0, z0, x1, z1, color, width) {
    ctx.beginPath()
    ctx.moveTo(x0, z0)
    ctx.lineTo(x1, z1)
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.stroke()
  }
  function label(x, z, str, size = 3) {
    ctx.fillStyle = '#344356'
    ctx.font = '600 ' + size + 'px monospace'
    ctx.textAlign = 'center'
    ctx.fillText(str, x, z)
  }
  function part(i, paint) {
    if (hidden.includes(i)) return
    ctx.save()
    ctx.globalAlpha = focus === -1 || i === focus ? 1 : 0.19
    paint(focus === i ? '#ed531b' : '#243548')
    ctx.restore()
  }
  function drive(p, a) {
    const g = p.gap / 2,
      outer = g + p.width,
      guardStart = g + (p.setback ?? 3)
    ctx.save()
    // Rigid rotation about each gear axis rather than translation of parallel jaws.
    part(0, () => {
      rect(-27, -16, 54, 36, '#d8e0e9', '#8796a7', 4)
      rect(-27, -16, 54, 3, '#acbac8')
      for (let s of [-1, 1]) circle(23 * s, 0, 1.25, '#8294a8')
    })
    for (let s of [-1, 1]) {
      ctx.save()
      ctx.translate(s * 10, 0)
      ctx.rotate(-s * a * rad)
      ctx.scale(s, 1)
      ctx.translate(-10, 0)
      part(5, (ink) => {
        rect(g, 12, p.width, p.length, '#bcc9d6', ink, 0.55)
        rect(outer - 1.6, 12, 1.6, p.length, ink)
        if (p.guard > 0)
          for (let z of [12, 12 + p.length - 1.6]) {
            rect(guardStart, z, outer - guardStart - 1.6, 1.6, ink)
          }
        line(g + 0.32, 12.2, g + 0.32, 11.8 + p.length, '#e75720', 0.65)
      })
      part(3, (ink) => {
        ctx.lineCap = 'round'
        line(10, 0, outer - 0.8, 27, ink, 5.3)
        line(outer - 0.8, 27, outer - 0.8, 39, ink, 5.3)
        for (let z of [13, 18, 23])
          circle(10 + ((outer - 10.8) * z) / 27, z, 0.91, '#afbbca')
      })
      part(4, () => {
        for (let z of [30, 36]) {
          circle(outer - 0.8, z, 2, '#e9a12a')
          circle(outer - 0.8, z, 1.22, '#fff', '#425163')
        }
      })
      part(2, (ink) => {
        circle(10, 0, 9.4, ink)
        ctx.save()
        ctx.translate(10, 0)
        if (s > 0) ctx.rotate(Math.PI / 30)
        for (let i = 0; i < 30; i++) {
          ctx.rotate(Math.PI / 15)
          rect(-0.52, 9, 1.04, 1.56, ink)
        }
        ctx.restore()
        circle(10, 0, 6.4, '#52647a')
        circle(10, 0, 3.2, '#abb8c7')
        circle(10, 0, 1.4, ink)
      })
      ctx.restore()
    }
    part(1, (ink) => {
      rect(-16.5, -12.5, 23, 12, '#344458', ink, 1.1)
      rect(-15.6, -11.6, 21.2, 1.3, '#fa6a28')
      rect(-11, -7.3, 12, 1.25, '#adbfcd')
    })
    ctx.restore()
  }
  function pellets(points, r, profile = false) {
    for (let i = 0; i < points.length; i += 3) {
      const x = points[i],
        y = profile ? 158 - points[i + 1] : points[i + 2]
      circle(x, y, r, palette[(i / 3) % palette.length], '#ffffff')
      circle(x - 0.28 * r, y - 0.33 * r, 0.23 * r, '#ffffff7a')
    }
  }
  // If WebGL is missing, the overview alone can show the same 3D poses from
  // pre-rendered WebP frames. Forced plan mode and every experiment remain 2D.
  const useFrames = new URLSearchParams(location.search).get('view') !== 'plan'
  let previous,
    pending,
    failed = false,
    loading = false
  function paintPreview(w, h) {
    const index = Math.min(32, Math.max(0, Math.round(angle)))
    const src = assets.preview?.[index] || (index === 32 && assets.firstFrame)
    if (!loading && assets.previewFile) {
      loading = true
      loadAsset('preview')
        .then(() => {
          dirty = true
        })
        .catch(() => {
          failed = true
          dirty = true
        })
    }
    if (!src) return false
    if (previous?.index !== index && !pending) {
      const img = new Image()
      pending = true
      img.onload = () => {
        previous = { index, img }
        pending = null
        dirty = true
      }
      img.onerror = () => {
        failed = true
        pending = null
        dirty = true
      }
      img.src = src
    }
    if (!previous) return false
    const height = zoom * Math.min(h, w * 0.75)
    ctx.drawImage(
      previous.img,
      (w - (height * 4) / 3) / 2,
      (h - height) / 2,
      (height * 4) / 3,
      height,
    )
    canvas.setAttribute(
      'aria-label',
      t('Gripper preview in one-degree steps', '夹爪开合预览，每帧一度'),
    )
    return true
  }
  function paint() {
    const w = el.clientWidth,
      h = el.clientHeight
    if (!w || !h || !params) return
    const ratio = Math.min(devicePixelRatio || 1, 2)
    if (
      canvas.width !== Math.round(w * ratio) ||
      canvas.height !== Math.round(h * ratio)
    ) {
      canvas.width = Math.round(w * ratio)
      canvas.height = Math.round(h * ratio)
    }
    canvas.setAttribute('aria-label', t('2D plan view', '二维俯视示意'))
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.clearRect(0, 0, w, h)
    if (page === 'modular') {
      canvas.setAttribute(
        'aria-label',
        t('Workpiece in plan and elevation', '工件俯视与正视'),
      )
      return drawModularPlan(ctx, w, h, zoom, params.modularRun, frame, t)
    }
    const lab = page === 'lab',
      home = page === 'home'
    if (home && useFrames && !failed && paintPreview(w, h)) return
    const scale =
      zoom *
      Math.min(
        (w - 28) / (lab ? 286 : 145),
        (h - (lab && w < 540 ? 18 : 85)) / (lab ? 205 : 125),
      )
    if (scale <= 0) return
    ctx.translate(w / 2, h / 2 + (lab ? 0 : 9))
    ctx.scale(scale, scale)
    if (lab) {
      const run = params.scoopTrial || assets.active || assets.replay,
        p = run.config,
        f = run.frames[frame]
      ctx.translate(-70, -75)
      for (let x of [0, 140]) {
        rect(x - 62, -12, 124, 104, '#e0e7ef', '#7990a5', 2)
        rect(x - 60, -10, 120, 100, '#ffffff')
        rect(x - 62, 136, 124, 24, '#e0e7ef', '#7990a5')
        rect(x - 60, 135.5, 120, 22.5, '#ffffff')
      }
      ctx.save()
      ctx.translate(f.x, f.z)
      drive(p, f.angle)
      ctx.restore()
      pellets(f.balls, p.diameter / 2)
      line(-60, 103, 200, 103, '#c7d2da', 0.55)
      label(
        70,
        171,
        t('SIDE', '侧视') + '   /   Y ' + f.y.toFixed(1) + ' mm',
        Math.max(5, Math.min(9, 10 / scale)),
      )
      const reach =
        opening(p, f.angle, 12 + p.length) / 2 +
        p.width * Math.cos(f.angle * rad)
      line(f.x - reach, 158 - f.y, f.x + reach, 158 - f.y, '#ec531c', 1.4)
      pellets(f.balls, p.diameter / 2, true)
    } else {
      ctx.translate(0, -36)
      const p = home ? { ...params, setback: 0 } : params
      drive(p, angle)
      if (home) {
        const { frames, events } = assets.replay
        let j = events.lower
        while (j < events.close - 1 && frames[j + 1].angle > angle) j++
        const a = frames[j],
          b = frames[j + 1]
        const fraction = Math.min(
          1,
          Math.max(0, (a.angle - angle) / (a.angle - b.angle)),
        )
        const start = frames[events.lower].balls,
          selected = []
        for (let i = 0; i < start.length; i += 3) {
          if (
            start[i + 2] < 23 ||
            start[i + 2] > 64 ||
            Math.abs(start[i]) > (start[i + 2] - 4) * 0.43 ||
            i % 5 === 1
          )
            continue
          for (let k = i; k < i + 3; k++)
            selected.push(a.balls[k] + (b.balls[k] - a.balls[k]) * fraction)
        }
        pellets(selected, assets.replay.diameter / 2)
      }
      const span = opening(p, angle, 12 + p.length),
        z = p.length + 12
      line(-span / 2, z + 4, span / 2, z + 4, '#e75720', 0.45)
      for (const s of [-1, 1])
        line((s * span) / 2, z + 2, (s * span) / 2, z + 6, '#e75720', 0.45)
      label(
        0,
        z + 11,
        t('TIP GAP', '前端间距') + '   ' + span.toFixed(1) + ' mm',
        3.65,
      )
    }
  }
  return {
    plan: true,
    get preview() {
      return useFrames && !failed && !!(assets.preview || assets.firstFrame)
    },
    enter(name, p, hide) {
      page = name
      params = p
      hidden = hide
      focus = -1
      zoom = 1
      dirty = true
    },
    model(p) {
      params = p
      dirty = true
    },
    pose(a, _explode, i) {
      angle = a
      frame = i
      dirty = true
    },
    zoom(d) {
      zoom = Math.min(2.6, Math.max(0.55, zoom * d))
      dirty = true
    },
    fit(view) {
      zoom = view === 'contact' ? 1.66 : 1
      dirty = true
    },
    mark(id) {
      focus = id
      dirty = true
    },
    visibility(ids) {
      hidden = ids
      dirty = true
    },
    render() {
      if (dirty) {
        paint()
        dirty = false
      }
    },
    capture() {
      paint()
      return canvas.toDataURL('image/png')
    },
  }
}
