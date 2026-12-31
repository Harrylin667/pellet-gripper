import {
  createElement,
  Box,
  Play,
  Pause,
  ArrowUpRight,
  ArrowRight,
  RotateCcw,
  Plus,
  Minus,
  Expand,
  Shrink,
  Layers,
  Download,
  Eye,
  EyeOff,
  ChevronLeft,
  ChevronRight,
  X,
  MousePointer2,
  Move3d,
  Scan,
  Camera,
  ExternalLink,
  Languages,
  Axis3d,
  BookOpen,
  Info,
  FileDown,
  Video,
  Orbit,
  CirclePlay,
} from 'lucide'
import { parseTrial } from './payload.js'
import { modularLab } from './modular.js'
import { productTour, tourButton } from './tour.js'
import { loadAsset } from './assets.js'
import { planViewer } from './plan.js'
import { viewer } from './viewer.js'
import {
  baseline,
  variants,
  evaluate,
  opening,
} from '../../Engineering/model.mjs'
const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)]
const icon = (s, size = 18) =>
  createElement(s, {
    width: size,
    height: size,
    'stroke-width': 1.75,
    'aria-hidden': true,
  }).outerHTML
const state = {
  lang: new URLSearchParams(location.search).get('lang') === 'zh' ? 'zh' : 'en',
  page: 'home',
  angle: 32,
  exp: false,
  variant: 0,
  p: { ...baseline },
  play: false,
  frame: 0,
  hidden: [],
  view: 'iso',
}
const t = (en, cn) => (state.lang === 'zh' ? cn : en)
const pages = [
  'home',
  'modular',
  'assembly',
  'analysis',
  'design',
  'lab',
  'notes',
]
let r = assets.replay,
  runs = [r],
  active = 0
const scenarios = () => [...new Set(runs.map((d) => scenario(d.config)))]
function scenario(c) {
  if (c.design === 'custom') return t('Custom #', '自定义 #') + c.trial
  if (c.hz === 8000) return '8 kHz'
  if (c.design === 'fast')
    return t('Fast · guard ', '快速 · 挡板 ') + c.guard + ' mm'
  if (c.design === 'friction-gap')
    return 'μ ' + c.friction + ' · ' + c.gap + ' mm'
  if (c.design === 'inset') return t('3 mm setback', '挡板退让 3 mm')
  if (c.design === 'no-guard') return t('No end guards', '移除端挡板')
  if (c.design === 'wide-gap') return t('6.6 mm slot', '6.6 mm 缝宽')
  return c.design + ' · ' + names()[+c.design.slice(1) - 1]
}
let archive = 'idle'
const presets = ['V1', 'no-guard', 'wide-gap']
function presetIndex(design) {
  return runs.findIndex(
    ({ config: c }) =>
      c.design === design && c.hz === 4000 && c.seed === r.config.seed,
  )
}
function comparisons() {
  if (archive !== 'ready')
    return (
      '<p role="status">' +
      (archive === 'limited'
        ? t(
            'Only the baseline replay is available. Check the archive files or use a browser with gzip support.',
            '当前仅可回放基准实验。请检查归档文件或使用支持 gzip 的新版浏览器。',
          )
        : t('Loading recorded trials…', '正在载入实验记录…')) +
      '</p>'
    )
  if (presets.some((design) => presetIndex(design) < 0)) return ''
  return `<div class="presets" role="group" aria-label="${t('Compare the same seed', '同一种子对照')}">${presets
    .map((design, n) => {
      const selected = presetIndex(design) === active
      return `<button data-act="preset:${n}" aria-pressed="${selected}">${t(['Baseline', 'No end guards', 'Wider slot'], ['基准版', '去端挡板', '加宽缝隙'])[n]}</button>`
    })
    .join('')}</div>`
}
function runOptions() {
  let name = scenario(r.config)
  return (
    '<div class="options">' +
    comparisons() +
    '<div class="selectors"><select aria-label="' +
    t('Scenario', '场景') +
    '" id="scenario">' +
    scenarios()
      .map(
        (d, i) =>
          '<option value="' +
          i +
          '" ' +
          (d === name ? 'selected' : '') +
          '>' +
          d +
          '</option>',
      )
      .join('') +
    '</select><select aria-label="' +
    t('Seed', '随机种子') +
    '" id="seed">' +
    runs
      .map((d, i) =>
        scenario(d.config) === name
          ? '<option value="' +
            i +
            '" ' +
            (i === active ? 'selected' : '') +
            '>' +
            t('Seed ', '种子 ') +
            d.config.seed +
            '</option>'
          : '',
      )
      .join('') +
    '</select></div></div>'
  )
}
function changeTrial(i, preserveTime = false) {
  const seconds = state.frame * r.dt
  const wasAtEnd = state.frame === r.events.end
  active = i
  assets.active = r = runs[i]
  state.play = false
  // Compare the same instant, or the settled result for trials of different lengths.
  state.frame = preserveTime
    ? wasAtEnd
      ? r.events.end
      : Math.min(r.events.end, Math.round(seconds / r.dt))
    : r.events.pickup
  v?.model({ ...baseline, ...r.config })
  refresh()
  v?.pose(0, 0, state.frame)
}
document.addEventListener('change', (e) => {
  if (e.target.id === 'scenario') {
    let name = scenarios()[+e.target.value]
    let matching = (d) => scenario(d.config) === name
    let index = runs.findIndex(
      (d) => matching(d) && d.config.seed === r.config.seed,
    )
    changeTrial(index < 0 ? runs.findIndex(matching) : index, true)
    $('#scenario').focus({ preventScroll: true })
  }
  if (e.target.id === 'seed') {
    changeTrial(+e.target.value, true)
    $('#seed').focus({ preventScroll: true })
  }
})
async function unpack() {
  if (archive !== 'idle') return
  archive = 'loading'
  try {
    if (!window.DecompressionStream) throw Error('Missing gzip support')
    const packed = await loadAsset('packed')
    const bytes = Uint8Array.from(atob(packed), (c) => c.charCodeAt(0))
    const stream = new Blob([bytes])
      .stream()
      .pipeThrough(new DecompressionStream('gzip'))
    const built = await new Response(stream).json()
    if (!built?.length) throw Error('Empty experiment archive')
    runs = built.concat(runs.filter((x) => x.config.design === 'custom'))
    active = Math.max(0, runs.indexOf(r))
    archive = 'ready'
  } catch (err) {
    console.warn('Baseline only', err)
    archive = 'limited'
  }
  if (state.page === 'lab') $('.options').outerHTML = runOptions()
}
const pct = (x) => (x == null ? '—' : (100 * x).toFixed(1) + '%')
const fmt = (n, d = 1) => n.toFixed(d)
const partNames = () =>
  t(
    [
      'Carrier plate',
      'Micro servo',
      'Gear pair',
      'Swing arms',
      'Fasteners',
      'Scoop jaws',
    ],
    ['安装支架', '微型舵机', '同步齿轮', '摇臂', '紧固件', '双铲斗'],
  )
