import { parseMesh, transformMesh, bounds, MAX_FILE_BYTES } from './mesh.js'
import { compile } from './project.js'

function message(e, t) {
  const messages = {
    size: t('Each file must be at most 8 MiB.', '单个文件不能超过 8 MiB。'),
    format: t('Choose a .stl or .obj file.', '请选择 STL 或 OBJ 文件。'),
    triangles: t(
      'Simplify the mesh to ≤50,000 triangles per file.',
      '请将每个文件简化到 5 万个三角面以内。',
    ),
    invalid: t(
      'Unable to read this mesh. Re-export as a triangulated STL or OBJ.',
      '网格读取失败，请重新导出三角化的 STL 或 OBJ。',
    ),
    coordinates: t(
      'Invalid or excessively large coordinates.',
      '模型坐标无效或过大。',
    ),
    degenerate: t(
      'Empty mesh or zero-area faces. Repair the mesh before import.',
      '存在空网格或零面积三角形，请修复后导入。',
    ),
    transform: t(
      'Check rotation, units and offsets.',
      '请检查轴向、单位和偏移量。',
    ),
    pair: t(
      'Position the closed pair on opposite sides of X = 0, without crossing it.',
      '请将闭合的左右夹指分别放在 X = 0 两侧，三角面不能穿过中面。',
    ),
    range: t(
      'Check the units. This lab accepts coordinates up to ±5,000 mm.',
      '请核对单位。平台仅接收 ±5,000 mm 范围内的模型。',
    ),
    missing: t('Choose a mesh for each slot.', '请为每个位置选择模型文件。'),
  }
  return messages[e.code || e.message] || messages.invalid
}

