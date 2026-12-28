import { massOptions, payloadView } from './payload-view.js'
import {
  masses,
  parseTrial,
  routeFor,
  tools as designs,
  needsReview,
} from './payload.js'
import { createBenchLog } from './bench-log.js'
import { renderFitCheck } from './fit-check.js'
import { trialKey as key } from './finger-profile.js'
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

const offsets = [-2, 0, 2]
const signed = (x) => (x > 0 ? '+' + x : String(x))
const shapes = ['box', 'cylinder', 'hex']
const widths = [16, 20, 24],
  frictions = [0.15, 0.65]
const paths = {
  mini: 'M5 3h12l-8 9 8 9H5z M35 3H23l8 9-8 9h12z',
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
  const db = assets.modular
  const loads = payloadView({
    t,
    name: (id) => name(id),
    sketch,
    icon,
    downloadIcon: Download,
    summary: db.summary,
    source,
  })
  let grams = 0,
    all,
    checks,
    byKey,
    request = 0
  function selectArchive(g) {
    const archive = g ? assets['payload' + g] : db
    grams = g
    all = archive.runs
    checks = new Map(Object.entries(archive.checks))
    byKey = new Map(all.map((r) => [key(r), r]))
  }
  selectArchive(0)
  const benchLog = createBenchLog({ t, download })
  const stepDiff = (r) => checks.get(key(r)).a !== checks.get(key(r)).b
  const penetration = (r) => Math.max(r.maxPenetrationMm, checks.get(key(r)).p)
  // Review large overlaps even if both integrations yield the same checkpoint.
  const sensitive = (r) => needsReview(r, checks.get(key(r)))
  const find = (module, object, width, mu, offset = 0) =>
    byKey.get(key({ module, object, width, mu, offset }))
  const start = find('mini', 'cylinder', 16, 0.15)
  let tableWidth = start.width
  let run = start,
    scoop = false,
    frame = db.events.lift,
    progress = 0,
    follow = false,
    playing = false
  const invalid = (r) => r.maxPenetrationMm > 0.25
  const blocked = () => !scoop && invalid(run)
  const track = () => (scoop ? assets.replay : db)
  const name = (id) =>
    ({
      scoop: t('Scoop', '双铲'),
      flat: t('Flat', '平爪'),
      groove: t('V-groove', 'V 槽爪'),
      mini: t('Mini V', '窄 V 槽'),
      box: t('Block', '方块'),
      cylinder: t('Cylinder', '圆柱'),
      hex: t('Hex', '六角柱'),
      missed: t('Missed', '未抓起'),
      lifted: t('Dropped', '中途掉落'),
      arrived: t('Unsettled', '未放稳'),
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
  const nextFinger = () =>
    run.module === 'mini'
      ? 'groove'
      : run.width === 16
        ? 'mini'
        : run.module === 'groove'
          ? 'flat'
          : 'groove'
  function group(id, label, values, current, draw) {
    return `<div class="m-group" role="group" aria-label="${label}"><div class="m-label">${label}</div><div class="m-options ${draw ? 'm-tiles' : ''}">${values.map((k) => `<button data-v2="${id}:${k}" aria-pressed="${current === k}">${draw ? sketch(k) + name(k) : id === 'offset' ? signed(k) : k}</button>`).join('')}</div></div>`
  }
  function panel() {
    const widthLabel =
      run.object === 'hex'
        ? t('Across flats', '对边宽度')
        : run.object === 'cylinder'
          ? t('Diameter', '直径')
          : t('Width', '宽度')
    return `<div class="m-kicker">V2.2 &nbsp;·&nbsp; ${t('Payload study', '载荷实验')}</div>
     <h1>${t('Modular gripper', '模块化夹爪')}</h1>
     <p class="load-intro">${scoop ? t('Original setup · simulation', '初代方案 · 仿真回放') : t('Simulation', '仿真回放') + ' · ' + action('chooser', t('Find fingers by weight ↓', '按重量选夹指 ↓'), 'load-jump')}</p>
     ${group('module', t('Fingers', '夹指'), ['scoop', ...designs], scoop ? 'scoop' : run.module, true)}
     ${
       scoop
         ? `<div class="m-origin"><strong>${t('The original scoop', '初代双铲')}</strong><p>${t('A 5.4 mm gap retains the 6 mm pellets. Side guards limit spill during travel. Replay the original simulation with seed 42.', '5.4 mm 底缝小于 6 mm 球径，用于减少夹球和漏球。侧挡板限制搬运时的散落。这里回放种子 42 的原始仿真。')}</p>${btn('page:lab', t('All pellet trials', '进入小球实验室') + icon(ArrowUpRight, 16))}</div>`
         : group('object', t('Workpiece', '工件'), shapes, run.object, true) +
           group('width', widthLabel + ' (mm)', widths, run.width) +
           '<div class="m-pick">' +
           group('mu', t('Friction μ', '摩擦系数 μ'), frictions, run.mu) +
           group(
             'offset',
             t('X offset (mm)', '横向偏移 (mm)'),
             offsets,
             run.offset,
           ) +
           '</div>' +
           massOptions(run, grams, t)
     }
     <div class="m-actions">${action('run', icon(Play, 15) + t('Replay cycle', '回放抓取'), 'primary')}
     ${scoop ? '' : action('swap', t('Try ', '切换为') + name(nextFinger()), 'm-swap')}</div>`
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
    if (blocked()) {
      for (const el of document.querySelectorAll(
        '#scrub input,#scrub button,[data-v2="run"]',
      ))
        el.disabled = true
      $('#m-clock').textContent = '—'
    }
  }
  const file = (url, label) =>
    `<a href="${url}" target="_blank" rel="noopener">${label}${icon(ArrowUpRight, 15)}</a>`
  const offsetNote = (r) => t('Start X ', '初始 X ') + signed(r.offset) + ' mm'
  // Count the three discrete placements for the current part. No interpolation.
  const trio = (r) =>
    offsets.map((x) => find(r.module, r.object, r.width, r.mu, x))
  const pass = (r) => status(r) === 'delivered'
  function comparison() {
    const current = designs.map((k) =>
      find(k, run.object, run.width, run.mu, run.offset),
    )
    const warnings = current.filter(sensitive)
    const good = current.filter(pass)
    const headline =
      good.length === 3
        ? t('All three deliver.', '三套夹指都能送达。')
        : good.length === 2
          ? good.map((r) => name(r.module)).join(t(' and ', '和')) +
            t(' deliver.', '都能送达。')
          : good.length === 1
            ? t('Only ', '只有') +
              name(good[0].module) +
              t(' delivers.', '能送达。')
            : warnings.length
              ? t('No confirmed delivery.', '没有确认送达的方案。')
              : t('None of the three deliver.', '三套夹指都未能送达。')
    const explanation =
      run.width === 16 && run.object === 'cylinder'
        ? t(
            'The closed flat tips leave 19.2 mm. The original groove fits a 19.34 mm circle, so both miss a 16 mm cylinder. Mini V reduces that circle to 15.24 mm.',
            '平爪闭合后仍有 19.2 mm 间隙，原 V 槽的内切圆直径约 19.34 mm，都夹不紧居中的 16 mm 圆柱。窄 V 槽将内切圆直径缩至 15.24 mm。',
          )
        : good.length === 0 && run.mu === 0.15
          ? t(
              'Try μ 0.65 on the same part. This changes the assumed contact friction while keeping the drive and motion fixed.',
              '可切换到 μ 0.65 比较。只改变设定的接触摩擦系数，驱动与运动轨迹保持一致。',
            )
          : t(
              'Select a card to compare the same frame. The orange part moves freely. The blue circle marks the target.',
              '点选夹指卡片可以对比同一帧。橙色工件可自由滑脱，蓝圈为目标区。',
            )
    const card = (
      r,
    ) => `<button class="m-result" data-v2="compare:${r.module}" aria-pressed="${r === run}">
      <span class="m-head">${sketch(r.module)}<strong>${name(r.module)}</strong>${badge(r)}</span>
      ${
        invalid(r)
          ? `<span class="load-invalid">${t('Excessive overlap at 4 kHz. Only the start pose is shown.', '4 kHz 数值穿透过大，仅展示初始位置。')}</span>`
          : `<span class="m-stats"><span>${t('Peak lift', '最高抬升')}<b>${r.peakLiftMm.toFixed(1)} mm</b></span><span>${t('Final error', '最终偏距')}<b>${r.finalErrorMm.toFixed(2)} mm</b></span></span>
      <span class="m-steps"><span>${t('4 kHz', '4 kHz')}</span>${['lifted', 'arrived', 'delivered'].map((k, i) => `<span aria-label="${[t('Lift', '提起'), t('Carry', '搬运'), t('Place', '放稳')][i]} ${r[k] ? t('yes', '是') : t('no', '否')}">${icon(r[k] ? Check : X, 13)}${t(['Lift', 'Carry', 'Place'], ['提起', '搬运', '放稳'])[i]}</span>`).join('')}</span>`
      }
      <span class="m-score">${t('Confirmed placements', '三个起点中确认送达')}<b>${trio(r).filter(pass).length}/3</b></span>
    </button>`
    return `<section class="m-block" id="m-pair"><div class="m-kicker">${dimensions(run)} · ${run.massG} g · ${offsetNote(run)}</div>
    <h2>${headline}</h2><p>${explanation}</p>
    <div class="m-pair">${current.map(card).join('')}</div>
    ${warnings.map((warn) => `<p class="m-warn">${name(warn.module)} · 4 kHz ${name(checks.get(key(warn)).a)} / 8 kHz ${name(checks.get(key(warn)).b)}. ${t('Peak numerical overlap', '最大数值穿透')} ${penetration(warn).toFixed(2)} mm. ${invalid(warn) ? t('Replay withheld. Raw data is available in JSON.', '回放已停用，可下载 JSON 检查原始数据。') : t('Review required. The card shows the 4 kHz replay only.', '需复核。卡片中的数值仅来自 4 kHz 回放。')}</p>`).join('')}
    <p class="m-caption">${t('Each score counts confirmed deliveries from X = −2, 0 and +2 mm. The metrics above it describe your selected start only.', '每套夹指各测左偏 2 mm、居中、右偏 2 mm。计数只含通过数值复核的送达。抬升和偏距仅对应所选起点。')}</p>
    ${screenFlat()}<div id="m-bench"></div></section>`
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
    const mark = (r) => {
      const label = [
        name(r.module),
        dimensions(r),
        offsetNote(r),
        name(status(r)),
      ].join(' · ')
      return `<button data-v2="case:${all.indexOf(r)}" aria-label="${label}" title="${label}" aria-pressed="${r === run}" class="${status(r)}">${sensitive(r) ? '?' : icon(r.delivered ? Check : X, 15)}</button>`
    }
    return `<div class="m-matrix-head"><div><div class="m-kicker">${grams ? grams + ' g' : t('Auto · 1,600 kg/m³', '基准密度 · 1,600 kg/m³')} · MuJoCo · 4 kHz / 8 kHz</div><h2>${t('Explore 162 setups.', '浏览当前 162 组实验')}</h2></div>
    <div class="m-filters" role="group" aria-label="${t('Trial width', '实验宽度')}">${widths.map((w) => `<button data-v2="filter:${w}" aria-pressed="${tableWidth === w}">${w} mm</button>`).join('')}</div></div>
    <p>${t('Pick a width, then select a cell to replay. Each group of three columns changes the starting position in X.', '先选尺寸，再点击单元格回放。每个摩擦系数下的三列分别对应左偏、居中和右偏。')}</p>
    <div class="m-matrices">${shapes
      .map(
        (
          o,
        ) => `<div><h3>${sketch(o)}${name(o)} <span>${o === 'cylinder' ? 'Ø ' : ''}${tableWidth} mm</span></h3>
      <div class="m-matrix">
      <span>X (mm)</span>${frictions.map((mu) => `<strong>μ ${mu.toFixed(2)}</strong>`).join('')}
      <span></span>${[...offsets, ...offsets].map((n) => `<span>${signed(n)}</span>`).join('')}
      ${designs.map((m) => `<span>${name(m)}</span>` + frictions.map((mu) => offsets.map((dx) => mark(find(m, o, tableWidth, mu, dx))).join('')).join('')).join('')}
      </div></div>`,
      )
      .join('')}</div>
    <div class="m-legend"><span>${icon(Check, 15)} ${t('Delivered', '放稳')}</span><span>${icon(X, 15)} ${t('Failed', '未送达')}</span><span>? ${t('Check numerics', '待复核')}</span></div>
    <p class="m-caption">${t('Flagged if the two time steps disagree or numerical overlap exceeds 0.25 mm in either run. This screening threshold is a modelling choice. One simulation per setup and step size.', '两种步长判定不一致，或任一次数值穿透超过 0.25 mm，就标为待复核。0.25 mm 是本次仿真的筛选阈值。每种设定各跑两种步长，每种步长一次。')}</p>
    <div class="m-links">${action('csv', icon(Download, 15) + t('All 162 · CSV', '全部 162 组 · CSV'))}${action('json', icon(Download, 15) + t('Current replay · JSON', '当前回放 · JSON'))}</div>`
  }
  const drawing = (name, label) =>
    `<a href="${source}CAD/Modular" data-drawing="${name}">${label}${icon(Download, 15)}</a>`
  function notes() {
    return `<section class="m-block"><div class="m-kicker">V2.1 · ${t('Workshop', '实物准备')}</div>
    <h2>${t('Set up a physical test.', '准备实物测试。')}</h2>
    <p>${t('The kit includes Mini V fingers, nine printable workpieces, alignment sheets and a blank log. Print at actual size and verify the 100 mm and 20 mm marks before transferring the outlines.', '包内含窄 V 槽夹指、9 个可打印工件、定位纸与空白记录表。A4 按 100% 比例打印，先核对横向 100 mm 和纵向 20 mm 刻度，再转印定位线。')}</p>
    <div class="m-links">${drawing('workshop.zip', t('Workshop kit · ZIP', '实物试验包 · ZIP'))}${drawing('alignment.pdf', t('A4 templates · PDF', 'A4 定位纸 · PDF'))}</div></section>
    <section class="m-block m-grid"><div>
    <h3>${t('Mounting the fingers', '安装夹指')}</h3>
    <p>${t('Two screws per finger, 6 mm pitch and Ø2.2 mm through holes. Mini V widens the stem from 5 to 6.6 mm. The wall beside the counterbore grows from 0.4 to 1.2 mm. Check arm clearance, strength and bolt length before fabrication.', '每侧两颗螺钉，假设孔距 6 mm，通孔 Ø2.2 mm。窄 V 槽安装柄从 5 加宽到 6.6 mm，沉孔侧壁从 0.4 增至 1.2 mm。实物制作前需核实摇臂间隙、强度及螺钉长度。')}</p>
    <div class="m-links">${drawing('mini.step', t('Mini V STEP', '窄 V 槽 STEP'))}${drawing('mini.pdf', t('Mini V drawing', '窄 V 槽工程图'))}${drawing('flat.step', t('Flat STEP', '平爪 STEP'))}${drawing('groove.step', t('V-groove STEP', 'V 槽 STEP'))}${drawing('modules.pdf', t('Original drawings', '原版工程图'))}${file(source + 'CAD/Modular', t('STL & CAD', 'STL 与建模'))}</div>
    </div><div><h3>${t('How to read a trial', '如何解读结果')}</h3>
    <p>${t('Recorded simulations only. The carriage rises 36 mm and travels 96 mm. Assuming a 0.024 N·m drive limit, the part must rise at least 32 mm and stay within 15 mm of the moving center. Delivery requires settling within 18 mm of the target over the last six frames.', 'V2 仅有预计算仿真。滑台抬升 36 mm，横移 96 mm。假设驱动扭矩上限为 0.024 N·m，工件须抬升至少 32 mm，搬运时偏离夹持中心不超过 15 mm，最后六帧在目标半径 18 mm 内放稳。')}</p>
    <div class="m-links">${file(source + 'Experiments/Modular', t('Model, limits & reproduction', '模型假设与复现方法'))}</div></div></section>`
  }
  function refresh() {
    $('aside').innerHTML = panel()
    $('#below').innerHTML =
      (scoop
        ? `<section class="m-block"><div class="m-kicker">V1 · MuJoCo</div><h2>${t('Pellets in transit', '小球搬运')}</h2><p>${t('In this baseline simulation, 35 pellets were picked up and 32 reached the receiving tray. These counts use a separate model from the single-part trials.', '这次基准仿真中提起了 35 颗小球，其中 32 颗落入接收盘。小球与单件搬运使用不同模型，单独计数。')}</p></section>`
        : comparison() +
          '<section id="m-load" class="m-block" tabindex="-1"></section><section id="m-table" class="m-block">' +
          matrix() +
          '</section><section class="m-block" id="m-fit"></section>') + notes()
    if (!scoop) {
      benchLog.render($('#m-bench'), run)
      loads.render($('#m-load'), run, grams)
      renderFitCheck($('#m-fit'), t)
    }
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
        : t('Replay', '回放')) +
      (!scoop
        ? ' · X ' +
          signed(run.offset) +
          ' mm' +
          (grams ? ' · ' + grams + ' g' : '')
        : '')
    if (blocked()) {
      $('#m-clock').textContent = '—'
      $('#m-signal').textContent = t(
        'Review · Start pose only',
        '数值待复核 · 仅显示初始位置',
      )
    } else if (!scoop && sensitive(run) && frame !== a.events.end) {
      $('#m-signal').textContent =
        t('Review · ', '待复核 · ') +
        height.toFixed(1) +
        ' mm · X ' +
        signed(run.offset) +
        ' mm'
    }
    $('#m-signal').classList.toggle('load-warning', !scoop && sensitive(run))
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
    if (blocked()) return
    playing = play
    progress = frame = n
    playIcon()
    show()
  }
  function stop() {
    request++
    playing = false
    const message = $('#load-message')
    if (message) message.textContent = ''
  }
  function mount(reset) {
    stop()
    if (blocked()) frame = 0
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
    const { id, grams: g } = parseTrial(location.hash)
    selectArchive(g)
    if (!byKey.has(id)) selectArchive(0)
    scoop = id === 'scoop'
    run = byKey.get(id) || start
    tableWidth = run.width
    frame = scoop ? assets.replay.events.pickup : db.events.lift
    mount(true)
  }
  function choose(next, isScoop, scroll, control) {
    const wasBlocked = blocked()
    const changed = scoop !== isScoop
    run = next
    tableWidth = run.width
    scoop = isScoop
    if (changed || scroll || wasBlocked)
      frame = scoop ? assets.replay.events.pickup : db.events.lift
    try {
      history.replaceState(
        null,
        '',
        '#modular/' + (scoop ? 'scoop' : routeFor(run, grams)),
      )
    } catch {}
    mount(changed)
    refresh()
    if (scroll) window.scrollTo(0, 0)
    const focus =
      scroll || control.startsWith('compare:')
        ? blocked()
          ? 'contact'
          : 'toggle'
        : control
    $('[data-v2="' + focus + '"]')?.focus({ preventScroll: true })
  }
  async function changeMass(g, id, control, fromChart) {
    if (g && !masses.includes(g)) return
    stop()
    playIcon()
    const token = request
    if (g && !assets['payload' + g]) {
      const msg = $('#load-message')
      msg.textContent = t('Loading ', '正在载入 ') + g + ' g…'
      try {
        await loadAsset('payload' + g)
      } catch {
        if (token === request && $('#load-message'))
          $('#load-message').textContent = t(
            'Unable to load that weight. Select it again to retry.',
            '该重量载入失败，点选同一档可重试。',
          )
        return
      }
      if (token !== request) return
    }
    selectArchive(g)
    choose(byKey.get(id), false, fromChart, control)
  }
  function exportResults() {
    const columns = Object.keys(start).filter((k) => k !== 'frames')
    const rows = all.map((r) => [
      ...columns.map((k) => r[k]),
      checks.get(key(r)).a,
      checks.get(key(r)).b,
      checks.get(key(r)).p,
      checks.get(key(r)).error,
      stepDiff(r),
      sensitive(r),
    ])
    const csv = [
      [
        ...columns,
        'result4000',
        'result8000',
        'penetration8000mm',
        'finalError8000mm',
        'stepSensitive',
        'review',
      ],
      ...rows,
    ]
      .map((row) => row.join(','))
      .join('\r\n')
    download(
      new Blob([csv + '\r\n'], { type: 'text/csv' }),
      'modular-' + (grams ? grams + 'g-' : '') + '162.csv',
    )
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
      case 'chooser': {
        const section = $('#m-load')
        section.focus({ preventScroll: true })
        window.scrollTo(
          0,
          Math.max(
            0,
            scrollY +
              section.getBoundingClientRect().top -
              $('header').getBoundingClientRect().height,
          ),
        )
        break
      }
      case 'mass':
        changeMass(Number(value), key(run), id, false)
        break
      case 'weigh':
        changeMass(
          Number(id.split(':')[2]),
          key({ ...run, module: value }),
          id,
          true,
        )
        break
      case 'example':
        changeMass(0, 'groove/cylinder/20/0.15', id, true)
        break
      case 'loadcsv':
        download(new Blob([db.payloadCSV], { type: 'text/csv' }), 'payload.csv')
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
          massMode: grams ? 'fixed' : 'density',
          replayWithheld: invalid(run),
          run,
          sensitivity: {
            result4000: checks.get(key(run)).a,
            result8000: checks.get(key(run)).b,
            penetration8000mm: checks.get(key(run)).p,
            finalError8000mm: checks.get(key(run)).error,
            stepSensitive: stepDiff(run),
            review: sensitive(run),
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
          'modular-' + routeFor(run, grams).replaceAll('/', '-') + '.json',
        )
        break
      }
      case 'filter':
        tableWidth = Number(value)
        $('#m-table').innerHTML = matrix()
        $('[data-v2="' + id + '"]').focus({ preventScroll: true })
        break
      case 'case':
        choose(all[+value], false, true, id)
        break
      case 'compare':
      case 'module':
      case 'swap': {
        const m = action === 'swap' ? nextFinger() : value
        const next =
          m === 'scoop'
            ? run
            : find(m, run.object, run.width, run.mu, run.offset)
        choose(next, m === 'scoop', false, id)
        if (action === 'compare') window.scrollTo(0, 0)
        break
      }
      default: {
        if (!['width', 'object', 'mu', 'offset'].includes(action)) return
        const next = { ...run, [action]: value }
        choose(byKey.get(key(next)), false, false, id)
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