const partInfo = () =>
  t(
    [
      'Fixed frame · 20 mm pivot pitch',
      'Rotary input · assumed 1:1 drive',
      'Equal ratio · opposite rotation',
      'Rigid motion · no sliding joint',
      'Schematic bolts and spacers',
      'Printed floors, outer walls and guards',
    ],
    [
      '固定基架 · 假设轴距 20 mm',
      '旋转输入 · 假设直驱',
      '等齿数 · 反向同步',
      '刚性转动 · 未设滑移副',
      '螺栓及垫片示意',
      '打印底板、外壁及挡板',
    ],
  )
const names = () =>
  t(
    ['Baseline', 'Taller guards', 'Wider scoops', 'Longer scoops'],
    ['基准复原', '加高挡板', '加宽铲斗', '加长铲斗'],
  )
const labels = () =>
  t(
    [
      'Overview',
      'Modular V2.2',
      'Assembly',
      'Analysis',
      'Designs',
      'Experiments',
      'Notes',
    ],
    [
      '概览',
      '模块 V2.2',
      '机械装配',
      '工程分析',
      '设计对比',
      '模拟实验',
      '项目说明',
    ],
  )
const photoNames = () =>
  t(
    [
      'Open above the pellet bed',
      'Closed during transfer',
      'Meshing gears and swing arms',
      'Printed scoop halves',
      'Course test rig',
      'Servo and rail carriage',
      'Carriage from the side',
    ],
    [
      '张开状态',
      '闭合搬运',
      '啮合齿轮与摇臂',
      '打印铲斗',
      '课程试验台',
      '舵机与导轨滑台',
      '滑台侧视',
    ],
  )
const openTour = productTour(t, photoNames, assets.photos)
const tag = (s) => `<div class="tag">${s}</div>`
const btn = (action, contents, cls = '', title = '') =>
  `<button data-act="${action}" class="${cls}" ${title ? 'aria-label="' + title + '" title="' + title + '"' : ''}>${contents}</button>`
const photo = (i, label, cls = '') =>
  btn(
    'photo:' + i,
    `<img loading="lazy" decoding="async" alt="${photoNames()[i]}" src="${assets.photos[i]}"><span>${label}${icon(Expand, 15)}</span>`,
    'photo ' + cls,
  )
const video = () =>
  btn('movie', t('Watch the test', '观看实测') + icon(CirclePlay, 20), 'watch')