export function meshDialog(t, apply, partZ) {
  const dialog = document.createElement('dialog')
  dialog.className = 'mesh-dialog'
  dialog.setAttribute('aria-labelledby', 'meshTitle')
  document.body.append(dialog)
  const right = t('Right jaw', '右指'),
    left = t('Left jaw', '左指')
  let items = [],
    seq = 0
  dialog.innerHTML = `<form><div class="pop-title"><h2 id="meshTitle">${t('Import fingers', '导入夹指模型')}</h2><button type="button" class="close" aria-label="${t('Close', '关闭')}">×</button></div>
 <p>${t('Use closed finger geometry without the drive, base or workpiece. Files stay in this browser.', '仅导入闭合姿态的夹指，去掉电机、底座和工件。文件只在当前浏览器中处理。')}</p>
 <label class="field wide">${t('File arrangement', '文件类型')}<select id="mode"><option value="right">${t('One right finger · mirror for left', '一只右指，自动镜像左指')}</option><option value="left">${t('One left finger · mirror for right', '一只左指，自动镜像右指')}</option><option value="pair">${t('Two fingers in a single file · split at X = 0', '一份文件含双指，沿 X = 0 分开')}</option><option value="two">${t('Two independent files', '左右指各一份文件')}</option></select></label>
 <div id="slots"></div>
 <details><summary>${t('Alignment guide', '怎样放置模型？')}</summary><p>${t('World coordinates in mm. Table Y = 0. Pivots lie on Z = 0, at ± half the shaft spacing along X. Fingers point along +Z. Right finger occupies +X. Transforms run in order of units, up axis, flip, yaw, then translation. Auto-align uses a 1 mm floor gap, centres Z on the part and leaves a 10 mm closed gap between mirrored fingers. Adjust these estimates to match your mount.', '世界坐标单位为 mm，桌面 Y = 0。两轴在 Z = 0、X = ±轴距的一半。夹指朝 +Z，右指位于 +X。依次应用单位、向上轴、翻转、偏航和位移。自动对齐会把模型底部放在桌面上方 1 mm，Z 中心对准工件，单指按闭合后双指间隙 10 mm 放置。请按实际安装位置修正。')}</p></details>
 <div id="mesh-alert" role="alert"></div>
 <div class="pop-buttons"><button id="cancel" type="button" class="soft">${t('Cancel', '取消')}</button><button id="applyModel" type="submit" class="primary">${t('Use model', '应用并测试')}</button></div>
 </form>`
  const $ = (s) => dialog.querySelector(s)
  const close = () => {
    seq++
    dialog.close()
    dialog.remove()
  }
  $('.close').onclick = $('#cancel').onclick = close
  dialog.oncancel = close
  const issue = (e) => ($('#mesh-alert').textContent = e ? message(e, t) : '')
  function slots() {
    seq++
    const mode = $('#mode').value
    items = (
      mode === 'two'
        ? [left, right]
        : [
            mode === 'pair'
              ? t('Finger pair', '夹指对')
              : mode === 'left'
                ? left
                : right,
          ]
    ).map((label) => ({ label, pose: {} }))
    $('#slots').innerHTML = items
      .map(
        ({ label }, i) => `<section class="slot">
  <label class="upload-slot">${label} · STL / OBJ <small>8 MiB · ≤50k △</small><input required id="mesh${i}" type="file" accept=".stl,.obj"></label>
  <div class="meshInfo"></div>
  <div class="fields three">
  <label>${t('Units', '单位')}<select name="scale"><option value="1">mm</option><option value="10">cm</option><option value="1000">m</option><option value="25.4">in</option></select></label>
  <label>${t('Up', '向上轴')}<select name="up"><option>Y</option><option>Z</option><option>X</option></select></label>
  <label>${t('Yaw', '偏航')} °<input name="yaw" type="number" required step="any" min="-360" max="360" value="0"></label>
  ${['dx', 'dy', 'dz'].map((k) => `<label>Δ${k[1].toUpperCase()} (mm)<input name="${k}" type="number" required step="any" min="-5000" max="5000" value="0"></label>`).join('')}</div>
  <div class="row"><label class="inline"><input type="checkbox" name="flip">${t('Flip vertically', '上下翻转')}</label><button class="link auto" type="button">${t('Auto-align', '自动对齐')}</button></div></section>`,
      )
      .join('')
    dialog.querySelectorAll('.slot').forEach((slot, i) => {
      const item = items[i],
        field = (k) => slot.querySelector('[name="' + k + '"]')
      const file = slot.querySelector('[type=file]')
      const ticket = seq
      function update() {
        const info = slot.querySelector('.meshInfo')
        info.textContent = ''
        issue(null)
        if (!item.mesh) return
        try {
          const p = item.pose
          for (const k of ['scale', 'dx', 'dy', 'dz', 'yaw'])
            p[k] = field(k).value === '' ? NaN : Number(field(k).value)
          p.up = field('up').value
          p.flip = field('flip').checked
          const b = bounds(transformMesh(item.mesh, p))
          info.textContent =
            b.triangles +
            ' △ · ' +
            (b.closed ? t('Closed', '闭合') : t('Check edges', '需复核边缘')) +
            ' · ' +
            b.size.map((n) => n.toFixed(1)).join(' × ') +
            ' mm\n' +
            ['X', 'Y', 'Z']
              .map(
                (k, j) =>
                  k + ' ' + b.min[j].toFixed(1) + '…' + b.max[j].toFixed(1),
              )
              .join(' · ')
        } catch (e) {
          issue(e)
        }
      }
      file.onchange = async () => {
        const f = file.files[0]
        item.mesh = null
        update()
        if (!f) return
        try {
          if (f.size > MAX_FILE_BYTES) throw Error('size')
          const data = await f.arrayBuffer()
          if (file.files[0] !== f || seq !== ticket) return
          item.mesh = parseMesh(data, f.name)
          update()
        } catch (e) {
          issue(e)
        }
      }
      slot
        .querySelectorAll('select,input:not([type=file])')
        .forEach((el) => (el.onchange = update))
      slot.querySelector('.auto').onclick = () => {
        if (!item.mesh) return issue(Error('missing'))
        try {
          update()
          const b = bounds(
            transformMesh(item.mesh, { ...item.pose, dx: 0, dy: 0, dz: 0 }),
          )
          const dx =
            mode === 'pair'
              ? -(b.min[0] + b.max[0]) / 2
              : item.label === left
                ? -5 - b.max[0]
                : 5 - b.min[0]
          const shifts = [dx, 1 - b.min[1], partZ - (b.min[2] + b.max[2]) / 2]
          ;['dx', 'dy', 'dz'].forEach(
            (k, n) => (field(k).value = Number(shifts[n].toFixed(4))),
          )
          update()
        } catch (e) {
          issue(e)
        }
      }
    })
    issue(null)
  }
  $('#mode').onchange = slots
  slots()
  $('form').onsubmit = (e) => {
    e.preventDefault()
    if (items.some((i) => !i.mesh)) return issue(Error('missing'))
    try {
      const model = compile($('#mode').value, items)
      apply(model)
      close()
    } catch (err) {
      issue(err)
    }
  }
  dialog.showModal()
}
