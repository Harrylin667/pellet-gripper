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
} from 'lucide'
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
  lang: 'en',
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
const pages = ['home', 'assembly', 'analysis', 'design', 'lab', 'notes']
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
function runOptions() {
  let name = scenario(r.config)
  return (
    '<div class="options"><select aria-label="Scenario" id="scenario">' +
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
    '</select><select aria-label="Seed" id="seed">' +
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
    '</select></div>'
  )
}
function changeTrial(i) {
  active = i
  assets.active = r = runs[i]
  state.play = false
  state.frame = r.events.pickup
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
    changeTrial(index < 0 ? runs.findIndex(matching) : index)
  }
  if (e.target.id === 'seed') changeTrial(+e.target.value)
})
async function unpack() {
  if (!assets.packed || !window.DecompressionStream) return
  const bytes = Uint8Array.from(atob(assets.packed), (c) => c.charCodeAt(0))
  const stream = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream('gzip'))
  const built = await new Response(stream).json()
  runs = built.concat(runs.filter((x) => x.config.design === 'custom'))
  active = Math.max(0, runs.indexOf(r))
  if (state.page === 'lab') $('.options').outerHTML = runOptions()
}
unpack().catch(console.warn)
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
    ['Overview', 'Assembly', 'Analysis', 'Designs', 'Experiments', 'Notes'],
    ['概览', '机械装配', '工程分析', '设计对比', '模拟实验', '项目说明'],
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
const tag = (s) => `<div class="tag">${s}</div>`
const btn = (action, contents, cls = '', title = '') =>
  `<button data-act="${action}" class="${cls}" ${title ? 'aria-label="' + title + '" title="' + title + '"' : ''}>${contents}</button>`
const photo = (i, label, cls = '') =>
  btn(
    'photo:' + i,
    `<img alt="${photoNames()[i]}" src="${assets.photos[i]}"><span>${label}${icon(Expand, 15)}</span>`,
    'photo ' + cls,
  )