const download = (file, name) => {
  let a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
$('#app').innerHTML =
  `<header></header><main><section id="workspace"><aside></aside><div id="stage"><div id="viewport"></div><div id="toolbar"></div><div id="tip"></div><div id="scrub"></div></div></section><div id="below"></div></main><footer></footer>`
let v,
  progress = 0,
  explode = 0,
  selectedPhoto = 0
try {
  if (new URLSearchParams(location.search).get('view') === 'plan')
    v = planViewer($('#viewport'), t)
  else
    v = viewer($('#viewport'), (i, x, y) => {
      let tip = $('#tip')
      tip.hidden = i < 0
      if (i < 0) return
      tip.innerHTML = `<strong>0${i + 1} · ${partNames()[i]}</strong><small>${partInfo()[i]}</small>`
      tip.style.left =
        Math.max(4, Math.min(x + 15, $('#viewport').clientWidth - 246)) + 'px'
      tip.style.top = Math.min(y + 15, $('#viewport').clientHeight - 100) + 'px'
    })
} catch (err) {
  console.warn('3D unavailable', err)
  v = planViewer($('#viewport'), t)
}
let lab2,
  moduleError = false,
  modulePending = false,
  routeId = 0
async function openModular() {
  const id = ++routeId
  const { grams } = parseTrial(location.hash)
  moduleError = false
  modulePending = !assets.modular || (grams && !assets['payload' + grams])
  if (modulePending) {
    refresh()
    try {
      await Promise.all([
        loadAsset('modular'),
        grams && loadAsset('payload' + grams),
      ])
    } catch {
      if (id === routeId && state.page === 'modular') {
        modulePending = false
        moduleError = true
        refresh()
      }
      return
    }
    if (id !== routeId || state.page !== 'modular') return
    modulePending = false
  }
  lab2 ??= modularLab({ v, t, btn, icon, download, baseline })
  lab2.enter()
  refresh()
}
function modularPlaceholder() {
  const message = moduleError
    ? t(
        'Check your connection or extract the complete offline ZIP.',
        '请检查网络，或完整解压离线 ZIP 后重试。',
      )
    : t('Loading the grasp experiments…', '正在加载夹持实验…')
  $('aside').innerHTML =
    `<h1>${t('Modular gripper', '模块化夹爪')}</h1><p role="status">${message}</p>`
  if (moduleError) {
    const retry = document.createElement('button')
    retry.className = 'load-jump'
    retry.textContent = t('Retry', '重试')
    retry.onclick = openModular
    $('aside').append(retry)
  }
  for (const s of ['#below', '#toolbar', '#scrub']) $(s).replaceChildren()
  $('#viewport').style.visibility = 'hidden'
}
function header() {
  $('header').innerHTML =
    `<div class="bar">${btn('page:home', `<svg viewBox="0 0 40 40" fill="none" width="36" height="36"><path d="M5 8L17 15V23L5 31V23L11 19L5 16Z M35 8L23 15V23L35 31V23L29 19L35 16Z" fill="currentColor"/><circle cx="20" cy="7" r="4" fill="#fb5b21"/></svg>Lixun Lin`, 'brand')}<nav>${pages.map((p, i) => btn('page:' + p, '<span class="wide">' + labels()[i] + '</span><span class="compact">' + t(['Home', 'V2', 'Parts', 'Analysis', 'Designs', 'Lab', 'Notes'], ['概览', 'V2', '装配', '分析', '设计', '实验', '说明'])[i] + '</span>', state.page === p ? 'active' : '', labels()[i])).join('')}</nav><div class="end">${btn('lang', icon(Languages, 17) + t('中文', 'EN'))}<a class="repo" href="https://github.com/Harrylin667/pellet-gripper/tree/feature/modular-v2" target="_blank" rel="noopener">GitHub ${icon(ArrowUpRight, 16)}</a></div></div>`
  const nav = $('nav')
  nav.setAttribute('aria-label', t('Project pages', '项目导航'))
  const current = $('nav .active')
  current.setAttribute('aria-current', 'page')
  const centerActive = () => {
    const tab = current.getBoundingClientRect()
    const frame = nav.getBoundingClientRect()
    nav.scrollLeft += tab.left - frame.left + (tab.width - frame.width) / 2
  }
  centerActive()
  $('footer').innerHTML =
    `<strong>Lixun Lin</strong><span>PolyU · ISE2117</span><span>${t('Parametric reconstruction', '参数化复原')} · Studio 01</span>`
}

function home() {
  return `<h1>${t('Pellet Gripper', '双铲式夹爪')}</h1>
  <p>${t('Two scoops, driven by a single servo.', '一只舵机，带动双铲收拢小球。')}</p>
  <div class="actions"><a class="primary" href="system.html?lang=${state.lang}">${t('Open Grip Lab V3.2', '打开夹爪测试台 V3.2')}</a>${video()}</div>`
}

// A nominal cross-section from the model. The image is a diagram, not a measurement.
function gapFigure() {
  const { gap, diameter } = baseline
  const r = 72,
    half = (r * gap) / diameter,
    cy = 153 - Math.sqrt(r * r - half * half)
  return `<svg class="section-view" viewBox="0 0 500 285" role="img" aria-label="${t('Model at closure, a ' + diameter + ' mm pellet spans a ' + gap + ' mm slot', '模型闭合剖面，直径 ' + diameter + ' mm 的球跨在 ' + gap + ' mm 的缝上')}">
    <defs>
      <radialGradient id="bead" cx="31%" cy="23%" r="78%"><stop stop-color="#ffe1aa"/><stop offset=".23" stop-color="#ff9935"/><stop offset=".68" stop-color="#fd5e14"/><stop offset="1" stop-color="#bc330c"/></radialGradient>
      <linearGradient id="alloy" x2="0" y2="1"><stop stop-color="#9299a4"/><stop offset=".1" stop-color="#636b75"/><stop offset="1" stop-color="#30363f"/></linearGradient>
    </defs>
    <circle cx="250" cy="${cy}" r="${r}" fill="url(#bead)"/>
    <path d="M0 153H${250 - half}v32H0 M500 153H${250 + half}v32H500" fill="url(#alloy)"/>
    <path d="M${250 - half} 192v38m${2 * half} 0v-38m0 28H${250 - half}" stroke="#717178" stroke-width="1.6" fill="none"/>
    <g text-anchor="middle" font-size="17" font-weight="570"><text x="250" y="${cy + 6}" fill="#3b1606">Ø ${diameter} mm</text><text x="250" y="250" fill="currentColor">${gap} mm</text></g>
  </svg>`
}
function evidence() {
  return `<section class="field">
    <div class="field-intro">
      <div><div class="overline">${t('Physical test · PolyU ISE2117', '实物测试 · 香港理工大学 ISE2117')}</div>
      <h2>${t('57 pellets.<br><span>One pickup.</span>', '一次抓起<span> 57 颗。</span>')}</h2></div>
      <div><p>${t('I designed the scoops in SolidWorks, 3D-printed the parts and assembled the gripper. On the course rig, the gripper lifted 57 pellets in one trial. The final delivery count was not recorded.', '我用 SolidWorks 设计双铲，完成 3D 打印和夹爪装配。在课程试验台的一次测试中，夹爪提起了 57 颗小球。那次没有记录最终送达的数量。')}</p>
      ${btn('movie', t('Watch the prototype', '看实物动作') + icon(CirclePlay, 20), 'watch')}</div>
    </div>
    <div class="pair">${photo(0, t('Open', '张开'))}${photo(1, t('Closed', '闭合'))}</div>
  </section>
  <section class="details">
    <h2>${t('How the scoops hold on.', '双铲怎样留住小球？')}</h2>
    <div class="pair">
      <article>
        ${gapFigure()}
        <div class="caption"><h3>${t('A gap by design.', '特意留出的一条缝。')}</h3>
        <p>${t('I left a slot slightly narrower than a pellet so the edges could close without pinching it or letting it fall through. The dimensions shown are model assumptions. Wedging still needs testing.', '闭合后，缝宽略小于球径，给小球留出避让空间，减少夹卡和漏球。图中尺寸是模型假设，实际卡滞风险还需测试。')}</p>
        ${btn('page:analysis', t('Adjust the clearance', '调节缝宽') + icon(ChevronRight, 17), 'watch')}</div>
      </article>
      <article>
        ${photo(3, t('Printed scoops', '打印铲斗'))}
        <div class="caption"><h3>${t('Guards at the edges.', '用挡板减少溅出。')}</h3>
        <p>${t('The raised edges help keep pellets inside as the gripper moves. In the simulation, remove the end guards and watch where the first pellets roll out.', '抬高的边缘有助于减少搬运时的飞溅和滚落。在仿真里取下端挡板，看看小球最先从哪里滚出去。')}</p>
        ${btn('page:lab', t('Compare simulations', '对比仿真') + icon(ChevronRight, 17), 'watch')}</div>
      </article>
    </div>
  </section>`
}
const getControl = (key, en, cn, min, max, step, unit = 'mm') =>
  `<label>${t(en, cn)}<output id="o-${key}">${state.p[key]} ${unit}</output><input type="range" data-p="${key}" min="${min}" max="${max}" step="${step}" value="${state.p[key]}"></label>`
const intro = (num, title, desc) => `${tag(num)}<h2>${title}</h2><p>${desc}</p>`
function panel() {
  const a = state.page
  if (a === 'home') return home()
  if (a === 'assembly')
    return (
      intro(
        '01 / ' + t('Reconstruction', '结构复原'),
        t('Assembly', '机械装配'),
        t(
          'Inspect the six groups. Select a name to highlight it or use the eye to hide it.',
          '点选名称高亮零件，点击眼睛控制显隐。',
        ),
      ) +
      `<div class="list">${partNames()
        .map(
          (name, i) =>
            `<div>${btn('part:' + i, '<small>0' + (i + 1) + '</small>' + name)}${btn('hide:' + i, icon(state.hidden.includes(i) ? EyeOff : Eye, 16), '', t('Toggle ', '切换') + name)}</div>`,
        )
        .join(
          '',
        )}</div><div class="actions">${btn('explode', icon(Layers) + t(state.exp ? 'Assemble' : 'Explode', state.exp ? '装配' : '爆炸图'), 'primary')}${btn('glb', icon(Download) + 'GLB', 'secondary')}</div><div id="partInfo"></div>`
    )
  if (a === 'analysis')
    return (
      intro(
        '02 / ' + t('Kinematics', '运动学'),
        t('Clearance', '闭合间隙'),
        t(
          'Adjust the assumed dimensions. The model and plots update together.',
          '调整假设尺寸，模型与曲线同步更新。',
        ),
      ) +
      getControl('gap', 'Closed slot', '闭合缝宽', 2, 8, 0.1) +
      getControl('diameter', 'Pellet diameter', '球径', 4, 9, 0.1) +
      getControl('tolerance', 'Slot tolerance ±', '缝宽公差 ±', 0, 1, 0.05) +
      getControl('ballTol', 'Ball tolerance ±', '球径公差 ±', 0, 0.5, 0.05) +
      `<div id="margin"></div>${btn('reset', icon(RotateCcw, 15) + t('Reset inputs', '恢复默认'), 'text')}`
    )
  if (a === 'design')
    return (
      intro(
        '03 / ' + t('Proposals', '未验证方案'),
        t('Design study', '设计比较'),
        t(
          'V1 models the original scoop. V2–V4 here are scoop variants. For swappable fingers, open Modular V2.2.',
          '这里的 V1–V4 都是双铲方案。可换夹指请见「模块 V2.2」。',
        ),
      ) +
      `<div class="choices">${names()
        .map((n, i) =>
          btn(
            'design:' + i,
            'V' + (i + 1) + ' · ' + n,
            state.variant === i ? 'chosen' : '',
          ),
        )
        .join('')}</div>` +
      getControl('guard', 'Guard height', '挡板高度', 2, 16, 0.5) +
      getControl('width', 'Half-scoop width', '单侧宽度', 12, 24, 0.5) +
      getControl('length', 'Scoop length', '铲斗长度', 36, 72, 0.5) +
      `<div id="estimate"></div>${btn('save', icon(Download) + t('Save parameters', '保存参数'), 'text')}`
    )
  if (a === 'lab')
    return (
      intro(
        '04 / MuJoCo',
        t('Pellet transfer', '小球搬运实验'),
        t(
          'Keep the seed fixed and switch designs at the same moment.',
          '固定种子切换方案，对比同一时刻的小球位置。',
        ),
      ) +
      `${runOptions()}<div id="phase"></div><div id="counts"></div><div class="actions">${btn('replay', icon(Play) + t('Play', '播放'), 'primary')}${btn('csv', icon(Download) + 'CSV', 'secondary')}</div><p>${t('Half-speed replay. The design sliders do not change recorded trials.', '按所选实验条件半速回放。设计滑块不会改变已记录的轨迹。')}</p>`
    )
  return (
    intro(
      '05 / ' + t('Documentation', '项目说明'),
      t('Build notes', '项目记录'),
      t(
        'Seven photographs and one test video establish the physical reference. The reconstruction uses assumed dimensions.',
        '七张照片和一段试验视频构成实物依据。复原尺寸均为假设。',
      ),
    ) +
    `<div class="actions">${video()}${btn('save', icon(FileDown) + 'JSON', 'secondary')}</div><p>${t('Inspect the original hardware, model assumptions and reproducibility instructions below.', '下方包含实物记录、建模假设和复现说明。')}</p>`
  )
}
// Jump to actual solver events, including custom and shorter runs.
function checkpoints() {
  const { pickup, arrive, release, end } = r.events
  const times = [0, pickup, arrive, release, end]
  const names = t(
    ['Start', 'Lift', 'Arrival', 'Release', 'Finish'],
    ['起点', '提起', '抵达', '释放', '落定'],
  )
  return `<div class="checkpoints" role="group" aria-label="${t('Jump to a moment', '跳到关键时刻')}">${times
    .map(
      (frame, i) =>
        `<button data-act="seek:${frame}"><span>${names[i]}</span><small>${(frame * r.dt).toFixed(2)} s</small></button>`,
    )
    .join('')}</div>`
}
function tools() {
  let lab = state.page === 'lab'
  $('#toolbar').innerHTML =
    `<div class="badge"><i></i>${v.plan && v.preview && state.page === 'home' ? t('Rendered preview', '渲染预览') : v.plan ? t(lab ? '2D replay' : '2D plan', lab ? '二维回放' : '二维俯视') : lab ? t('Physics replay', '仿真回放') : t('3D model', '三维模型')} <b>/</b> ${lab ? '' + (active + 1).toString().padStart(2, '0') : state.variant < 0 ? t('Custom', '自定义') : 'V' + (state.variant + 1)}</div>
 <div class="stack">${[
   [Expand, 'full', t('Expand', '全屏')],
   [Plus, 'in', t('Zoom in', '放大')],
   [Minus, 'out', t('Zoom out', '缩小')],
   [RotateCcw, 'fit', t('Reset view', '重置视图')],
   [Camera, 'snap', t('Save PNG', '导出 PNG')],
 ]
   .map(([i, k, l]) => btn(k, icon(i, 17), '', l))
   .join('')}</div>`
  $('#scrub').innerHTML =
    `<div class="transport">${btn('play', icon(state.play ? Pause : Play, 16), 'round', state.play ? t('Pause', '暂停') : t('Play', '播放'))}
 <label for="travel">${lab ? t('Time', '时间') : t('Angle', '角度')}</label><input id="travel" type="range" min="0" max="${lab ? r.frames.length - 1 : state.page === 'home' ? 32 : 35}" step="${lab || (v.preview && state.page === 'home') ? 1 : 0.1}" value="${lab ? state.frame : state.angle}"><output id="value"></output></div>
 <div class="views">${['iso', 'front', 'side', 'top', 'bottom'].map((s, i) => btn('view:' + s, t(['Iso', 'Front', 'Side', 'Top', 'Base'], ['轴测', '正面', '侧面', '俯视', '仰视'])[i], s === state.view ? 'chosen' : '')).join('')}</div>`
  if (state.page === 'home')
    $('#scrub').insertAdjacentHTML('beforeend', tourButton(t))
  if (lab) {
    $('#toolbar').insertAdjacentHTML(
      'beforeend',
      checkpoints() + '<div class="monitor"></div>',
    )
    $('#travel').setAttribute(
      'aria-label',
      t(
        'Simulation time, arrow keys move one frame',
        '仿真时间，方向键逐帧调整',
      ),
    )
  }
  $('#viewport canvas')?.setAttribute(
    'aria-label',
    lab
      ? t('Simulated transfer', '仿真搬运')
      : t('Interactive gripper model', '可交互夹爪模型'),
  )
  if (v.plan) {
    $('.views').remove()
    if (state.page === 'assembly') {
      $('[data-act="glb"]').parentElement.innerHTML =
        '<p>' +
        t(
          '2D plan view. For orbit, exploded views and GLB export, open in a WebGL 2 browser.',
          '二维俯视模式。旋转、爆炸图和 GLB 导出需使用支持 WebGL 2 的浏览器。',
        ) +
        '</p>'
    }
  }
}
function metrics(list) {
  return (
    '<div class="metrics">' +
    list
      .map(
        ([name, val, unit]) =>
          `<div><small>${name}</small><strong>${val} <sub>${unit || ''}</sub></strong></div>`,
      )
      .join('') +
    '</div>'
  )
}
function chart(title, unit, fn, min, max, point, suffix) {
  const x = (a) => 35 + (300 * (a - min)) / (max - min),
    peak =
      Math.max(
        ...Array.from({ length: 81 }, (_, i) =>
          fn(min + ((max - min) * i) / 80),
        ),
      ) * 1.15
  const y = (n) => 156 - (130 * n) / peak
  const points = Array.from(
    { length: 81 },
    (_, i) => min + ((max - min) * i) / 80,
  )
    .map((a) => x(a) + ',' + y(fn(a)))
    .join(' ')
  return `<article><h3>${title} <span>${unit}</span></h3><svg viewBox="0 0 360 186" role="img" aria-label="${title}">${[0, 0.25, 0.5, 0.75, 1].map((n) => `<line x1="35" x2="335" y1="${y(n * peak)}" y2="${y(n * peak)}" stroke="#d4d9df"/><text x="29" y="${y(n * peak) + 4}" text-anchor="end">${fmt(n * peak, peak < 10 ? 2 : 0)}</text><text x="${35 + 300 * n}" y="178" text-anchor="middle">${+(min + (max - min) * n).toFixed(1)}${suffix}</text>`).join('')}<polyline points="${points}" stroke="#ef5821" stroke-width="2.5" fill="none"/><circle cx="${x(point)}" cy="${y(fn(point))}" r="5" fill="#19232c" stroke="white" stroke-width="2"/></svg></article>`
}
function dynamic() {
  const { p, angle: a, page } = state,
    k = evaluate(p, a),
    m = k.margin
  $('#value').textContent =
    page === 'lab'
      ? fmt(state.frame * r.dt, 2) + ' s'
      : fmt(a, v.preview && page === 'home' ? 0 : 1) + '°'
  $('#travel').value = page === 'lab' ? state.frame : a
  for (let e of all('input[type=range]'))
    e.style.setProperty(
      '--fill',
      (100 * (+e.value - e.min)) / (e.max - e.min) + '%',
    )
  if (page === 'lab') {
    let f = state.frame,
      e = r.events,
      res = r.result
    const phase =
      f === e.arrive
        ? t('Arrival', '抵达')
        : f === 0
          ? t('Start', '起点')
          : t(
              [
                'Settle',
                'Open',
                'Lower',
                'Close',
                'Lift',
                'Transfer',
                'Release',
                'At rest',
              ],
              ['静置', '张开', '下降', '合拢', '提起', '搬运', '释放', '落定'],
            )[
              [
                e.settle,
                e.open,
                e.lower,
                e.close,
                e.pickup,
                e.arrive,
                e.release,
                e.end,
              ].findIndex((n) => f <= n)
            ]
    $('#phase').textContent =
      phase +
      ' · ' +
      fmt(r.frames[f].angle) +
      '°' +
      (v.plan ? '   /   Y ' + fmt(r.frames[f].y) + ' mm' : '')
    const pickup = f >= e.pickup ? res.pickup : '—',
      lost = f >= e.arrive ? res.lost : '—',
      delivered = f >= e.end ? res.delivered : '—'
    $('#travel').setAttribute(
      'aria-valuetext',
      phase + ' · ' + $('#value').textContent,
    )
    const nextCounts = [pickup, lost, delivered].join('/')
    if ($('#counts').dataset.totals !== nextCounts) {
      $('#counts').dataset.totals = nextCounts
      $('#counts').innerHTML = metrics([
        [t('Lifted', '提起'), pickup],
        [t('Lost in transit', '途中掉落'), lost],
        [t('Delivered', '交付'), delivered],
      ])
    }
    const monitor = $('.monitor')
    if (monitor.dataset.status !== phase + nextCounts) {
      monitor.dataset.status = phase + nextCounts
      monitor.innerHTML = `<b>${phase}</b><span>${t('Lifted', '抓起')} <strong>${pickup}</strong></span><span>${t('Lost', '掉落')} <strong>${lost}</strong></span><span>${t('Delivered', '交付')} <strong>${delivered}</strong></span>`
    }
    for (const b of all('.checkpoints button')) {
      const on = b.dataset.act === 'seek:' + f
      if (on !== b.hasAttribute('aria-current')) {
        if (on) b.setAttribute('aria-current', 'step')
        else b.removeAttribute('aria-current')
      }
    }
  }
  if (page === 'analysis') {
    const half = p.gap * 9,
      radius = p.diameter * 9,
      rests = half < radius
    const height = rests ? Math.sqrt(radius ** 2 - half ** 2) : 0
    $('#diagram').innerHTML =
      `<div><h3>${t('Can a pellet pass through?', '球能从中缝通过吗？')}</h3>
 <p>${t('The section shows nominal sizes at closure. The margin above subtracts both tolerances. As the gap approaches the diameter, the pellet settles deeper between the edges. A slot that retains a rigid sphere may still wedge it.', '剖面按名义尺寸绘制。上方的最坏情形余量已扣除两项公差。缝宽越接近球径，球在两侧铲边之间落得越深。即使刚球漏不出去，也仍可能卡在边缘。')}</p>
 <code>${t('Margin', '余量')} = (${p.diameter} − ${p.ballTol}) − (${p.gap} + ${p.tolerance}) = ${fmt(m, 2)} mm</code></div>
 <svg viewBox="0 0 440 245" role="img" aria-label="${t('Closed cross-section', '闭合剖面')}">
 <rect width="440" height="245" rx="12" fill="#f5f6f7"/>
 <path d="M25 170H${220 - half}v22H25z M415 170H${220 + half}v22H415z" fill="#495365"/>
 <circle cx="220" cy="${170 - height}" r="${radius}" fill="#fb6127"/>
 <path d="M220 10V235" stroke="#19232c" stroke-dasharray="4 5"/>
 <text x="220" y="${175 - height}" fill="white" text-anchor="middle" font-size="12" font-weight="650">Ø ${p.diameter}</text>
 <path d="M${220 - half} 197V216m0 -8h${2 * half}m0 -11v19" fill="none" stroke="#19232c"/>
 <text x="220" y="232" text-anchor="middle" font-size="13">${p.gap} mm</text>
 <text x="18" y="26" font-size="12" fill="#53616f">${rests ? t('Supported', '可托住') : t('No margin', '无余量')}</text></svg>`

    $('#margin').innerHTML =
      `<div class="notice ${m <= 0 ? 'warn' : ''}"><strong>${fmt(m, 2)} mm</strong> ${t('worst-case margin', '最坏情形余量')}<small>${m > 0 ? t('Rigid sphere retained at rest. Wedging remains possible.', '静态刚球无法穿过，仍可能楔紧。') : t('Leakage possible at the tolerance limit.', '公差极限下存在漏球风险。')}</small></div>`
    $('#numbers').innerHTML = metrics([
      [t('Rear gap', '后端间距'), fmt(k.rear), 'mm'],
      [t('Mid-gap', '中部间距'), fmt(k.mid), 'mm'],
      [t('Tip gap', '前端间距'), fmt(k.front), 'mm'],
      [t('Travel / jaw', '单侧横移'), fmt(k.travel), 'mm'],
      [t('Gap speed', '间距变化率'), fmt(k.speed), 'mm/s'],
      [t('Force / jaw', '单侧等效力'), fmt(k.force, 2), 'N'],
      [t('Torque for 1 N', '1 N 所需扭矩'), fmt(k.required, 3), 'N·m'],
      [t('Force ratio¹', '力比¹'), fmt(k.ratio, 3)],
    ])
    $('#curves').innerHTML =
      chart(
        t('Angle × mid-gap', '角度与中部间距'),
        'mm',
        (a) => opening(p, a),
        0,
        35,
        a,
        '°',
      ) +
      chart(
        t('Angle × force per jaw', '角度与单侧力'),
        'N',
        (a) => evaluate(p, a).force,
        0,
        35,
        a,
        '°',
      )
  }
  if (page === 'design') {
    $('#estimate').innerHTML = metrics([
      [t('Solid pair', '实体体积'), fmt(k.material / 1000), 'cm³'],
      [t('Fill proxy', '容积估算'), Math.floor(k.capacity), t('BBs', '颗')],
      [t('Payload proxy', '球重估算'), fmt(k.load), 'g'],
    ])
    $('#curves').innerHTML =
      chart(
        t('Length × tip gap at 35°', '长度与 35° 前端开口'),
        'mm',
        (l) => opening(p, 35, 12 + l),
        36,
        72,
        p.length,
        '',
      ) +
      chart(
        t('Guard height × fill proxy', '挡板高度与容积估算'),
        t('BBs', '颗'),
        (guard) => evaluate({ ...p, guard }, 0).capacity,
        2,
        16,
        p.guard,
        '',
      )
  }
}

import { trialEditor, bindTrial } from './trial.js'
import { sections } from './sections.js'
function refresh() {
  const a = state.page
  document.documentElement.lang = t('en', 'zh-CN')
  document.body.dataset.page = a
  document.title =
    a === 'home'
      ? t('Pellet Gripper · Lixun Lin', '双铲式夹爪 · Lixun Lin')
      : labels()[pages.indexOf(a)] + ' · Pellet Gripper'
  document.body.classList.toggle('plan-mode', !!v.plan)
  $('#tip').hidden = true
  header()
  $('#viewport').style.visibility = ''
  if (a === 'modular') {
    if (!lab2 || modulePending || moduleError) return modularPlaceholder()
    lab2.refresh()
    return
  }
  $('aside').innerHTML = panel()
  $('#below').innerHTML =
    a === 'home'
      ? evidence()
      : sections({
          state,
          t,
          photo,
          photoNames,
          btn,
          icon,
          Download,
          tag,
          metrics,
          fmt,
          pct,
          names,
          getControl,
          baseline,
          variants,
          evaluate,
        })
  if (a === 'lab') {
    unpack()
    $('#below').insertAdjacentHTML('beforeend', trialEditor(t, r.config))
    bindTrial(t, (result) => {
      result.config.trial =
        runs.filter((x) => x.config.design === 'custom').length + 1
      runs.push(result)
      changeTrial(runs.length - 1)
      window.scrollTo(0, 0)
    })
  }
  tools()
  dynamic()
}
function enter(a) {
  state.page = a
  state.hidden = []
  state.exp = false
  explode = 0
  state.view = 'iso'
  state.play = false
  state.frame = 0
  lab2?.stop()
  if (a === 'modular') {
    openModular()
    window.scrollTo(0, 0)
    return
  }
  if (['home', 'notes'].includes(a)) {
    state.p = { ...baseline }
    state.angle = 32
    state.variant = 0
  }
  if (a === 'analysis' || a === 'design') state.angle = 0
  if (a === 'lab') state.frame = r.events.pickup
  v?.pose(0, 0, 0)
  v?.enter(a, state.p, [])
  refresh()
  v?.pose(state.angle, 0, state.frame)
  v?.render()
  window.scrollTo(0, 0)
}
function setDesign(i) {
  state.p = { ...baseline, ...variants[i] }
  state.variant = i
  state.angle = 0
  state.play = false
  state.hidden = []
  v?.model(state.p)
  v?.visibility([])
  refresh()
  v?.pose(0, 0, 0)
}
function lightbox(i) {
  const d = $('#media')
  selectedPhoto = i
  d.innerHTML =
    btn('close', icon(X), 'close', t('Close', '关闭')) +
    (i < 0
      ? `<video src="${assets.movie}" controls playsinline autoplay muted poster="${assets.photos[7]}"></video><div>${t('Course test · muted, cropped footage', '课程试验 · 静音裁切片段')}</div>`
      : `<img src="${assets.photos[i]}" alt="${photoNames()[i]}"><div>${btn('prev', icon(ChevronLeft), '', t('Previous', '上一张'))}${i + 1} / 7　${photoNames()[i]}${btn('next', icon(ChevronRight), '', t('Next', '下一张'))}</div>`)
  if (!d.open) d.showModal()
}
$('#media').onclose = () => ($('#media').innerHTML = '')
$('#media').onclick = (e) => {
  if (e.target === $('#media')) $('#media').close()
}
function full() {
  let stage = $('#stage')
  stage.classList.toggle('full')
  let flag = stage.classList.contains('full')
  v?.fullscreen?.(flag)
  for (const s of ['header', 'aside', '#below', 'footer']) $(s).inert = flag
  document.body.style.overflow = flag ? 'hidden' : ''
  const control = $('[data-act="full"]')
  control.innerHTML = icon(flag ? Shrink : Expand)
  control.setAttribute(
    'aria-label',
    (control.title = flag
      ? t('Exit full screen', '退出全屏')
      : t('Expand', '全屏')),
  )
  control.focus({ preventScroll: true })
}
document.addEventListener('keydown', (e) => {
  if ($('#inspection').open) return
  if ($('#media').open && selectedPhoto >= 0 && e.key.startsWith('Arrow'))
    lightbox((selectedPhoto + (e.key === 'ArrowRight' ? 1 : 6)) % 7)
  else if (e.key === 'Escape' && $('.full')) full()
})
function play(enabled) {
  state.play = enabled
  if (state.page === 'lab') {
    if (enabled && state.frame === r.events.end) state.frame = 0
    progress = state.frame
    $('[data-act="replay"]').innerHTML =
      icon(enabled ? Pause : Play) +
      (enabled ? t('Pause', '暂停') : t('Play', '播放'))
  } else
    progress = Math.acos(state.angle / (state.page === 'home' ? 16 : 17.5) - 1)
  const control = $('[data-act="play"]')
  control.innerHTML = icon(enabled ? Pause : Play, 16)
  control.title = enabled ? t('Pause', '暂停') : t('Play', '播放')
  control.setAttribute('aria-label', control.title)
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-act]')
  if (!b) return
  const [key, param] = b.dataset.act.split(':'),
    i = +param
  switch (key) {
    case 'page':
      if (location.hash === '#' + param) enter(param)
      else location.hash = param
      break
    case 'lang':
      state.lang = t('zh', 'en')
      refresh()
      $('[data-act=lang]').focus({ preventScroll: true })
      v?.mark(-1)
      if (state.play) play(true)
      break
    case 'photo':
      lightbox(i)
      break
    case 'movie':
      lightbox(-1)
      break
    case 'prev':
      lightbox((selectedPhoto + 6) % 7)
      break
    case 'next':
      lightbox((selectedPhoto + 1) % 7)
      break
    case 'close':
      $('#media').close()
      break
    case 'in':
      v?.zoom(1.2)
      break
    case 'out':
      v?.zoom(1 / 1.2)
      break
    case 'full':
      full()
      break
    case 'fit':
    case 'view':
      state.view = param || 'iso'
      v?.fit(state.view)
      all('.views button').forEach((c) =>
        c.classList.toggle('chosen', c.dataset.act === 'view:' + state.view),
      )
      break
    case 'preset': {
      const index = presetIndex(presets[i])
      if (index >= 0) {
        changeTrial(index, true)
        $('[data-act="preset:' + i + '"]').focus({ preventScroll: true })
      }
      break
    }
    case 'inspect':
      if (state.play) play(false)
      openTour()
      break
    case 'seek':
      play(false)
      state.frame = i
      v?.pose(0, 0, i)
      dynamic()
      break
    case 'replay':
    case 'play':
      play(!state.play)
      break
    case 'explode':
      state.exp = !state.exp
      b.innerHTML =
        icon(Layers) +
        t(state.exp ? 'Assemble' : 'Explode', state.exp ? '装配' : '爆炸图')
      v?.fit(state.view)
      break
    case 'part': {
      let focus = b.classList.contains('chosen') ? -1 : i
      all('.list button').forEach((c) => c.classList.remove('chosen'))
      if (focus >= 0) b.classList.add('chosen')
      $('#partInfo').textContent = focus < 0 ? '' : partInfo()[i]
      v?.mark(focus)
      break
    }
    case 'hide':
      if (state.hidden.includes(i))
        state.hidden.splice(state.hidden.indexOf(i), 1)
      else state.hidden.push(i)
      v?.visibility(state.hidden)
      b.innerHTML = icon(state.hidden.includes(i) ? EyeOff : Eye, 16)
      break
    case 'reset':
      setDesign(0)
      break
    case 'design':
      setDesign(i)
      break
    case 'glb':
      if (v) {
        let glb = await v.glb()
        download(new Blob([glb], { type: 'model/gltf-binary' }), 'Gripper.glb')
      }
      break
    case 'snap': {
      let link = document.createElement('a')
      link.href = v.capture()
      link.download = 'Gripper.png'
      link.click()
      break
    }
    case 'csv':
    case 'controls':
      download(
        new Blob([assets[key]], { type: 'text/csv' }),
        key === 'csv' ? 'trials.csv' : 'checks.csv',
      )
      break
    case 'json':
    case 'save':
      download(
        new Blob(
          [
            JSON.stringify(
              key === 'json'
                ? r
                : {
                    units: 'mm, deg, N m, kg/m3, deg/s',
                    parameters: state.p,
                    angle: state.angle,
                  },
              null,
              2,
            ),
          ],
          { type: 'application/json' },
        ),
        key === 'json' ? 'replay.json' : 'gripper.json',
      )
      break
  }
})
document.addEventListener('input', (e) => {
  const s = e.target,
    n = +s.value
  if (s.id === 'travel') {
    play(false)
    if (state.page === 'lab') state.frame = n
    else state.angle = n
  } else if (s.dataset.p) {
    const key = s.dataset.p
    state.p[key] = n
    const out = $('#o-' + key)
    out.textContent = n + ' ' + out.textContent.split(' ').slice(1).join(' ')
    if (['width', 'length', 'guard', 'gap'].includes(key)) {
      state.variant = -1
      all('.choices button').forEach((el) => el.classList.remove('chosen'))
      $('.badge').innerHTML =
        '<i></i>' +
        (v.plan
          ? t('2D plan / Custom', '二维俯视 / 自定义')
          : t('3D model / Custom', '三维模型 / 自定义'))
      v?.model(state.p)
    }
  } else return
  dynamic()
  v?.pose(state.angle, explode, state.frame)
})
let prev = 0
function tick(now) {
  let dt = Math.min((now - prev) / 1000, 0.1)
  prev = now
  if (state.page === 'modular') lab2?.tick(dt)
  if (state.play) {
    if (state.page === 'lab') {
      progress += dt / (2 * r.dt)
      state.frame = Math.min(Math.floor(progress), r.events.end)
      if (state.frame === r.events.end) play(false)
    } else {
      progress += dt * 1.24
      state.angle =
        (state.page === 'home' ? 16 : 17.5) * (1 + Math.cos(progress))
    }
    dynamic()
  }
  const delta = +state.exp - explode
  if (state.play || delta || state.page === 'lab') {
    explode += Math.sign(delta) * Math.min(dt * 2, Math.abs(delta))
    if (Math.abs(delta) < 0.001) explode = +state.exp
    if (state.play || delta || state.frame !== lastFrame) {
      v?.pose(state.angle, explode, state.frame)
      lastFrame = state.frame
    }
  }
  v?.render()
  requestAnimationFrame(tick)
}
let lastFrame = -1
function route() {
  for (const dialog of all('dialog[open]')) dialog.close()
  if ($('.full')) full()
  const hash = location.hash.slice(1).split('/')[0]
  enter(pages.includes(hash) ? hash : 'home')
}
window.addEventListener('hashchange', route)
route()
requestAnimationFrame(tick)
