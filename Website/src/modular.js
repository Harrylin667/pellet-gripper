import { loadAsset } from './assets.js'
import {
  Play,
  Pause,
  RotateCcw,
  Plus,
  Minus,
  Expand,
  Download,
  ArrowUpRight,
  Check,
  X,
  TriangleAlert,
  Scan,
} from 'lucide'

const $ = (s) => document.querySelector(s)
const source =
  'https://github.com/Harrylin667/pellet-gripper/tree/feature/modular-v2/'
const key = (r) => [r.module, r.object, r.width, r.mu].join('/')
const designs = ['flat', 'groove']
const shapes = ['box', 'cylinder', 'hex']
const widths = [16, 20, 24],
  frictions = [0.15, 0.65]
const paths = {
  scoop: 'M3 4h4v13h10v4H3z M37 4h-4v13H23v4h14z',
  flat: 'M6 3h6v18H6z M34 3h-6v18h6z',
  groove: 'M4 3h8v4l-6 5 6 5v4H4z M36 3h-8v4l6 5-6 5v4h8z',
  cylinder: 'M29 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Z',
  box: 'M10 4h20v16H10z',
  hex: 'M20 2l9 5v10l-9 5-9-5V7z',
}
const sketch = (id) =>
  `<svg width="40" height="24" viewBox="0 0 40 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="${paths[id]}"/></svg>`
