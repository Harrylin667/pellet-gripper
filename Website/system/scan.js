import { detectParts } from './detect.js'
import { fromImage } from './scan-math.js'
import { sampleScene, overlay } from './scan-drawing.js'
import { connectSource } from './frame-source.js'
import { names, cause } from './report.js'
import { evaluate } from './engine.js'

const fmt = (n, dp = 2) => String(+n.toFixed(dp))
export function openScan(c, t, icon, model, onApply) {
  const dialog = document.createElement('dialog')
  const n = names(t)
  const errors = {
    resolution: t(
      'Use a full image from 32 to 16,384 pixels on each side.',
      '请使用宽高各 32 至 16,384 像素的完整画面。',
    ),
    camera: t(
      'Camera unavailable. Check permission or choose a photo.',
      '摄像头不可用，请检查权限或选择照片。',
    ),
    heif: t(
      'This browser could not decode the HEIC image. Export as JPEG or use the camera.',
      '浏览器未能解码 HEIC 照片，请导出 JPEG 或直接使用摄像头。',
    ),
    file: t(
      'Choose a PNG, JPEG or WebP image up to 16 MiB.',
      '请选择 16 MiB 以内的 PNG、JPEG 或 WebP 照片。',
    ),
    border: t(
      'Part cut off. Leave background around the whole part.',
      '轮廓被画面截断，请让工件四周都留出背景。',
    ),
    small: t(
      'Part too small. Move closer or use a higher resolution.',
      '轮廓太小，请缩短拍摄距离或提高分辨率。',
    ),
    irregular: t(
      'Uncertain outline. Separate parts and reduce shadows.',
      '轮廓不规则，请分开工件并减少阴影。',
    ),
    empty: t(
      'No separate part found. Try a contrasting background or adjust the threshold.',
      '未找到独立工件，请改用反差更大的背景或调整阈值。',
    ),
    gap: t(
      'The camera must be above the top face. Check height.',
      '镜头必须高于工件顶面，请检查高度。',
    ),
    material: t(
      'Check height, mass and friction.',
      '请核对高度、质量与摩擦系数。',
    ),
    length: t(
      'Check the length and mark at least 12 pixels.',
      '请检查参照长度，标尺端点至少相距 12 像素。',
    ),
    points: t(
      'Mark the two ends of a known length in the image.',
      '请在图中点选参照长度的两个端点。',
    ),
    reference: t(
      'Choose another clearly outlined object as the reference.',
      '请选择另一个轮廓清晰的物体作为参照物。',
    ),
    fov: t(
      'The scale implies an invalid field of view. Check camera height and reference.',
      '换算的视角超出范围，请核对相机高度与参照长度。',
    ),
    size: t(
      'Size outside 0.5–400 mm. Verify the scale.',
      '估算尺寸超出 0.5 至 400 mm，请核对比例。',
    ),
    position: t(
      'Position outside the supported range. Check the optical axis or use the configured centre.',
      '位置超出范围，请核对光轴或改用预设中心。',
    ),
  }
  const number = (id, label, value, unit) =>
    `<label class="field">${label}<span class="measure"><input type="number" id="sc-${id}" value="${value}" required step="any"><span>${unit}</span></span></label>`
  dialog.className = 'scan-dialog'
  dialog.setAttribute('aria-labelledby', 'sc-title')
  dialog.innerHTML = `<div class="scan-head row"><h2 id="sc-title">${t('Scan workpieces', '识别工件')}</h2><button id="sc-close" class="close" aria-label="${t('Close', '关闭')}">×</button></div>
 <p class="scan-intro">${t('Use an overhead image with separate parts on a plain surface. Only the selected outline is tested.', '请垂直俯拍，让工件在纯色背景上彼此分开。每次只测试选中的轮廓。')}</p>
 <div class="scan-columns"><div class="scan-left">
 <div class="scan-sources">
 <input hidden type="file" id="sc-file" accept="image/png,image/jpeg,image/webp,image/heic,image/heif,.heic,.heif">
 <button class="soft" id="sc-choose">${icon('upload', 16)}${t('Choose image', '选择照片')}</button>
 <button class="soft" id="sc-start">${t('Start camera', '打开摄像头')}</button>
 <button class="primary" id="sc-capture" hidden disabled>${t('Freeze frame', '截取画面')}</button>
 <button id="sc-demo" class="link">${t('Try example', '试用示例')}</button></div>
 <div class="scan-stage"><div id="sc-empty">${icon('camera', 36)}<p>${t('Photo or camera frame', '照片或摄像头画面')}</p><small>PNG · JPEG · WebP &nbsp; ≤ 16 MiB</small></div>
 <video id="sc-video" hidden playsinline muted></video>
 <canvas hidden id="sc-preview" aria-label="${t('Detected outlines. Choose a part below.', '识别轮廓。可用下方编号选取工件。')}"></canvas></div>
 <div class="row scan-meta"><span id="sc-size"></span><label>${t('Threshold', '分割阈值')} <input type="range" min="10" max="170" value="36" id="sc-threshold" disabled><output id="sc-level">36</output></label></div>
 <div id="sc-picks" role="group" aria-label="${t('Detected parts', '识别的工件')}"></div>
 <p id="sc-hint" role="status"></p>
 <small class="sc-privacy">${t('Frames stay local. Circles model upright cylinders. Exclude balls. Check holes and obstacles separately.', '图像仅在本页处理。圆形按直立圆柱估算，不适用于小球。请核对外轮廓，测试不考虑孔洞与周围障碍物。')}</small>
 <a class="link" id="sc-card" download="Grip-Lab-scale-card.pdf" href="${G_SCALE_CARD}">${icon('save', 15)} ${t('A4 scale card · Print at 100%', 'A4 标定卡 · 按 100% 打印')}</a>
 </div>
 <div class="scan-right">
 <div class="scan-heading"><h3>${t('Image scale', '图像比例')}</h3><small>${t('Lens height ', '镜头高度 ')}${c.camera.distance} mm</small></div>
 <select id="sc-mode" aria-label="${t('Scale source', '比例来源')}">
 <option value="demo" hidden>${t('Example · 8 px/mm', '示例图 · 8 px/mm')}</option>
 <option value="camera">${t('Camera settings', '相机参数')} · ${fmt(c.camera.hfov)}°</option>
 <option value="reference">${t('Known part in frame', '图中已知尺寸的参照物')}</option>
 <option value="ruler">${t('Mark a reference line', '点选标尺两端')}</option></select>
 <div id="sc-reference" hidden><select id="sc-ref" aria-label="${t('Reference object', '参照物')}"></select></div>
 <div id="sc-length" hidden>${number('mm', t('Known length', '已知长度'), 20, 'mm')}<button id="sc-clear" class="link">${t('Mark again', '重选端点')}</button></div>
 <p class="sc-note" id="sc-scale-hint"></p>
 <div class="scan-heading"><h3>${t('Workpiece inputs', '工件参数')}</h3><small>${t('Verify by hand', '请手动核对')}</small></div>
 <div class="sc-physical">${number('height', t('Height', '高度'), c.part.height, 'mm')}${number('mass', t('Mass', '质量'), c.part.mass, 'g')}${number('mu', t('Friction', '摩擦系数'), c.part.mu, 'μ')}</div>
 <div id="sc-readout" aria-live="polite"></div>
 <label class="sc-option"><input type="checkbox" id="sc-position">${t('Use the detected centre', '采用图中位置')}</label>
 <small id="sc-centre"></small>
 <label class="sc-option" id="sc-verify"><input type="checkbox" id="sc-confirm">${t('I checked the scale, orientation and inputs', '已核对比例、朝向与工件参数')}</label>
 <div id="sc-estimate" role="status" hidden></div>
 <button id="sc-apply" class="primary wide" disabled>${t('Test selected part', '带入抓取测试')}${icon('arrow', 16)}</button>
 </div></div>`
  document.body.append(dialog)
  const el = (id) => dialog.querySelector('#sc-' + id)
  const canvas = el('preview'),
    ctx = canvas.getContext('2d'),
    buffer = document.createElement('canvas')
  const raw = buffer.getContext('2d', { willReadFrequently: true })
  let frame = null,
    parts = [],
    index = 0,
    output = null,
    points = [],
    pending = 0,
    disposed = false
  const val = (id) => el(id).valueAsNumber
  const message = (s, bad = false) => {
    el('hint').textContent = s
    el('hint').classList.toggle('sc-warn', bad)
  }
  const source = connectSource({
    dialog,
    el,
    clear,
    still,
    message,
    issues: errors,
    t,
    camera: c.camera,
  })
  function clear() {
    const generation = source.stop()
    clearTimeout(pending)
    pending = 0
    frame = output = null
    canvas.width = canvas.height = buffer.width = buffer.height = 1
    canvas.hidden = true
    parts = []
    points = []
    index = 0
    el('empty').hidden = false
    el('picks').replaceChildren()
    el('size').textContent = ''
    el('confirm').checked = el('position').checked = false
    el('mode').value = 'camera'
    el('mode').querySelector('[value=demo]').hidden = true
    el('threshold').disabled = true
    el('mode').disabled = true
    el('threshold').value = '36'
    el('level').textContent = '36'
    message(
      t(
        'Choose an image or try the built-in example.',
        '请选择照片或试用示例图。',
      ),
    )
    refresh()
    return generation
  }
  function still(image, width, height, fps, kind) {
    if (width < 32 || height < 32 || width > 16384 || height > 16384)
      throw Error('resolution')
    const shrink = Math.min(1, 1400 / Math.max(width, height))
    canvas.width = buffer.width = Math.max(1, Math.round(width * shrink))
    canvas.height = buffer.height = Math.max(1, Math.round(height * shrink))
    raw.fillStyle = '#fff'
    raw.fillRect(0, 0, canvas.width, canvas.height)
    raw.drawImage(image, 0, 0, canvas.width, canvas.height)
    source.stop()
    frame = { width, height, fps, source: kind }
    el('mode').querySelector('[value=demo]').hidden = kind !== 'demo'
    el('mode').value = kind === 'demo' ? 'demo' : 'camera'
    el('threshold').disabled = el('mode').disabled = false
    el('size').textContent =
      (kind === 'demo' ? t('Synthetic · ', '合成示例 · ') : '') +
      width +
      ' × ' +
      height
    canvas.hidden = false
    el('empty').hidden = true
    detect()
  }
  function detect() {
    pending = 0
    if (!frame) return
    output = null
    points = []
    el('confirm').checked = false
    const before = parts[index]
    parts = detectParts(raw.getImageData(0, 0, canvas.width, canvas.height), {
      threshold: val('threshold'),
    }).sort((a, b) => a.cx - b.cx)
    index = parts.findIndex((p) => !p.issue)
    if (index < 0) index = 0
    if (before) {
      const match = parts.findIndex(
        (p) => Math.hypot(before.cx - p.cx, before.cy - p.cy) < 6,
      )
      if (match >= 0) index = match
    }
    el('picks').innerHTML = parts
      .map(
        (p, i) =>
          `<button type="button" data-target="${i}"><span>${i + 1}</span>${p.issue ? t('Check', '待复核') : n[p.shape]}</button>`,
      )
      .join('')
    el('ref').innerHTML =
      `<option value="-1">${t('Choose a reference', '选择参照物')}</option>` +
      parts
        .map((p, i) =>
          p.issue
            ? ''
            : `<option value="${i}">#${i + 1} · ${n[p.shape]} · ${{ box: t('Long edge', '长边'), hex: t('Across flats', '对边宽'), cylinder: t('Diameter', '直径') }[p.shape]}</option>`,
        )
        .join('')
    refresh()
  }
  function draw() {
    ctx.drawImage(buffer, 0, 0)
    overlay(
      ctx,
      parts,
      index,
      el('mode').value === 'ruler' ? points : [],
      canvas.width / Math.max(1, canvas.getBoundingClientRect().width),
    )
  }
  function refresh() {
    output = null
    el('apply').disabled = true
    el('estimate').hidden = true
    const demo = frame?.source === 'demo'
    el('verify').hidden = !frame || demo
    el('confirm').disabled = true
    const mode = el('mode').value,
      p = parts[index]
    el('length').hidden = mode !== 'ruler' && mode !== 'reference'
    el('reference').hidden = mode !== 'reference'
    el('clear').hidden = mode !== 'ruler'
    el('scale-hint').textContent =
      mode === 'demo'
        ? t(
            'Built-in scale for this example only.',
            '比例仅适用于这张合成示例图。',
          )
        : mode === 'camera'
          ? t(
              'Use the actual lens height and horizontal FOV. Change these under Camera.',
              '需使用实际镜头高度与水平视场角。可在「相机」中修改。',
            )
          : t(
              'Match the reference to the top plane. Enter its measured length.',
              '参照物或标尺应与工件顶面等高。请输入尺子复核后的长度。',
            )
    const usePosition = el('position').checked
    el('centre').textContent = usePosition
      ? t(
          'Image right is +X, down is +Z. Check the optical axis at ',
          '图像向右为 +X，向下为 +Z，请核对光轴位置 ',
        ) +
        c.camera.x +
        ' / ' +
        c.camera.z +
        ' mm'
      : t('Keep the configured centre ', '保留预设中心 ') +
        'X ' +
        c.part.x +
        ' · Z ' +
        c.part.z +
        ' mm'
    const out = el('readout')
    out.className = ''
    if (!frame) {
      out.textContent = t(
        'Measurements appear after detection.',
        '识别后显示尺寸和摆放角度。',
      )
      return
    }
    draw()
    el('picks')
      .querySelectorAll('button')
      .forEach((el, i) => el.setAttribute('aria-pressed', String(i === index)))
    const marking = mode === 'ruler' && points.length < 2
    canvas.style.cursor = marking ? 'crosshair' : 'pointer'
    message(
      !parts.length
        ? errors.empty
        : marking
          ? t(
              'Mark the two ends of the reference.',
              '请在图中点选标尺的两个端点。',
            )
          : t(
              'Select an outline. The fit score compares shapes, not detection accuracy.',
              '点选轮廓或编号切换工件。拟合度只反映形状吻合程度。',
            ),
      !parts.length,
    )
    try {
      output = fromImage(c, {
        frame,
        work: canvas,
        part: p,
        height: val('height'),
        mass: val('mass'),
        mu: val('mu'),
        mode,
        reference: parts[+el('ref').value],
        mm: val('mm'),
        points,
        usePosition,
      })
      const q = output.config.part,
        v = output.measurement
      v.threshold = val('threshold')
      const size =
        (q.shape === 'cylinder'
          ? 'Ø '
          : q.shape === 'hex'
            ? t('Flats ', '对边 ')
            : '') +
        fmt(q.width) +
        (q.shape === 'box' ? ' × ' + fmt(q.depth) : '') +
        ' mm'
      out.innerHTML = `<div class="row"><b>${n[p.shape]} · #${index + 1}</b><small>${t('Fit ', '拟合度 ')}${fmt(p.fit * 100, 1)}%</small></div><strong>${size}</strong><p>${p.shape === 'cylinder' ? '' : t('Yaw ', '偏角 ') + q.yaw + '° · '}${fmt(v.pixelsPerMm, 3)} px/mm</p>${usePosition ? `<p>X ${q.x} · Z ${q.z} mm</p>` : ''}`
      el('confirm').disabled = demo || pending !== 0
      el('apply').disabled = pending !== 0 || !(demo || el('confirm').checked)
      if (!el('apply').disabled) {
        const r = evaluate(output.config, model.pair, model.closed)
        const issue =
          r.problems.find((v) => v.level === 'fail') || r.problems[0]
        const card = el('estimate')
        card.hidden = false
        card.className = r.status
        card.innerHTML = `<b>${n[c.jaw]} · ${n[c.task.mode]} · ${n[r.status]}</b><p>${issue ? cause(t, issue, r) : t('Grip ratio ', '夹力比 ') + fmt(r.grip.ratio) + '× · ' + fmt(r.clock.time) + ' s · ' + t('Verify on a bench', '需实物验证')}</p>`
      }
    } catch (e) {
      output = null
      el('apply').disabled = true
      el('estimate').hidden = true
      out.className = 'sc-warn'
      out.textContent =
        errors[e.message] || t('Check the input values.', '请检查输入数值。')
    }
  }
  function select(i) {
    if (!parts[i] || index === i) return
    index = i
    el('confirm').checked = false
    refresh()
  }
  el('picks').onclick = (e) => {
    const b = e.target.closest('[data-target]')
    if (b) select(Number(b.dataset.target))
  }
  canvas.onclick = (e) => {
    const r = canvas.getBoundingClientRect()
    const x = ((e.clientX - r.left) / r.width) * canvas.width,
      y = ((e.clientY - r.top) / r.height) * canvas.height
    if (el('mode').value === 'ruler' && points.length < 2) {
      el('confirm').checked = false
      points.push([x, y])
      refresh()
      return
    }
    let best = Infinity,
      k = -1
    for (const [i, p] of parts.entries()) {
      const d = Math.hypot(x - p.cx, y - p.cy)
      if (d <= 0.75 * p.width && d < best) {
        best = d
        k = i
      }
    }
    if (k >= 0) select(k)
  }
  el('mode').onchange = () => {
    points = []
    el('confirm').checked = false
    refresh()
  }
  el('clear').onclick = () => {
    points = []
    el('confirm').checked = false
    refresh()
  }
  for (const key of [
    'height',
    'mass',
    'mu',
    'mm',
    'position',
    'ref',
    'confirm',
  ]) {
    el(key).oninput = () => {
      if (key !== 'confirm') el('confirm').checked = false
      refresh()
    }
  }
  el('threshold').oninput = () => {
    el('level').textContent = val('threshold')
    el('confirm').checked = false
    el('confirm').disabled = true
    output = null
    el('apply').disabled = true
    clearTimeout(pending)
    el('estimate').hidden = true
    pending = setTimeout(detect, 110)
  }
  el('demo').onclick = () => {
    clear()
    const image = sampleScene()
    still(image, image.width, image.height, undefined, 'demo')
  }
  function destroy() {
    if (disposed) return
    disposed = true
    observer?.disconnect()
    clear()
    window.removeEventListener('pagehide', destroy)
    if (dialog.open) dialog.close()
    dialog.remove()
  }
  const observer =
    typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver(() => {
          if (frame) draw()
        })
  observer?.observe(canvas)
  el('close').onclick = dialog.oncancel = dialog.onclose = destroy
  el('apply').onclick = () => {
    if (!output || el('apply').disabled) return
    const { config, measurement } = output
    destroy()
    onApply(config, measurement)
  }
  window.addEventListener('pagehide', destroy)
  dialog.showModal()
  clear()
  return dialog
}
