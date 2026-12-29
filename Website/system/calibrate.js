import { limits } from './config.js'

const within = (n, [low, high]) => Number.isFinite(n) && n >= low && n <= high
const validFrame = (w, h) =>
  Number.isInteger(w) &&
  Number.isInteger(h) &&
  within(w, limits.camera.width) &&
  within(h, limits.camera.height)

// Ideal pinhole model, square pixels. Endpoints are in source frame pixels,
// not preview CSS pixels. The reference plane is the top of the workpiece.
export function estimateCalibration({
  width,
  height,
  distance,
  partHeight,
  mm,
  a,
  b,
}) {
  if (!validFrame(width, height)) throw Error('resolution')
  const gap = distance - partHeight
  if (!Number.isFinite(distance) || !Number.isFinite(partHeight) || gap <= 0)
    throw Error('gap')
  if (!Number.isFinite(mm) || mm <= 0) throw Error('length')
  for (const p of [a, b]) {
    if (!p || !within(p[0], [0, width]) || !within(p[1], [0, height]))
      throw Error('point')
  }
  const span = Math.hypot(a[0] - b[0], a[1] - b[1])
  if (span < 8) throw Error('short')
  const pixelsPerMm = span / mm
  const hfov = (360 / Math.PI) * Math.atan(width / (2 * pixelsPerMm * gap))
  if (!within(hfov, limits.camera.hfov)) throw Error('fov')
  return { hfov, span, pixelsPerMm, gap }
}