const video = () =>
  btn('movie', icon(Play, 15) + t('Watch test', '实物视频'), 'secondary')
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
function header() {
  $('header').innerHTML =
    `<div class="bar">${btn('page:home', `<svg viewBox="0 0 40 40" fill="none" width="36" height="36"><path d="M5 8L17 15V23L5 31V23L11 19L5 16Z M35 8L23 15V23L35 31V23L29 19L35 16Z" fill="currentColor"/><circle cx="20" cy="7" r="4" fill="#fb5b21"/></svg>Lixun Lin`, 'brand')}<nav>${pages.map((p, i) => btn('page:' + p, labels()[i], state.page === p ? 'active' : '')).join('')}</nav><div class="end">${btn('lang', icon(Languages, 17) + t('中文', 'EN'))}<a class="repo" href="https://github.com/Harrylin667/pellet-gripper/tree/prototype/grip-lab" target="_blank" rel="noopener">GitHub ${icon(ArrowUpRight, 16)}</a></div></div>`
  $('footer').innerHTML =
    `<strong>Lixun Lin</strong><span>PolyU · ISE2117</span><span>${t('Parametric reconstruction', '参数化复原')} / 0.1</span>`
}
function home() {
  return `${tag(t('Robotics  /  ISE2117', '机器人设计  /  ISE2117'))}<h1>${t('Pellet <br>Gripper', '双铲式<br>夹爪')}<em>.</em></h1>
 <p>${t('A servo-driven gripper that scoops up loose pellets and carries them across a divider in one motion.', '用一只舵机带动两片铲斗，收拢散落的小球，越过隔板后释放。')}</p>
 <div class="actions">${btn('page:assembly', v.plan ? t('View assembly', '查看装配') : t('Explore 3D', '探索模型') + icon(ArrowRight), 'primary')}${video()}</div>
 <div class="credit">${t('Industrial & Systems Engineering', '工业及系统工程学系')}<br>${t('The Hong Kong Polytechnic University', '香港理工大学')}</div>`
}
function evidence() {
  return `<section class="evidence"><div class="result"><div class="big">57<span>${t('pellets', '颗')}</span></div>${tag(t('One physical pickup', '单次实物抓取'))}</div>
 <div class="story"><h3>${t('From CAD to the test rig', '从建模到上机测试')}</h3><p>${t('I designed the jaws in SolidWorks, 3D-printed the parts, assembled the mechanism and tested it on the course rig. The count is one observation, not an average or a record.', '我用 SolidWorks 设计铲斗，完成 3D 打印、机械组装和课程试验。57 颗仅对应一次抓取，不能代表平均值或最高纪录。')}</p></div>
 ${photo(0, t('Open', '张开'))}${photo(1, t('Closed', '闭合'))}</section>
 <section class="block"><h2>${t('Two details that matter', '两个设计细节')}</h2><div class="duo">${photo(3, t('Printed scoops', '铲斗实物'))}<div><h3>01　${t('Leave a narrow gap', '给两片底板留一条缝')}</h3><p>${t('I left the closed slot slightly narrower than a pellet. The aim was to let a pellet ride over the approaching edges without falling through. Tolerance, deflection and wedging still need testing.', '闭合时的缝隙比球径略小，设计意图是给球留出避让空间，减少夹卡，同时避免漏球。公差、受力变形及楔紧风险仍需测试。')}</p><h3>02　${t('Catch sideways motion', '挡住向外滚动的小球')}</h3><p>${t('Raised end guards help contain rolling pellets during transfer. Taller guards may also obstruct entry and add mass.', '端部挡板用来抑制搬运时的飞溅和滚落。加高挡板也可能阻碍进球、增加自重。')}</p>${btn('page:analysis', t('Inspect the gap', '检查缝隙') + icon(ArrowRight), 'text')}</div></div></section>`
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
          'V1 approximates the original. V2–V4 are unbuilt alternatives.',
          'V1 为实物近似复原，V2–V4 为未制造方案。',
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
        t('Contact trial', '接触仿真'),
        t(
          'Choose a condition and seed. Compare the same initial layout across designs.',
          '选择条件和种子，用同一初始球位比较不同设计。',
        ),
      ) +
      `${runOptions()}<div id="phase"></div><div id="counts"></div><div class="actions">${btn('replay', icon(Play) + t('Run replay', '播放回放'), 'primary')}${btn('csv', icon(Download) + 'CSV', 'secondary')}</div><p>${t('Replay at half speed. The design sliders do not change recorded trials.', '半速回放。设计滑块不改变已记录的实验。')}</p>`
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
function tools() {
  let lab = state.page === 'lab'
  $('#toolbar').innerHTML =
    `<div class="badge"><i></i>${v.plan ? t(lab ? '2D replay' : '2D plan', lab ? '二维回放' : '二维俯视') : lab ? t('Physics replay', '仿真回放') : t('3D model', '三维模型')} <b>/</b> ${lab ? '' + (active + 1).toString().padStart(2, '0') : state.variant < 0 ? t('Custom', '自定义') : 'V' + (state.variant + 1)}</div>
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
    `<div class="transport">${btn('play', icon(state.play ? Pause : Play, 16), 'round', t('Play or pause', '播放或暂停'))}
 <label for="travel">${lab ? t('Time', '时间') : t('Angle', '角度')}</label><input id="travel" type="range" min="0" max="${lab ? r.frames.length - 1 : state.page === 'home' ? 32 : 35}" step="${lab ? 1 : 0.1}" value="${lab ? state.frame : state.angle}"><output id="value"></output></div>
 <div class="views">${['iso', 'front', 'side', 'top', 'bottom'].map((s, i) => btn('view:' + s, t(['Iso', 'Front', 'Side', 'Top', 'Base'], ['轴测', '正面', '侧面', '俯视', '仰视'])[i], s === state.view ? 'chosen' : '')).join('')}</div>`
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
    page === 'lab' ? fmt(state.frame * r.dt, 2) + ' s' : fmt(a, 1) + '°'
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
    $('#phase').textContent =
      t(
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
      )[Object.values(e).findIndex((n) => f <= n)] +
      ' · ' +
      fmt(r.frames[f].angle) +
      '°' +
      (v.plan ? '   /   Y ' + fmt(r.frames[f].y) + ' mm' : '')
    $('#counts').innerHTML = metrics([
      [t('Lifted', '提起'), f >= e.pickup ? res.pickup : '—'],
      [t('Lost in transit', '途中掉落'), f >= e.arrive ? res.lost : '—'],
      [t('Delivered', '交付'), f >= e.end ? res.delivered : '—'],
    ])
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
  $('#tip').hidden = true
  header()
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
  document.body.style.overflow = flag ? 'hidden' : ''
  $('[data-act="full"]').innerHTML = icon(flag ? Shrink : Expand)
}
document.addEventListener('keydown', (e) => {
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
      (enabled ? t('Pause', '暂停') : t('Run replay', '播放回放'))
  } else
    progress = Math.acos(state.angle / (state.page === 'home' ? 16 : 17.5) - 1)
  $('[data-act="play"]').innerHTML = icon(enabled ? Pause : Play, 16)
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
    case 'replay':
      if (!state.play && state.frame === r.events.pickup) state.frame = 0
      play(!state.play)
      break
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
  if ($('.full')) full()
  const hash = location.hash.slice(1)
  enter(pages.includes(hash) ? hash : 'home')
}
window.addEventListener('hashchange', route)
route()
requestAnimationFrame(tick)
