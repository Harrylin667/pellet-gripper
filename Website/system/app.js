import {
  createElement,
  Box,
  Cylinder,
  Hexagon,
  Camera,
  Cpu,
  Download,
  Move3D,
  FileUp,
  SlidersHorizontal,
  CheckCircle2,
  XCircle,
  MinusCircle,
  TriangleAlert,
  ChevronRight,
  RotateCcw,
  Play,
  Pause,
  ArrowUpRight,
  Upload,
  FileJson,
  FileDown,
  ArrowRight,
  Component,
  Focus,
  Layers3,
} from 'lucide'
import { preset, examples, checked, get, set } from './config.js'
import { evaluate, poseAt } from './engine.js'
import { loadStock, saveProject, readProject, binaryStl } from './project.js'
import { createScene } from './scene.js'
import { openCalibration } from './calibrate.js'
import { meshDialog } from './import.js'
import { openScan } from './scan.js'
import { createBench } from './bench.js'
import { createFinder } from './finder.js'
import { panel } from './fields.js'
import { names, report, method, cause } from './report.js'
const $ = (s) => document.querySelector(s),
  $$ = (s) => Array.from(document.querySelectorAll(s))
const glyph = {
  camera: Camera,
  cube: Box,
  cylinder: Cylinder,
  hex: Hexagon,
  upload: Upload,
  save: Download,
  arrow: ArrowRight,
  check: CheckCircle2,
  cross: XCircle,
  dash: MinusCircle,
  alert: TriangleAlert,
  open: FileUp,
  project: FileJson,
  export: FileDown,
  reset: RotateCcw,
  play: Play,
  pause: Pause,
  jaws: Component,
  task: Box,
  motors: Cpu,
  go: ChevronRight,
  external: ArrowUpRight,
  iso: Move3D,
  top: Layers3,
  fit: Focus,
  system: SlidersHorizontal,
}
const icon = (id, n = 18) =>
  createElement(glyph[id], {
    width: n,
    height: n,
    'stroke-width': 1.8,
    'aria-hidden': 'true',
  }).outerHTML
const query = new URLSearchParams(location.search)
let zh = query.get('lang') !== 'en'
const t = (en, cn) => (zh ? cn : en)
const stocks = Object.fromEntries(
  Object.entries(G_STOCK).map(([id, s]) => [id, loadStock(s)]),
)
const initial = query.get('example')
let example = Object.hasOwn(examples, initial) ? initial : 'cap',
  c = preset(example),
  tab = 'task',
  view = 'iso',
  scene,
  finder,
  bench,
  scanRecord,
  result,
  unit = 'N',
  position = 0,
  start = 0,
  raf = 0,
  pending = 0,
  sweepID = 0,
  rows = [],
  error = false
