import { fingerProfile } from './finger-profile.js'

// Plan view, in mm. Only the contact heads are shown. The upright cylinder
// stays centred on (0, 52). Mirror the rotated right jaw across X=0.
function head(profile, deg) {
  const a = (deg * Math.PI) / 180
  const c = Math.cos(a),
    s = Math.sin(a)
  return [
    [profile.lip, 40],
    [profile.inner, 52],
    [profile.lip, 64],
    [20.4, 64],
    [20.4, 40],
  ].map(([x, z]) => [10 + (x - 10) * c + z * s, z * c - (x - 10) * s])
}

function clearance(edges) {
  // Project onto each finite segment and clamp the parameter at its ends.
  // For the specified ranges the centre remains outside both convex halves.
  return Math.min(
    ...edges.map(([x, z], i) => {
      const [u, v] = edges[(i + 1) % edges.length]
      const dx = u - x,
        dz = v - z
      const t = Math.max(
        0,
        Math.min(1, (-x * dx + (52 - z) * dz) / (dx * dx + dz * dz)),
      )
      return Math.hypot(x + t * dx, z + t * dz - 52)
    }),
  )
}

export function fitGeometry(module, diameter, stop) {
  const profile = fingerProfile(module)
  const gap = (deg) => clearance(head(profile, deg)) - diameter / 2
  // At each angle the two faces are equally far from the cylinder. Find
  // first contact while closing from the 24 degree open configuration.
  const eps = 1e-9
  let touch = null
  if (gap(0) <= eps) {
    let lo = 0,
      hi = 24
    for (let i = 0; i < 36; i++) {
      const mid = (lo + hi) / 2
      if (gap(mid) > 0) hi = mid
      else lo = mid
    }
    touch = lo
  }
  const contact = touch !== null && stop <= touch + eps
  const angle = contact ? touch : stop
  return {
    touch,
    contact,
    angle,
    margin: contact ? Math.max(0, touch - stop) : null,
    sideGap: Math.max(0, gap(angle)),
    points: head(profile, angle),
  }
}

function drawing(result, diameter) {
  const outline = result.points.map(([x, z]) => x + ',' + z).join(' ')
  return `<svg viewBox="-29 36 58 31" aria-hidden="true">
    <path d="M-28 52h56 M0 37v29" stroke="#d2d6df" stroke-width=".23" stroke-dasharray=".95 .8"/>
    <g fill="currentColor"><polygon points="${outline}"/><polygon transform="scale(-1 1)" points="${outline}"/></g>
    <circle cx="0" cy="52" r="${diameter / 2}" fill="#f68a30"/>
    <circle cx="0" cy="52" r="1.1" fill="none" stroke="white" stroke-width=".36"/>
  </svg>`
}

export function renderFitCheck(host, t) {
  const choices = [
    ['mini', t('Mini V', '窄 V 槽')],
    ['groove', t('110° V-groove', '110° V 槽爪')],
    ['flat', t('Flat', '平爪')],
  ]
  function slider(id, label, min, max, step, start) {
    return `<label for="fit-${id}">${label}<output for="fit-${id}"></output>
      <input id="fit-${id}" type="range" min="${min}" max="${max}" step="${step}" value="${start}">
    </label>`
  }
  host.innerHTML = `<div class="m-kicker">${t('Assembly check', '装配检查')}</div>
  <h2>${t('Will the jaws reach?', '夹指能碰到圆柱吗？')}</h2>
  <p>${t('Set the cylinder diameter and the angle each jaw still has open at its mechanical stop. At Ø16 mm, try 0.55° to see Mini V lose contact.', '输入圆柱直径和每侧夹指合拢到底时仍张开的角度。直径 16 mm 时，试着调到 0.55°，看看窄 V 槽是否还碰得到圆柱。')}</p>
  <div class="fit-layout">
    <div class="fit-inputs">
      ${slider('diameter', t('Cylinder diameter', '圆柱直径'), 14, 24, 0.1, 16)}
      ${slider('angle', t('Residual angle per jaw', '单侧闭合残留角'), 0, 2, 0.01, 0)}
      <button type="button" id="fit-reset">${t('Reset to Ø16 mm and 0°', '恢复 Ø16 mm 和 0°')}</button>
    </div>
    <div class="fit-results" aria-live="polite" aria-atomic="true"></div>
  </div>
  <p class="fit-note">${t('Top view of a centred part. Each pair stops at first contact or its mechanical limit. Angle left is the closing travel still available at contact. This geometry check cannot predict holding force and leaves the replay unchanged.', '俯视图假设圆柱居中，夹指在接触或到达限位时停下。角度余量指首次接触后到机械限位的行程。这里只检查几何接触，无法估算抓持力，也不改变上方回放。')}</p>`
  const d = host.querySelector('#fit-diameter')
  const a = host.querySelector('#fit-angle')
  function show() {
    const diameter = d.valueAsNumber,
      stop = a.valueAsNumber
    for (const [input, unit] of [
      [d, diameter.toFixed(1) + ' mm'],
      [a, stop.toFixed(2) + '°'],
    ]) {
      input.style.setProperty(
        '--fill',
        (100 * (input.valueAsNumber - input.min)) / (input.max - input.min) +
          '%',
      )
      input.setAttribute('aria-valuetext', unit)
      input.parentElement.querySelector('output').textContent = unit
    }
    host.querySelector('.fit-results').innerHTML = choices
      .map(([module, name]) => {
        const result = fitGeometry(module, diameter, stop)
        const label = result.contact
          ? t('Contact', '可接触')
          : t('No contact', '未接触')
        const delta = result.contact ? result.margin : result.sideGap
        const value =
          delta > 0 && delta < 0.001 ? '&lt;0.001' : delta.toFixed(3)
        const detail = result.contact
          ? t(value + '° left', '角度余量 ' + value + '°')
          : t(value + ' mm per side', '单侧间隙 ' + value + ' mm')
        return `<div data-fit="${module}" data-contact="${result.contact}">
        ${drawing(result, diameter)}
        <div><strong>${name}</strong><b>${label}</b><span>${detail}</span></div>
      </div>`
      })
      .join('')
  }
  for (const input of [d, a]) input.addEventListener('input', show)
  host.querySelector('#fit-reset').addEventListener('click', () => {
    d.value = d.defaultValue
    a.value = a.defaultValue
    show()
  })
  show()
}
