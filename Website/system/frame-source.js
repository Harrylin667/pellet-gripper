// Both camera tools use the same capture lifecycle. A new file, a frozen
// frame or a closed dialog invalidates any previous permission request.
export function connectSource({
  dialog,
  el,
  t,
  clear,
  still,
  message,
  issues,
  camera,
}) {
  let generation = 0,
    stream = null
  const video = el('video'),
    file = el('file')
  const active = (g) => g === generation && dialog.open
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
    const heif =
      /^image\/hei[cf]$/i.test(src.type) || /\.hei[cf]$/i.test(src.name)
    try {
      if (
        (!heif &&
          !['image/png', 'image/jpeg', 'image/webp'].includes(src.type)) ||
        src.size > 16 * 1024 * 1024
      )
        throw Error('file')
      bitmap = await createImageBitmap(src)
      if (active(g))
        still(bitmap, bitmap.width, bitmap.height, undefined, 'image')
    } catch (e) {
      if (active(g))
        message(
          e.message === 'resolution'
            ? issues.resolution
            : heif && e.message !== 'file'
              ? issues.heif
              : issues.file,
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
          facingMode: { ideal: 'environment' },
          width: { ideal: camera.width },
          height: { ideal: camera.height },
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
        message(t('Capture a frame to continue.', '请截取当前画面以继续。'))
      }
    } catch {
      if (active(g)) cameraError()
    }
  }
  el('capture').onclick = () => {
    try {
      const settings = stream.getVideoTracks()[0].getSettings()
      still(
        video,
        video.videoWidth,
        video.videoHeight,
        settings.frameRate,
        'camera',
      )
    } catch {
      cameraError()
    }
  }

  return {
    stop: () => {
      stopSource()
      return generation
    },
  }
}