export function openCalibration(c, t, onApply) {
  const dialog = document.createElement('dialog')
  const distance = c.camera.distance,
    partHeight = c.part.height
  const issues = {
    resolution: t(
      'Use a frame 32–16,384 pixels wide and high.',
      '图像宽高均须在 32 至 16,384 像素之间。',
    ),
    gap: t(
      'Set the camera higher than the workpiece before calibration.',
      '请先将相机高度设为大于工件高度的值。',
    ),
    length: t('Enter a positive reference length.', '请输入大于零的参照长度。'),
    short: t(
      'Choose two points at least 8 image pixels apart.',
      '请重选两个端点，至少相距 8 个原图像素。',
    ),
    fov: t(
      'Outside 1–170°. Check the segment length and camera height.',
      '结果超出 1° 至 170°。请核对参照长度和相机高度。',
    ),
    camera: t(
      'Camera unavailable. Check permission or use a local image.',
      '摄像头不可用。请检查权限，或改用本地图像。',
    ),
    file: t(
      'Use a readable PNG, JPEG or WebP up to 16 MiB.',
      '请选择可读取的 PNG、JPEG 或 WebP 文件，大小不超过 16 MiB。',
    ),
  }
  dialog.className = 'calibrate'
  dialog.setAttribute('aria-labelledby', 'cal-heading')
  dialog.innerHTML = `<div class="cal-wrap">
    <div class="cal-row"><h2 id="cal-heading">${t('Calibrate the view', '标定相机视场')}</h2>
    <button id="cal-close" aria-label="${t('Close', '关闭')}">×</button></div>
    <p>${t('Use a full frame from a camera facing straight down. Mark both ends of a known length at the height of the workpiece top.', '使用垂直俯拍的完整画面。在与工件顶面等高的平面上，点选一段已知长度的两个端点。')}</p>
    <div class="cal-sources">
      <input id="cal-file" type="file" hidden accept="image/png,image/jpeg,image/webp">
      <button id="cal-choose">${t('Choose image', '选择照片')}</button>
      <button id="cal-start">${t('Start camera', '打开摄像头')}</button>
      <button id="cal-capture" class="cal-primary" hidden disabled>${t('Freeze frame', '截取画面')}</button>
    </div>
    <div class="cal-stage">
      <span id="cal-empty">${t('PNG, JPEG or WebP · up to 16 MiB', 'PNG、JPEG 或 WebP · 最大 16 MiB')}</span>
      <video id="cal-video" muted playsinline hidden></video>
      <canvas id="cal-preview" hidden tabindex="0" aria-label="${t('Select two endpoints by click, or use arrows and Enter.', '点击选择两个端点，也可用方向键移动，按回车选点。')}"></canvas>
    </div>
    <div class="cal-row cal-tools"><span id="cal-size"></span>
    <button id="cal-reset" disabled>${t('Clear points', '清空标记')}</button></div>
    <div class="cal-readings">
     <label>${t('Known length (mm)', '参照长度 (mm)')}<input id="cal-mm" type="number" step="any" min="0" inputmode="decimal" value="20"></label>
     <div><span>${t('Camera to reference', '相机到参照面')}</span><strong>${Number((distance - partHeight).toFixed(3))} mm</strong></div>
    </div>
    <output id="cal-result" role="status"></output>
    <p class="cal-note">${t('Manual estimate with square pixels. No object detection or lens correction. Frames stay in this tab and are discarded on close.', '手动估算，假设像素为正方形。未做自动识别或镜头畸变校正。图像只在本页处理，关闭即清除。')}</p>
    <div class="cal-actions"><button id="cal-cancel">${t('Cancel', '取消')}</button>
    <button id="cal-apply" class="cal-primary" disabled>${t('Apply calibration', '应用标定')}</button></div>
  </div>`
  document.body.append(dialog)
  const el = (id) => dialog.querySelector('#cal-' + id)
  const file = el('file'),
    canvas = el('preview'),
    video = el('video'),
    length = el('mm')
  const ctx = canvas.getContext('2d')
  const buffer = document.createElement('canvas')
  const dims = el('size'),
    result = el('result')
  let generation = 0,
    stream = null,
    frame = null,
    patch = null,
    points = [],
    cursor = null,
    disposed = false
  const active = (g) => g === generation && !disposed && dialog.open
  const message = (text, bad = false) => {
    result.textContent = text
    result.classList.toggle('cal-error', bad)
  }
  function stopSource() {
    generation++
    video.onerror = null
    const old = stream
    stream = null
    old?.getTracks().forEach((track) => track.stop())
    video.srcObject = null
    video.hidden = true
    el('capture').hidden = el('capture').disabled = true
    el('start').textContent = t('Start camera', '打开摄像头')
  }
  function clear() {
    stopSource()
    frame = patch = cursor = null
    points = []
    canvas.width = canvas.height = buffer.width = buffer.height = 1
    canvas.hidden = true
    el('empty').hidden = false
    dims.textContent = ''
    el('apply').disabled = el('reset').disabled = true
    message(
      distance <= partHeight
        ? issues.gap
        : t(
            'Select an image or freeze a camera frame.',
            '请选择照片或截取摄像头画面。',
          ),
      distance <= partHeight,
    )
    return generation
  }
  function draw() {
    ctx.drawImage(buffer, 0, 0)
    const scale = canvas.width / canvas.getBoundingClientRect().width
    const screen = (p) => [
      (p[0] * canvas.width) / frame.width,
      (p[1] * canvas.height) / frame.height,
    ]
    ctx.beginPath()
    if (points.length === 2) {
      ctx.moveTo(...screen(points[0]))
      ctx.lineTo(...screen(points[1]))
    }
    for (const point of points) {
      const [x, y] = screen(point)
      ctx.moveTo(x + 6 * scale, y)
      ctx.arc(x, y, 6 * scale, 0, Math.PI * 2)
    }
    if (cursor) {
      const [x, y] = screen(cursor)
      ctx.moveTo(x - 10 * scale, y)
      ctx.lineTo(x + 10 * scale, y)
      ctx.moveTo(x, y - 10 * scale)
      ctx.lineTo(x, y + 10 * scale)
    }
    ctx.strokeStyle = '#172c41'
    ctx.lineWidth = 5 * scale
    ctx.stroke()
    ctx.strokeStyle = '#69f9eb'
    ctx.lineWidth = 2.5 * scale
    ctx.stroke()
  }
  function update() {
    patch = null
    el('apply').disabled = true
    if (!frame) return
    el('reset').disabled = !points.length
    draw()
    if (distance <= partHeight) return message(issues.gap, true)
    if (points.length < 2)
      return message(
        points.length
          ? t('Choose the second endpoint.', '请选择第二个端点。')
          : t('Choose the first endpoint.', '请选择第一个端点。'),
      )
    try {
      const { span, hfov, pixelsPerMm } = estimateCalibration({
        ...frame,
        distance,
        partHeight,
        mm: length.valueAsNumber,
        a: points[0],
        b: points[1],
      })
      patch = { ...frame, hfov: Number(hfov.toFixed(4)) }
      message(
        t('Horizontal field of view ', '水平视场角 ') +
          hfov.toFixed(2) +
          '° · ' +
          span.toFixed(1) +
          ' px · ' +
          pixelsPerMm.toFixed(3) +
          ' px/mm',
      )
      el('apply').disabled = false
    } catch (e) {
      message(issues[e.message] || issues.file, true)
    }
  }
  function still(source, w, h, fps) {
    if (!validFrame(w, h)) throw Error('resolution')
    // Keep a bounded drawing surface. Calibration uses the full dimensions.
    const ratio = 1600 / Math.max(w, h)
    canvas.width = buffer.width = Math.max(1, Math.round(w * ratio))
    canvas.height = buffer.height = Math.max(1, Math.round(h * ratio))
    buffer.getContext('2d').drawImage(source, 0, 0, buffer.width, buffer.height)
    stopSource()
    frame = { width: w, height: h }
    if (within(fps, limits.camera.fps)) frame.fps = fps
    dims.textContent =
      w +
      ' × ' +
      h +
      ' px' +
      (frame.fps ? ' · ' + Number(fps.toFixed(2)) + ' fps' : '')
    canvas.hidden = false
    el('empty').hidden = true
    update()
  }
  function mark(pt) {
    if (points.length === 2) points = []
    points.push(pt)
    update()
  }
  canvas.onclick = (e) => {
    if (!frame) return
    const r = canvas.getBoundingClientRect()
    cursor = null
    mark([
      ((e.clientX - r.left) * frame.width) / r.width,
      ((e.clientY - r.top) * frame.height) / r.height,
    ])
  }
  canvas.onkeydown = (e) => {
    if (!frame) return
    const step = e.shiftKey ? 10 : 1
    const moves = {
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
    }
    if (!Object.hasOwn(moves, e.key) && e.key !== 'Enter') return
    e.preventDefault()
    cursor ??= [frame.width / 2, frame.height / 2]
    if (e.key === 'Enter') return mark([...cursor])
    cursor = cursor.map((v, i) =>
      Math.max(
        0,
        Math.min(i ? frame.height : frame.width, v + moves[e.key][i]),
      ),
    )
    draw()
  }
  el('reset').onclick = () => {
    points = []
    cursor = null
    update()
  }
  length.oninput = update
  el('choose').onclick = () => {
    if (stream || !el('capture').hidden) clear()
    file.click()
  }
  file.onchange = async () => {
    const src = file.files[0]
    if (!src) return
    file.value = ''
    const g = clear()
    let bitmap
    try {
      if (
        !['image/png', 'image/jpeg', 'image/webp'].includes(src.type) ||
        src.size > 16 * 1024 * 1024
      )
        throw Error('file')
      bitmap = await createImageBitmap(src)
      if (active(g)) still(bitmap, bitmap.width, bitmap.height)
    } catch (e) {
      if (active(g))
        message(
          e.message === 'resolution' ? issues.resolution : issues.file,
          true,
        )
    } finally {
      bitmap?.close()
    }
  }
  function cameraError() {
    clear()
    message(issues.camera, true)
  }
  el('start').onclick = async () => {
    if (!el('capture').hidden) {
      clear()
      return
    }
    const g = clear()
    el('start').textContent = t('Stop camera', '关闭摄像头')
    el('capture').hidden = false
    message(t('Waiting for camera permission…', '正在等待相机授权…'))
    try {
      const acquired = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: c.camera.width },
          height: { ideal: c.camera.height },
        },
        audio: false,
      })
      if (!active(g)) {
        acquired.getTracks().forEach((track) => track.stop())
        return
      }
      stream = acquired
      video.onerror = () => {
        if (active(g)) cameraError()
      }
      for (const track of stream.getVideoTracks())
        track.addEventListener('ended', video.onerror, { once: true })
      el('empty').hidden = true
      video.hidden = false
      video.muted = true
      video.srcObject = acquired
      await video.play()
      if (active(g)) {
        el('capture').disabled = false
        message(
          t(
            'Freeze this frame to mark points.',
            '先截取画面，再标记两个端点。',
          ),
        )
      }
    } catch {
      if (active(g)) cameraError()
    }
  }
  el('capture').onclick = () => {
    try {
      const settings = stream.getVideoTracks()[0].getSettings()
      still(video, video.videoWidth, video.videoHeight, settings.frameRate)
    } catch {
      cameraError()
    }
  }
  function destroy() {
    if (disposed) return
    disposed = true
    clear()
    window.removeEventListener('pagehide', destroy)
    if (dialog.open) dialog.close()
    dialog.remove()
  }
  dialog.oncancel = dialog.onclose = destroy
  el('close').onclick = el('cancel').onclick = destroy
  el('apply').onclick = () => {
    if (!patch) return
    const camera = { ...patch }
    destroy()
    onApply(camera)
  }
  window.addEventListener('pagehide', destroy)
  dialog.showModal()
  clear()
  return dialog
}