const active = () => stocks[c.jaw]
const label = () => names(t)
const file = (name, content, type) => {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
const button = (id, body, cls = '', hint = '') =>
  `<button data-act="${id}" class="${cls}" ${hint ? 'title="' + hint + '" aria-label="' + hint + '"' : ''}>${body}</button>`
const brand = `<svg width="30" height="30" viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M12 5H7Q4 5 4 8V24Q4 27 7 27H12M20 5H25Q28 5 28 8V24Q28 27 25 27H20" stroke="#17191d" stroke-width="3.6" stroke-linecap="round"/><rect width="12" height="12" x="10" y="10" rx="4" fill="#0071e3"/></svg>`
const tabs = () => ({
  task: t('Task', '任务'),
  jaws: t('Fingers', '夹指'),
  motors: t('Motors', '电机'),
  camera: t('Camera', '相机'),
})
const presets = () => ({
  cap: t('Cylinder · transfer', '圆柱 · 搬运'),
  block: t('Block · lift', '方块 · 提起'),
  nut: t('Hex · transfer', '六角柱 · 搬运'),
  heavy: t('Heavy load', '重载测试'),
  short: t('Small diameter', '小直径测试'),
})
function shell() {
  document.documentElement.lang = zh ? 'zh-CN' : 'en'
  document.title = t(
    'Grip Lab · Dual-motor test bench',
    'Grip Lab · 双电机夹爪测试台',
  )
  finder?.reset()
  if (scene) {
    stop()
    scene.dispose()
  }
  $('#app').innerHTML =
    `<header><div class="wrap top"><div class="brand">${brand}Grip Lab <span>V3.2</span></div>
 <div class="nav"><a href="index.html?lang=${zh ? 'zh' : 'en'}#modular">V2.2 ${icon('external', 15)}</a>
 ${button('lang', zh ? 'EN' : '中文', 'swaplang')}
 ${button('open', icon('open', 17) + '<span>' + t('Open', '打开') + '</span>', '', t('Open a project', '打开项目'))}
 ${button('save', icon('project', 17) + '<span>' + t('Save project', '保存项目') + '</span>', 'soft', t('Save locally with geometry', '含模型，保存到本地'))}</div></div></header>
 <main class="wrap">
  <div class="hero row"><div><h1>${t('Gripper test bench', '夹爪测试台')}</h1><p>${t('Two rotary drives · Local geometry and load checks', '双旋转电机 · 本地几何与载荷预检')}</p></div>
   <div class="row examples"><select id="example" aria-label="${t('Try an example', '选择示例')}"><option disabled value="custom">${t('My setup', '我的配置')}</option>${Object.entries(
     presets(),
   )
     .map(([id, name]) => `<option value="${id}">${name}</option>`)
     .join('')}</select>
   ${button('reset', icon('reset'), 'round', t('Reset to example', '重置为默认示例'))}
   ${button('import', icon('upload', 17) + t('Import fingers', '导入夹指'), 'dark')}</div>
  </div>
  <div id="message" role="alert"></div>
  <div class="lab">
    <aside class="card setup">
      <nav aria-label="${t('Configuration', '参数配置')}">${Object.entries(
        tabs(),
      )
        .map(
          ([id, value]) =>
            `<button data-tab="${id}">${icon(id, 20)}${value}</button>`,
        )
        .join('')}</nav>
      <form id="fields"></form>
      <div id="invalid" role="alert"></div>
      <div class="runrow"><div class="run-actions">${button('run', icon('play', 16) + t('Test setup', '运行测试'), 'primary')}${button('search', icon('system', 16) + t('Find a setup', '筛选方案'), 'soft')}</div><small>${t('Estimates refresh on edit. No hardware commands.', '修改参数自动预检，不会向设备发送指令。')}</small></div>
    </aside>
    <div class="visual">
     <section class="stage">
      <div class="row viewpoint"><div class="segments" id="views"></div>${button('fit', icon('fit'), 'round', t('Fit view', '重置视角'))}</div>
      <div id="canvas" aria-label="${t('Kinematic preview', '运动预览')}"></div>
      <div class="deck"><div id="readout" class="row"></div>
       <div class="player">${button('play', icon('play', 16), 'round', t('Play or pause', '播放或暂停'))}<input aria-label="${t('Cycle progress', '任务进度')}" type="range" id="time" min="0" max="1000" step="1" value="0"><output id="clock"></output></div></div>
     </section>
     <div class="card verdict" id="verdict"></div>
    </div>
  </div>
  <section id="finder" class="card" hidden aria-labelledby="finder-title"></section>
  <section id="bench" class="card"></section>
  <div class="section-title row"><h2>${t('Test results', '测试结果')}</h2><div class="row">${button('report', icon('export', 16) + t('Report', '导出报告'), 'link')}${button('print', t('Print / PDF', '打印 / PDF'), 'soft')}</div></div>
  <p id="summary"></p><p id="record"></p>
  <section id="checks"></section>
  <section id="sweep" class="card"></section>
  ${method(t)}
 </main>
 <footer class="wrap"><div>Grip Lab · V3.2</div><a href="https://github.com/Harrylin667/pellet-gripper/tree/feature/modular-v2/Website/system" target="_blank" rel="noopener">GitHub ${icon('external', 15)}</a></footer>
 <input id="project" hidden type="file" accept=".json">`
  $('#example').value = example
  $('#project').onchange = openProject
  $('#time').oninput = (e) => {
    stop()
    show(+e.target.value / 1000)
  }
  $('#fields').onsubmit = (e) => {
    e.preventDefault()
    test()
  }
  bench = createBench($('#bench'), { t, icon, file })
  finder = createFinder($('#finder'), {
    stocks,
    t,
    icon,
    file,
    apply: (next) => {
      change(next, true, true)
      if (view === 'camera') chooseView('fit')
      $('.visual').scrollIntoView({ block: 'nearest' })
    },
  })
  scene = createScene($('#canvas'))
  if (scene.plan && view === 'iso') view = 'top'
  fields()
  update()
}
function fields() {
  $('nav')
    .querySelectorAll('button')
    .forEach((el) =>
      el.setAttribute('aria-pressed', String(el.dataset.tab === tab)),
    )
  $('#fields').innerHTML = panel({
    c,
    tab,
    t,
    model: active(),
    hasCustom: !!stocks.custom,
    icon,
    torqueUnit: unit,
  })
  $('#invalid').textContent = ''
}
function navigateTab(id, focus = false) {
  tab = id
  fields()
  if (error) update()
  if (focus) $('aside').scrollIntoView({ block: 'start' })
}
function notify(msg) {
  $('#message').textContent = msg
  if (msg) $('#message').scrollIntoView({ block: 'nearest' })
}
function stop() {
  if (raf) cancelAnimationFrame(raf)
  raf = 0
  if ($('[data-act=play]')) $('[data-act=play]').innerHTML = icon('play', 16)
}
function show(u) {
  position = u
  const pose = poseAt(c, result, position)
  scene.pose(pose)
  const sensor = view === 'camera'
  const names = label()
  $('#time').disabled = sensor || !pose.end || error
  $('[data-act=play]').disabled = sensor || !pose.end || error
  $('#time').value = Math.round(position * 1000)
  $('#time').style.setProperty('--elapsed', position * 100 + '%')
  $('#clock').textContent = sensor
    ? '—'
    : pose.time.toFixed(2) + ' / ' + pose.end.toFixed(2) + ' s'
  $('#readout').innerHTML = sensor
    ? `<b>${t('Pre-pick projection', '抓取前投影')}</b><span>${c.camera.width} × ${c.camera.height} px</span>`
    : `<b>${t('Preview', '预览')} · ${names[pose.phase]}</b><span>${t('L', '左')} ${pose.left.toFixed(1)}°　${t('R', '右')} ${pose.right.toFixed(1)}°</span>`
}
function chooseView(id) {
  stop()
  view = id === 'fit' ? (scene.plan ? 'top' : 'iso') : id
  if (view === 'camera' && !c.camera.enabled) view = scene.plan ? 'top' : 'iso'
  const list = [
    ...(!scene.plan ? ['iso'] : []),
    'top',
    ...(c.camera.enabled ? ['camera'] : []),
  ]
  $('#views').innerHTML = list
    .map(
      (k) =>
        `<button data-view="${k}" aria-pressed="${view === k}">${{ iso: '3D', top: t('Plan', '俯视'), camera: t('Sensor', '相机视野') }[k]}</button>`,
    )
    .join('')
  scene.view(view)
  show(position)
}
function play(reset) {
  if (error) return
  if (raf && !reset) return stop()
  stop()
  if (view === 'camera') chooseView('fit')
  if (reset || position >= 0.999) show(0)
  const duration = poseAt(c, result, 1).end * 1000
  if (!duration) return
  start = performance.now() - position * duration
  $('[data-act=play]').innerHTML = icon('pause', 16)
  function tick(now) {
    const u = Math.max(0, Math.min(1, (now - start) / duration))
    show(u)
    if (u === 1) stop()
    else raf = requestAnimationFrame(tick)
  }
  raf = requestAnimationFrame(tick)
}
// Drop a scan when the measured dimensions, pose or imaging setup change.
function scanSignature(q) {
  const { shape, width, depth, height, x, z, yaw } = q.part
  return JSON.stringify([shape, width, depth, height, x, z, yaw, q.camera])
}
function update(keepSearch = false) {
  if (!keepSearch) finder.reset()
  clearTimeout(pending)
  pending = 0
  stop()
  sweepID++
  rows = []
  const model = active()
  result = evaluate(c, model.pair, model.closed)
  bench.update(c, result, model)
  if (scanRecord && scanRecord.signature !== scanSignature(c))
    scanRecord = undefined
  error = false
  document.body.classList.remove('invalid')
  $('#invalid').textContent = ''
  $('#example').value = example
  const ui = report(c, result, t, icon)
  $('#checks').innerHTML = ui.detail
  $('#verdict').innerHTML = ui.head
  $('#summary').textContent = [
    label()[c.jaw],
    label()[c.part.shape],
    [
      c.part.width,
      ...(c.part.shape === 'box' ? [c.part.depth] : []),
      c.part.height,
    ].join(' × ') + ' mm',
    ...(c.part.shape === 'cylinder' ? [] : [c.part.yaw + '°']),
    c.part.mass + ' g',
    'μ ' + c.part.mu,
    label()[c.task.mode],
  ].join('  ·  ')
  const cam = c.camera
  $('#record').textContent = [
    t('Motors L / R', '左右电机') +
      ' ' +
      [c.left, c.right]
        .map((m) =>
          [
            +m.torque.toFixed(5) + ' N·cm',
            m.rpm + ' rpm',
            m.eff + '%',
            m.open + '° → ' + m.stop + '°',
          ].join(' '),
        )
        .join(' / '),
    t('Shaft spacing ', '轴距 ') + c.spacing + ' mm',
    cam.enabled
      ? cam.width +
        ' × ' +
        cam.height +
        ' px · ' +
        cam.fps +
        ' fps · ' +
        +cam.hfov.toFixed(2) +
        '° · ' +
        cam.distance +
        ' mm'
      : t('Fixed jig', '治具定位'),
    'X ' + c.part.x + ' · Z ' + c.part.z + ' mm · ±' + c.task.tolerance + ' mm',
    t('Load factor ', '载荷系数 ') + c.task.margin,
    ...(c.task.mode !== 'pinch'
      ? [t('Lift ', '抬升 ') + c.task.lift + ' mm']
      : []),
    ...(c.task.mode === 'place'
      ? [t('Travel ', '横移 ') + c.task.travel + ' mm']
      : []),
  ].join('  ·  ')
  const rotate = c.part.shape !== 'cylinder'
  $('#sweep').innerHTML =
    `<div class="row"><h2>${t('Placement tolerance', '摆放偏差测试')}</h2>${button('batch', t('Compare fingers', '对比夹指') + icon('arrow', 16), 'soft')}</div>
 <p>${t('Compare the same task at nine start points for each design. X and Z vary by ', '在同一任务下比较每套夹指，沿 X 和 Z 各偏移 ')}±${c.task.tolerance} mm${t('. These are discrete checks, not success rates.', '，共九个起点。结果仅代表这些工况。')}</p>
 ${rotate ? `<div class="yawline row"><span>${t('Keep the centre fixed and compare twelve orientations.', '也可固定中心位置，比较 12 个摆放角度。')}</span>${button('angles', t('Compare angles', '对比角度') + icon('arrow', 16), 'soft')}</div>` : ''}<div id="matrix"></div>`
  scene.update(c, model.pair, result)
  const end = poseAt(c, result, 1).end
  position = end
    ? Math.min(
        1,
        (result.clock.durations.scan + result.clock.durations.close) / end,
      )
    : 0
  chooseView(view)
  $('#verdict').setAttribute('data-status', result.status)
}
function change(next, reload = true, keepSearch = false) {
  try {
    c = checked(next)
  } catch (e) {
    return invalid(
      e.message.endsWith('.stop')
        ? t(
            'Closing stop must be smaller than the opening angle.',
            '闭合限位必须小于张开角。',
          )
        : t('Check the entered values.', '请核对输入范围。'),
    )
  }
  example = 'custom'
  notify('')
  if (reload) fields()
  update(keepSearch)
}
function invalid(msg) {
  finder.reset()
  clearTimeout(pending)
  pending = 0
  stop()
  error = true
  document.body.classList.add('invalid')
  $('#invalid').textContent = msg
  $('#verdict').innerHTML =
    `<div role="status" class="result-head review"><span class="signal">${icon('alert')}</span><b>${msg}</b></div>`
  $('#verdict').dataset.status = 'invalid'
  $('#time').disabled = true
  $('[data-act=play]').disabled = true
  sweepID++
}
function applyInputs() {
  const next = structuredClone(c)
  for (const input of $$('#fields input[data-config]')) {
    if (!input.validity.valid)
      return invalid(
        t(
          'Complete the highlighted field within its range.',
          '请按范围填写标出的数值。',
        ),
      )
    const k = input.dataset.config
    const value = input.valueAsNumber * Number(input.dataset.factor)
    set(next, k, Math.abs(value - get(c, k)) < 1e-8 ? get(c, k) : value)
  }
  change(next, false)
}
function test() {
  if (pending) applyInputs()
  if (error) return $('#fields').reportValidity()
  update(true)
  $('.visual').scrollIntoView({ block: 'nearest' })
  if (result.status === 'pass') play(true)
  else $('#verdict').scrollIntoView({ block: 'nearest' })
}
function reset(id) {
  scanRecord = undefined
  c = preset(id)
  tab = 'task'
  example = id
  view = scene.plan ? 'top' : 'iso'
  notify('')
  fields()
  update()
}
async function openProject(e) {
  const f = e.target.files[0]
  if (!f) return
  try {
    if (f.size > 6 * 1024 * 1024) throw Error('size')
    const project = readProject(await f.text())
    if (project.model) stocks.custom = project.model
    scanRecord = undefined
    change(project.c)
    notify(
      t(
        'Project opened. Results have been recalculated.',
        '已打开项目，结果已重新计算。',
      ),
    )
  } catch {
    notify(
      t(
        'Invalid project. Use a Grip Lab project JSON.',
        '无效项目。请选择 Grip Lab 保存的项目 JSON。',
      ),
    )
  }
  e.target.value = ''
}
async function batch(byAngle = false) {
  const ticket = ++sweepID
  const delta = c.task.tolerance
  const kind = Object.keys(stocks)
  const res = []
  const txt = label()
  const box = $('#matrix')
  const buttons = $$('#sweep [data-act]')
  const step = c.part.shape === 'hex' ? 5 : 15
  const p = c.part
  const cases = byAngle
    ? Array.from({ length: 12 }, (_, i) => ({ x: p.x, z: p.z, yaw: i * step }))
    : [-1, 0, 1].flatMap((a) =>
        [-1, 0, 1].map((b) => ({
          x: p.x + b * delta,
          z: p.z + a * delta,
          yaw: p.yaw,
        })),
      )
  rows = []
  buttons.forEach((b) => (b.disabled = true))
  for (const jaw of kind) {
    for (const [i, point] of cases.entries()) {
      if (ticket !== sweepID) return
      if (i % 3 === 0 || stocks[jaw].info.left.triangles > 8000) {
        box.textContent =
          t('Testing ', '正在测试 ') +
          txt[jaw] +
          ' ' +
          (i + 1) +
          ' / ' +
          cases.length +
          '…'
        await new Promise((done) => setTimeout(done, 0))
        if (ticket !== sweepID) return
      }
      const q = { ...c, jaw, part: { ...p, ...point } }
      const trial = { study: byAngle ? 'yaw' : 'position', jaw, ...point }
      try {
        const v = evaluate(q, stocks[jaw].pair, stocks[jaw].closed)
        res.push({
          ...trial,
          status: v.status,
          issues: v.problems
            .map((i) => (i.side ? i.side + '-' : '') + i.id)
            .join('|'),
        })
      } catch {
        res.push({ ...trial, status: 'review', issues: 'outside-domain' })
      }
    }
  }
  rows = res
  function cell(r) {
    const point = byAngle
      ? r.yaw + '°'
      : 'X ' + +r.x.toFixed(4) + ' · Z ' + +r.z.toFixed(4)
    const info = txt[r.jaw] + ' · ' + point + ' · ' + txt[r.status]
    return `<button data-trial="${rows.indexOf(r)}" class="${r.status}" title="${info}" aria-label="${info}" ${r.issues === 'outside-domain' ? 'disabled' : ''}>${icon(r.status === 'pass' ? 'check' : r.status === 'fail' ? 'cross' : 'alert', byAngle ? 13 : 16)}${byAngle ? point : ''}</button>`
  }
  const cards = kind
    .map((jaw) => {
      const picks = rows.filter((r) => r.jaw === jaw)
      return `<div><div class="row"><b>${txt[jaw]}</b><small>${picks.filter((r) => r.status === 'pass').length} / ${picks.length}</small></div><div class="matrix-keys">${picks.map(cell).join('')}</div></div>`
    })
    .join('')
  const tip = byAngle
    ? t(
        'Pass count · Select an angle to test it with that finger pair. Only the listed orientations were checked.',
        '数字为通过组数。点击角度，加载对应的夹指与摆放方向。仅计算列出的角度。',
      )
    : t(
        'Pass count · X increases to the right, Z down. Pick a cell to load a test.',
        '数字为通过组数。向右 X 增大，向下 Z 增大。点击任一格可加载该工况。',
      )
  box.innerHTML = `<div class="cases ${byAngle ? 'byangle' : ''}">${cards}</div><div class="row"><p>${tip}</p><button data-act="csv" class="link">${icon('save', 16)} CSV</button></div>`
  buttons.forEach((b) => (b.disabled = false))
}
function dispatch(id) {
  if (id === 'lang') {
    zh = !zh
    try {
      const url = new URL(location.href)
      url.searchParams.set('lang', zh ? 'zh' : 'en')
      history.replaceState(null, '', url)
    } catch {}
    return shell()
  }
  if (id === 'reset') return reset('cap')
  if (id === 'open') return $('#project').click()
  if (id === 'import')
    return meshDialog(
      t,
      (model) => {
        stocks.custom = model
        tab = 'jaws'
        change({ ...c, jaw: 'custom' })
      },
      c.part.z,
    )
  if (id === 'sample')
    return file(
      'flat-right-mm.stl',
      binaryStl(stocks.flat.pair.right),
      'model/stl',
    )
  if (id === 'pair') {
    const { left, right } = active().pair
    if ((left.length + right.length) / 9 > 50000)
      return notify(
        t(
          'The pair exceeds 50k triangles. Save a project to retain both meshes.',
          '双指合计超过五万面。请保存项目以保留完整几何。',
        ),
      )
    const combined = new Float32Array(left.length + right.length)
    combined.set(left)
    combined.set(right, left.length)
    return file('griplab-pair.stl', binaryStl(combined), 'model/stl')
  }
  if (id === 'search') {
    if (pending) applyInputs()
    if (error) return $('#fields').reportValidity()
    stop()
    return finder.start(c)
  }
  if (error && id !== 'run') return
  if (id === 'save')
    file(
      'griplab-project.json',
      saveProject(c, active().pair),
      'application/json',
    )
  if (id === 'run') test()
  if (id === 'fit') chooseView('fit')
  if (id === 'play') play(false)
  if (id === 'scan') {
    if (pending) applyInputs()
    if (error) return $('#fields').reportValidity()
    stop()
    return openScan(c, t, icon, active(), (config, measurement) => {
      tab = 'task'
      change(config)
      scanRecord = { signature: scanSignature(c), measurement }
      chooseView('fit')
      notify(
        (measurement.source === 'demo'
          ? t('Synthetic image · ', '合成示例 · ')
          : t('Image estimate · ', '图像估算 · ')) +
          label()[c.part.shape] +
          ' · ' +
          c.part.width +
          ' mm · ' +
          t(
            'Only this part is tested. Check height, mass and friction.',
            '只测试选中工件，请核对高度、质量和摩擦系数。',
          ),
      )
    })
  }
  if (id === 'cal')
    openCalibration(c, t, (patch, partPatch, demo) => {
      scanRecord = undefined
      if (partPatch) tab = 'task'
      change({
        ...c,
        part: { ...c.part, ...partPatch },
        camera: { ...c.camera, ...patch, enabled: true },
      })
      chooseView('camera')
      if (demo)
        notify(
          t(
            'Practice image applied. Calibrate again with your own camera before testing a real setup.',
            '已使用示例图。测试实际设备时，请用自己的摄像头重新标定。',
          ),
        )
    })
  if (id === 'copy') change({ ...c, right: { ...c.left } })
  if (id === 'batch' || id === 'angles') batch(id === 'angles')
  if (id === 'print') window.print()
  if (id === 'csv' && rows.length)
    file(
      rows[0].study === 'yaw' ? 'orientation.csv' : 'placement.csv',
      [
        'study,jaw,x_mm,z_mm,yaw_deg,status,issues',
        ...rows.map((x) =>
          [x.study, x.jaw, x.x, x.z, x.yaw, x.status, x.issues].join(','),
        ),
      ].join('\r\n') + '\r\n',
      'text/csv',
    )
  if (id === 'report')
    file(
      'griplab-report.json',
      JSON.stringify(
        {
          type: 'Grip Lab feasibility screen',
          version: '3.2',
          generated: new Date().toISOString(),
          note: 'Kinematic and static estimates. Bench outcomes are user observations. See Website/system for assumptions.',
          imageMeasurement: scanRecord?.measurement,
          bench: bench.snapshot(),
          config: c,
          fingers: active().info,
          result,
          summary: result.problems.map((i) => cause(t, i, result)),
          placementTests: rows,
          setupSearch: finder.snapshot(),
        },
        null,
        2,
      ),
      'application/json',
    )
}
document.addEventListener('click', (e) => {
  const btn = e.target.closest('button')
  if (!btn || !$('#app').contains(btn)) return
  e.preventDefault()
  const d = btn.dataset
  if (d.act) return dispatch(d.act)
  if (d.tab) return navigateTab(d.tab, !!btn.closest('#checks'))
  if (d.view && !error) return chooseView(d.view)
  if (d.goto) return $('#check-' + d.goto).scrollIntoView({ block: 'center' })
  if (d.trial !== undefined) {
    const r = rows[+d.trial]
    change({
      ...c,
      jaw: r.jaw,
      part: { ...c.part, x: r.x, z: r.z, yaw: r.yaw },
    })
    return $('.hero').scrollIntoView({ block: 'start' })
  }
  if (d.res)
    return change({
      ...c,
      camera: { ...c.camera, width: +d.res, height: (+d.res * 9) / 16 },
    })
  if (d.choice) {
    const next = structuredClone(c)
    set(
      next,
      d.choice,
      d.choice === 'camera.enabled' ? d.value === 'true' : d.value,
    )
    change(next)
  }
})
document.addEventListener('change', (e) => {
  const el = e.target
  if (el.id === 'example') return reset(el.value)
  if (!el.closest('#fields')) return
  if (el.id === 'torqueUnit') {
    unit = el.value
    fields()
    if (error) update()
    return
  }
  if (el.tagName === 'SELECT' && el.dataset.config) {
    const next = structuredClone(c)
    set(next, el.dataset.config, el.value)
    change(next)
  } else if (el.matches('input[data-config]')) {
    clearTimeout(pending)
    applyInputs()
  }
})
document.addEventListener('input', (e) => {
  if (e.target.matches('#fields input[data-config]')) {
    clearTimeout(pending)
    stop()
    pending = setTimeout(applyInputs, 180)
  }
})
shell()

if (query.get('demo') === 'scan') {
  dispatch('scan')
  $('#sc-demo').click()
} else if (query.get('demo') === 'bench') {
  $('#bench details').open = true
  $('#bench').scrollIntoView({ block: 'start' })
} else if (query.get('demo') === 'measure') {
  navigateTab('camera')
  dispatch('cal')
  $('#cal-demo').click()
} else if (query.get('search') === '1') finder.start(c)