export function modularLab({ v, t, btn, icon, download, baseline }) {
  const db = assets.modular,
    all = db.runs
  const checks = new Map(
    assets.sensitivity
      .trim()
      .split('\n')
      .slice(1)
      .map((s) => {
        const [m, o, w, f, a, b, , p] = s.split(',')
        return [[m, o, w, f].join('/'), { a, b, p }]
      }),
  )
  const sensitive = (r) => checks.get(key(r)).a !== checks.get(key(r)).b
  const find = (m, o, w, f) =>
    all.find((r) => key(r) === [m, o, w, f].join('/'))
  const start = find('groove', 'cylinder', 20, 0.15)
  let run = start,
    scoop = false,
    frame = db.events.lift,
    progress = 0,
    follow = false,
    playing = false
  const track = () => (scoop ? assets.replay : db)
  const name = (id) =>
    ({
      scoop: t('Scoop', '双铲'),
      flat: t('Flat', '平爪'),
      groove: t('V-groove', 'V 槽爪'),
      box: t('Block', '方块'),
      cylinder: t('Cylinder', '圆柱'),
      hex: t('Hex', '六角柱'),
      missed: t('Missed', '未抓起'),
      lifted: t('Lifted', '已抓起'),
      arrived: t('Arrived', '已搬到'),
      delivered: t('Delivered', '已放稳'),
      uncertain: t('Uncertain', '待复核'),
    })[id]
  const status = (r) => (sensitive(r) ? 'uncertain' : checks.get(key(r)).a)
  const badge = (r) =>
    `<span class="m-status ${status(r)}">${icon(sensitive(r) ? TriangleAlert : r.delivered ? Check : X, 15)}${name(status(r))}</span>`
  const dimensions = (r) =>
    `${name(r.object)} · ${r.object === 'cylinder' ? 'Ø ' : ''}${r.width} mm · μ ${r.mu.toFixed(2)}`
  const title = () =>
    scoop
      ? t('V1 · 132 pellets', 'V1 · 132 颗小球')
      : name(run.module) + ' / ' + dimensions(run)
  const action = (a, label, cls = '', aria = '') =>
    `<button data-v2="${a}" class="${cls}" ${aria ? 'aria-label="' + aria + '" title="' + aria + '"' : ''}>${label}</button>`
  function group(id, label, values, current, draw) {
    return `<div class="m-group" role="group" aria-label="${label}"><div class="m-label">${label}</div><div class="m-options ${draw ? 'm-tiles' : ''}">${values.map((k) => `<button data-v2="${id}:${k}" aria-pressed="${current === k}">${draw ? sketch(k) + name(k) : k}</button>`).join('')}</div></div>`
  }
  function panel() {
    const widthLabel =
      run.object === 'hex'
        ? t('Across flats', '对边宽度')
        : run.object === 'cylinder'
          ? t('Diameter', '直径')
          : t('Width', '宽度')
    return `<div class="m-kicker">V2 &nbsp;·&nbsp; ${t('Simulation concept', '仿真概念版')}</div>
     <h1>${t('Modular gripper', '模块化夹爪')}</h1>
     <p>${t('One drive. Three interchangeable tips.', '一套驱动，三种手动更换的末端。')}</p>
     ${group('module', t('Fingers', '夹指'), ['scoop', ...designs], scoop ? 'scoop' : run.module, true)}
     ${
       scoop
         ? `<div class="m-origin"><strong>${t('The original scoop', '初代双铲')}</strong><p>${t('A 5.4 mm gap retains the 6 mm pellets. Side guards limit spill during travel. Replay the original simulation with seed 42.', '5.4 mm 底缝小于 6 mm 球径，用于减少夹球和漏球。侧挡板限制搬运时的散落。这里回放种子 42 的原始仿真。')}</p>${btn('page:lab', t('All pellet trials', '进入小球实验室') + icon(ArrowUpRight, 16))}</div>`
         : group('object', t('Workpiece', '工件'), shapes, run.object, true) +
           group('width', widthLabel + ' (mm)', widths, run.width) +
           group(
             'mu',
             t('Contact friction', '接触摩擦系数') + '  μ',
             frictions,
             run.mu,
           )
     }
     <div class="m-actions">${action('run', icon(Play, 15) + t('Replay cycle', '回放抓取'), 'primary')}
     ${scoop ? '' : action('swap', t('Try ', '切换为') + name(designs.find((m) => m !== run.module)), 'm-swap')}</div>`
  }
  const stage = () => {
    $('#toolbar').innerHTML =
      `<div class="m-hud"><strong>${title()}</strong><span id="m-signal"></span></div>
    ${scoop ? '' : action('contact', icon(Scan, 17) + '<span>' + t('Jaw view', '夹持特写') + '</span>', 'm-contact', t('Follow the fingertips', '跟随夹指观察'))}
    <div class="stack">${btn('full', icon(Expand), '', t('Expand', '全屏'))}${btn('fit', icon(RotateCcw), '', t('Reset view', '恢复视角'))}${btn('in', icon(Plus), '', t('Zoom in', '放大'))}${btn('out', icon(Minus), '', t('Zoom out', '缩小'))}</div>`
    if (!scoop) $('.m-contact').setAttribute('aria-pressed', follow)
    const a = track()
    const steps = scoop
      ? [
          [0, 'Start', '起始'],
          [a.events.close, 'Close', '合拢'],
          [a.events.pickup, 'Lift', '提起'],
          [a.events.arrive, 'Move', '搬到'],
          [a.events.end, 'End', '结束'],
        ]
      : [
          [0, 'Start', '起始'],
          [a.events.close, 'Close', '合拢'],
          [a.events.lift, 'Lift', '提起'],
          [a.events.arrive, 'Move', '搬到'],
          [a.events.lower, 'Lower', '下降'],
          [a.events.end, 'End', '结束'],
        ]
    $('#scrub').innerHTML =
      `<div class="m-deck"><div class="m-line">${action('toggle', '', 'round', t('Play', '播放'))}
    <input id="m-time" type="range" aria-label="${t('Simulation frame', '仿真帧')}" min="0" max="${a.events.end}" value="${frame}">
    <output for="m-time" id="m-clock"></output></div><div class="m-marks">${steps.map(([n, en, cn]) => action('frame:' + n, t(en, cn))).join('')}</div></div>`
    playIcon()
  }
  const file = (url, label) =>
    `<a href="${url}" target="_blank" rel="noopener">${label}${icon(ArrowUpRight, 15)}</a>`
  function comparison() {
    const pair = designs.map((k) => find(k, run.object, run.width, run.mu))
    const warn = pair.find(sensitive)
    const good = pair.filter((r) => !sensitive(r) && r.delivered)
    const headline = warn
      ? t('The solver step matters.', '步长改变了结果。')
      : good.length === 2
        ? t('Both tips deliver.', '两套夹指都能送达。')
        : !good.length
          ? t('Neither tip delivers.', '两套夹指都没能送达。')
          : name(good[0].module) + t(' delivers.', '能送达。')
    return `<section class="m-block" id="m-pair"><div class="m-kicker">${t('Same workpiece', '同一工件')} &nbsp; / &nbsp; ${dimensions(run)}</div>
    <h2>${headline}</h2>
    <p>${t('Switch fingers at the same instant. The orange part is free to slip or fall. The blue circle marks the destination.', '切换夹指可比较同一时刻。橙色工件可以滑动或掉落，蓝圈是目标区。')}</p>
    <div class="m-pair">${pair
      .map(
        (
          r,
        ) => `<button class="m-result" data-v2="compare:${r.module}" aria-pressed="${r === run}">
    <span class="m-head">${sketch(r.module)} <strong>${name(r.module)}</strong>${badge(r)}</span>
    <span class="m-stats"><span>${t('Peak lift', '最高抬升')}<b>${r.peakLiftMm.toFixed(1)} mm</b></span><span>${t('Final error', '最终偏距')}<b>${r.finalErrorMm.toFixed(2)} mm</b></span></span>
    <span class="m-steps" aria-label="4 kHz">${sensitive(r) ? '<b>4 kHz</b>' : ''}${['lifted', 'arrived', 'delivered'].map((k) => `<span>${icon(r[k] ? Check : X, 14)}${name(k)}</span>`).join('')}</span>
    </button>`,
      )
      .join('')}</div>
    ${warn ? `<p class="m-warn">${t('Flat, 24 mm block, μ 0.65. The 4 kHz replay shows delivery, but 8 kHz only reaches lift and produces 2.80 mm of numerical penetration. Repeat before drawing conclusions.', '平爪夹 24 mm 方块，μ 0.65。4 kHz 回放显示放稳，8 kHz 复算只能提起，数值穿透达 2.80 mm。此组需复核。')}</p>` : ''}
    ${screenFlat()}</section>`
  }
  // Static screening for parallel pads only. Never alter playback or treat the
  // force bound as a prediction for angled faces, rotation or transient loads.
  function screenFlat() {
    return `<details class="m-force"><summary>${t('Could flat pads hold my part?', '换成我的工件，平爪夹得住吗？')}</summary>
    <div class="m-force-fields">
      <label>${t('Mass', '质量')} (g)<input type="number" id="m-mass" min="0.001" max="10000" step="any" value="${run.massG}" required></label>
      <label>${t('Friction', '摩擦系数')} μ<input type="number" id="m-mu" min="0" max="5" step="any" value="${run.mu}" required></label>
      <label>${t('Drive torque', '驱动扭矩')} (N·m)<input type="number" id="m-torque" min="0" max="100" step="any" value="${run.torqueNm}" required></label>
    </div><p id="m-limit" aria-live="polite"></p>
    <p>${t('Ideal flat pads with two equal contact forces and a 52 mm moment arm. Vertical friction limit ≈ μ × torque / 0.052 m. This static estimate excludes dynamics, slip due to rotation and V-groove contacts. Editing it leaves the recorded replay unchanged.', '按平爪两侧均匀受力、力臂 52 mm 估算。竖直摩擦力上限 ≈ μ × 扭矩 / 0.052 m。静力估算忽略加速度和偏转滑脱，不适用于 V 槽。调整输入不会改变上方仿真。')}</p></details>`
  }
  function calculate() {
    const inputs = [...document.querySelectorAll('.m-force input')]
    const out = $('#m-limit')
    if (!out) return
    if (inputs.some((i) => !i.validity.valid)) {
      out.textContent = t('Check the input ranges.', '请检查输入范围。')
      return
    }
    const [mass, mu, torque] = inputs.map((i) => i.valueAsNumber)
    const limit = (mu * torque) / 0.052,
      weight = (9.81 * mass) / 1000
    const message =
      run.width < 19.2
        ? t(
            'This width falls inside the 19.2 mm closed gap. There is no grip.',
            '工件宽度小于 19.2 mm 闭合间隙，平爪无法夹紧。',
          )
        : limit <= weight
          ? t('Insufficient static margin.', '静力余量不足。')
          : t(
              'Positive static margin. Test for rotation and loss in motion.',
              '静力有余量，仍需测试偏转和运动中滑脱。',
            )
    out.textContent =
      t('Friction limit ', '摩擦力上限 ') +
      limit.toFixed(3) +
      ' N · ' +
      t('Weight ', '重力 ') +
      weight.toFixed(3) +
      ' N. ' +
      message
  }
  function matrix() {
    const mark = (r) =>
      `<button data-v2="case:${all.indexOf(r)}" aria-label="${name(r.module)} · ${dimensions(r)} · ${name(status(r))}" title="${name(r.module)} · ${dimensions(r)} · ${name(status(r))}" aria-pressed="${r === run}" class="${status(r)}">${sensitive(r) ? '?' : icon(r.delivered ? Check : X, 16)}</button>`
    return `<section class="m-block"><div class="m-kicker">MuJoCo · 4 kHz / 8 kHz</div><h2>${t('Explore all 36 trials.', '浏览全部 36 组实验。')}</h2>
     <p>${t('Pick any cell to replay it. ✓ delivered, × missed delivery, ? changed with the time step. Each cell is a single configuration.', '点击任一格回放。✓ 放稳，× 未放稳，? 更改步长后结果不一致。每格代表一种设定。')}</p>
     <div class="m-grid">${frictions
       .map(
         (mu) => `<div><h3>μ ${mu.toFixed(2)}</h3><div class="m-matrix">
     <span></span>${designs.map((k) => `<strong>${name(k)}</strong>`).join('')}
     <span>mm</span>${[...widths, ...widths].map((w) => `<span>${w}</span>`).join('')}
     ${shapes.map((o) => `<span>${name(o)}</span>` + designs.map((m) => widths.map((w) => mark(find(m, o, w, mu))).join('')).join('')).join('')}
     </div></div>`,
       )
       .join('')}</div>
     <div class="m-links">${action('csv', icon(Download, 15) + t('36 trials · CSV', '全部结果 · CSV'))}${action('json', icon(Download, 15) + t('This replay · JSON', '当前回放 · JSON'))}</div>
     </section>`
  }
  const drawing = (name, label) =>
    `<a href="${source}CAD/Modular" data-drawing="${name}">${label}${icon(Download, 15)}</a>`
  function notes() {
    return `<section class="m-block m-grid"><div>
    <h3>${t('Mounting the fingers', '安装夹指')}</h3>
    <p>${t('Hand-swap each finger using two screws. The reconstructed 6 mm pitch and Ø2.2 mm holes need checking on the actual arms. The counterbore leaves only 0.4 mm at the edge. Check wall strength and screw length before building.', '每侧用两颗螺钉手动更换。复原假设为孔距 6 mm，通孔 Ø2.2 mm。沉孔侧边仅余 0.4 mm。制作前请实测摇臂孔位，核实薄壁强度和螺钉长度。')}</p>
    <div class="m-links">${drawing('flat.step', t('Flat STEP', '平爪 STEP'))}${drawing('groove.step', t('V-groove STEP', 'V 槽 STEP'))}${drawing('modules.pdf', t('Drawing PDF', '工程图 PDF'))}${file(source + 'CAD/Modular', t('STL & CAD', 'STL 与建模'))}</div>
    </div><div><h3>${t('How to read a trial', '如何解读结果')}</h3>
    <p>${t('Recorded simulations only. The carriage rises 36 mm and travels 96 mm. Assuming a 0.024 N·m drive limit, the part must rise at least 32 mm and stay within 15 mm of the moving center. Delivery requires settling within 18 mm of the target over the last six frames.', 'V2 仅有预计算仿真。滑台抬升 36 mm，横移 96 mm。假设驱动扭矩上限为 0.024 N·m，工件须抬升至少 32 mm，搬运时偏离夹持中心不超过 15 mm，最后六帧在目标半径 18 mm 内放稳。')}</p>
    <div class="m-links">${file(source + 'Experiments/Modular', t('Model, limits & reproduction', '模型假设与复现方法'))}</div></div></section>`
  }
  function refresh() {
    $('aside').innerHTML = panel()
    $('#below').innerHTML =
      (scoop
        ? `<section class="m-block"><div class="m-kicker">V1 · MuJoCo</div><h2>${t('Pellets in transit', '小球搬运')}</h2><p>${t('In this baseline simulation, 35 pellets were picked up and 32 reached the receiving tray. These counts use a separate model from the single-part trials.', '这次基准仿真中提起了 35 颗小球，其中 32 颗落入接收盘。小球与单件搬运使用不同模型，单独计数。')}</p></section>`
        : comparison() + matrix()) + notes()
    loadAsset('drawings')
      .then((files) => {
        for (const el of document.querySelectorAll('a[data-drawing]')) {
          el.href = files[el.dataset.drawing]
          el.download = el.dataset.drawing
        }
      })
      .catch(() => {
        /* Keep the source folder available if the archive is incomplete. */
      })
    stage()
    calculate()
    show()
  }
  function show() {
    const time = $('#m-time'),
      a = track()
    time.value = frame
    time.style.setProperty('--fill', (100 * frame) / a.events.end + '%')
    $('#m-clock').textContent = (frame * a.dt).toFixed(2) + ' s'
    const height = scoop
      ? 0
      : Math.max(0, run.frames[frame][4] - run.height / 2)
    $('#m-signal').textContent =
      (v.plan ? '2D' : '3D') +
      ' · ' +
      (scoop
        ? 'MuJoCo · V1'
        : t('Lift ', '抬升 ') + height.toFixed(1) + ' mm') +
      ' · ' +
      (frame === a.events.end && !scoop
        ? name(status(run))
        : t('Replay', '回放'))
    const marks = [...document.querySelectorAll('.m-marks button')]
    let active = marks
      .filter((el) => Number(el.dataset.v2.split(':')[1]) <= frame)
      .pop()
    for (const el of marks) el.classList.toggle('m-active', el === active)
    v.pose(0, 0, frame)
  }
  function playIcon() {
    const el = $('[data-v2="toggle"]')
    el.innerHTML = icon(playing ? Pause : Play, 15)
    el.title = playing ? t('Pause', '暂停') : t('Play', '播放')
    el.setAttribute('aria-label', el.title)
  }
  function setFrame(n, play = false) {
    playing = play
    progress = frame = n
    playIcon()
    show()
  }
  function stop() {
    playing = false
  }
  function mount(reset) {
    stop()
    const p = scoop
      ? { ...baseline, scoopTrial: assets.replay }
      : { ...baseline, modularRun: run }
    if (reset) {
      follow = false
      v.enter(scoop ? 'lab' : 'modular', p, [])
    } else v.model(p)
    v.pose(0, 0, frame)
  }
  function enter() {
    const id = location.hash.split('/').slice(1).join('/')
    scoop = id === 'scoop'
    run = all.find((r) => key(r) === id) || start
    frame = scoop ? assets.replay.events.pickup : db.events.lift
    mount(true)
  }
  function choose(next, isScoop, scroll, control) {
    const changed = scoop !== isScoop
    run = next
    scoop = isScoop
    if (changed || scroll)
      frame = scoop ? assets.replay.events.pickup : db.events.lift
    try {
      history.replaceState(null, '', '#modular/' + (scoop ? 'scoop' : key(run)))
    } catch {}
    mount(changed)
    refresh()
    if (scroll) window.scrollTo(0, 0)
    const focus = scroll || control.startsWith('compare:') ? 'toggle' : control
    $('[data-v2="' + focus + '"]')?.focus({ preventScroll: true })
  }
  function exportResults() {
    const columns = Object.keys(start).filter((k) => k !== 'frames')
    const rows = all.map((r) => [
      ...columns.map((k) => r[k]),
      checks.get(key(r)).a,
      checks.get(key(r)).b,
      checks.get(key(r)).p,
      sensitive(r),
    ])
    const csv = [
      [
        ...columns,
        'result4000',
        'result8000',
        'penetration8000mm',
        'stepSensitive',
      ],
      ...rows,
    ]
      .map((row) => row.join(','))
      .join('\r\n')
    download(new Blob([csv + '\r\n'], { type: 'text/csv' }), 'modular-36.csv')
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-act="fit"]') && $('.m-contact')) {
      follow = false
      $('.m-contact').setAttribute('aria-pressed', 'false')
    }
    const id = e.target.closest('[data-v2]')?.dataset.v2
    if (!id) return
    const [action, value] = id.split(':')
    switch (action) {
      case 'contact':
        follow = !follow
        v.fit(follow ? 'contact' : 'iso')
        $('.m-contact').setAttribute('aria-pressed', follow)
        break
      case 'frame':
        setFrame(+value)
        break
      case 'run':
        setFrame(0, true)
        if (innerWidth <= 730) window.scrollTo(0, 0)
        break
      case 'toggle':
        setFrame(frame === track().events.end ? 0 : frame, !playing)
        break
      case 'csv':
        exportResults()
        break
      case 'json': {
        const { dt, events, target, radius } = db
        const trial = {
          dt,
          events,
          target,
          radius,
          hz: 4000,
          run,
          sensitivity: {
            result4000: checks.get(key(run)).a,
            result8000: checks.get(key(run)).b,
            penetration8000mm: Number(checks.get(key(run)).p),
          },
          frameColumns: [
            'x',
            'y',
            'angleDeg',
            'partX',
            'partY',
            'partZ',
            'qx',
            'qy',
            'qz',
            'qw',
          ],
        }
        download(
          new Blob([JSON.stringify(trial)], { type: 'application/json' }),
          'modular-' + key(run).replaceAll('/', '-') + '.json',
        )
        break
      }
      case 'case':
        choose(all[+value], false, true, id)
        break
      case 'compare':
      case 'module':
      case 'swap': {
        const m =
          action === 'swap' ? designs.find((m) => m !== run.module) : value
        const next =
          m === 'scoop' ? run : find(m, run.object, run.width, run.mu)
        choose(next, m === 'scoop', false, id)
        if (action === 'compare') window.scrollTo(0, 0)
        break
      }
      default: {
        const next = { ...run, [action]: value }
        choose(
          all.find((r) => key(r) === key(next)),
          false,
          false,
          id,
        )
      }
    }
  })
  document.addEventListener('input', (e) => {
    if (e.target.closest('.m-force input')) calculate()
    if (e.target.id === 'm-time') setFrame(+e.target.value)
  })
  function tick(dt) {
    if (!playing) return
    const a = track()
    progress += dt / a.dt
    const n = Math.min(Math.floor(progress), a.events.end)
    if (n === frame) return
    frame = n
    show()
    if (frame === a.events.end) {
      stop()
      playIcon()
    }
  }
  return { enter, refresh, tick, stop }
}
