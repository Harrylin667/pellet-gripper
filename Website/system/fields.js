import { get, limits } from './config.js'
export function panel({ c, tab, t, model, hasCustom, icon, torqueUnit }) {
  const p = c.part,
    s = c.task,
    k = c.camera
  const grid = (...items) => `<div class="fields">${items.join('')}</div>`
  const hint = (text) => `<p class="hint">${text}</p>`
  const more = (label, body, open = false) =>
    `<details ${open ? 'open' : ''}><summary>${label}</summary><div class="advanced">${body}</div></details>`
  const options = (path, label, list) =>
    `<label class="field">${label}<select data-config="${path}">${list.map(([v, caption]) => `<option value="${v}" ${get(c, path) === v ? 'selected' : ''}>${caption}</option>`).join('')}</select></label>`
  const num = (path, label, unit = '') => {
    const [lo, hi, integer] = get(limits, path)
    const conversion =
      path.endsWith('.torque') && torqueUnit === 'kg' ? 9.80665 : 1
    return `<label class="field">${label}<span class="measure"><input type="number" required data-config="${path}" data-factor="${conversion}" step="${integer ? 1 : 'any'}" min="${lo / conversion}" max="${hi / conversion}" value="${conversion === 1 ? get(c, path) : +(get(c, path) / conversion).toPrecision(9)}" aria-label="${label} ${unit}"><span>${unit}</span></span></label>`
  }
  const segments = (path, list) =>
    `<div class="segments">${list.map(([id, label, ic]) => `<button data-choice="${path}" data-value="${id}" aria-pressed="${get(c, path) === id}">${ic ? icon(ic, 18) : ''}${label}</button>`).join('')}</div>`
  const scan = `<button type="button" data-act="scan" class="link scan-link">${icon('camera', 16)}${t('Scan parts', '识别工件')}</button>`
  const title = (x) => `<h3>${x}</h3>`
  if (tab === 'task')
    return (
      `<div class="row">${title(t('Workpiece', '目标工件'))}${scan}</div>` +
      segments('part.shape', [
        ['cylinder', t('Cylinder', '圆柱'), 'cylinder'],
        ['box', t('Block', '方块'), 'cube'],
        ['hex', t('Hex', '六角柱'), 'hex'],
      ]) +
      grid(
        num(
          'part.width',
          p.shape === 'cylinder'
            ? t('Diameter', '直径')
            : p.shape === 'hex'
              ? t('Across flats', '对边宽')
              : t('Width', '宽度'),
          'mm',
        ),
        num('part.height', t('Height', '高度'), 'mm'),
        ...(p.shape === 'box'
          ? [num('part.depth', t('Depth', '纵深'), 'mm')]
          : []),
        num('part.mass', t('Mass', '质量'), 'g'),
        num('part.mu', t('Contact friction', '接触摩擦系数'), 'μ'),
        ...(p.shape !== 'cylinder'
          ? [num('part.yaw', t('Part yaw', '摆放偏角'), '°')]
          : []),
      ) +
      title(t('Task', '夹取任务')) +
      segments('task.mode', [
        ['pinch', t('Grip', '夹住')],
        ['lift', t('Lift', '提起')],
        ['place', t('Transfer', '搬运放下')],
      ]) +
      (s.mode !== 'pinch'
        ? options(
            'task.stage',
            t('Available motion axes', '可用的额外运动机构'),
            [
              ['none', t('No carriage · jaws only', '无滑台，仅两台夹爪电机')],
              ['y', t('Lift axis only', '仅升降轴')],
              ['xz', t('Lift + horizontal slide', '升降轴 + 水平滑台')],
            ],
          )
        : '') +
      (s.mode === 'pinch'
        ? grid(
            num('task.grip', t('Min squeeze / jaw', '单侧最小夹力'), 'N'),
            num('task.deadline', t('Time budget', '限定用时'), 's'),
          )
        : grid(
            num('task.lift', t('Lift', '抬升'), 'mm'),
            s.mode === 'place'
              ? num('task.travel', t('Travel +X', '横移 +X'), 'mm')
              : num('task.deadline', t('Time budget', '限定用时'), 's'),
          )) +
      more(
        t('Placement & margins', '摆放位置与余量'),
        grid(
          num('part.x', t('Part centre X', '中心 X'), 'mm'),
          num('part.z', t('Part centre Z', '中心 Z'), 'mm'),
          num('task.margin', t('Load factor', '载荷系数'), '×'),
          num('task.tolerance', t('Position tolerance', '定位容差 ±'), 'mm'),
          ...(s.mode === 'place'
            ? [num('task.deadline', t('Time budget', '限定用时'), 's')]
            : []),
          ...(s.mode !== 'pinch'
            ? [num('task.grip', t('Min squeeze / jaw', '单侧最小夹力'), 'N')]
            : []),
        ) +
          hint(
            t(
              'X is the closing direction. Z runs from the motor shafts to the fingertips. μ is an assumed static coefficient.',
              '沿 X 合拢，Z 从转轴指向指尖。μ 为工件与夹指之间的假定静摩擦系数。',
            ),
          ),
      ) +
      (s.mode === 'pinch'
        ? ''
        : more(
            t('Carriage limits', '滑台行程和速度'),
            grid(
              num('task.vertical', t('Lift range', '升降行程'), 'mm'),
              num('task.horizontal', t('Slide range', '水平行程'), 'mm'),
              num('task.speed', t('Top speed', '峰值速度'), 'mm/s'),
              num('task.accel', t('Acceleration', '加速度'), 'm/s²'),
            ) +
              hint(
                t(
                  'The separate carriage is assumed to carry the specified load. Its drive is not sized here.',
                  '假定外部滑台能承载该负荷。这里只检查行程与时间。',
                ),
              ),
          ))
    )
  if (tab === 'jaws')
    return (
      title(t('Finger geometry', '夹指几何')) +
      segments('jaw', [
        ['flat', t('Flat', '平爪')],
        ['groove', t('V-groove', 'V 槽')],
        ['mini', t('Mini V', '窄 V 槽')],
      ]) +
      `<button class="upload" data-act="import">${icon('upload', 25)}<strong>${t('Import your fingers', '导入自己的夹指')}</strong><span>STL / OBJ · ${t('Local only', '本地处理')}</span></button>` +
      (hasCustom
        ? `<button class="soft wide" data-choice="jaw" data-value="custom" aria-pressed="${c.jaw === 'custom'}">${t('Imported geometry', '我的夹指模型')} ${c.jaw === 'custom' ? '✓' : ''}</button>`
        : '') +
      grid(
        num('spacing', t('Shaft spacing', '电机轴距'), 'mm'),
        num('part.z', t('Part centre Z', '工件中心 Z'), 'mm'),
      ) +
      `<div class="mesh-card"><b>${c.jaw === 'custom' ? t('Imported', '已导入') : t('V2.1 geometry', 'V2.1 夹指')} · ${model.closed ? t('Closed mesh', '网格闭合') : t('Check mesh', '网格待复核')}</b>${['left', 'right'].map((j, i) => `<div>${i ? t('Right', '右') : t('Left', '左')} &nbsp; ${model.info[j].size.map((x) => +x.toFixed(2)).join(' × ')} mm · ${model.info[j].triangles} △</div>`).join('')}</div>` +
      hint(
        t(
          'Each STL represents one finger at zero angle in world coordinates. The shafts rotate around Y. The mounting arms are illustrative.',
          '用零度闭合时的世界坐标安装夹指。两轴绕 Y 旋转，图中电机与连接臂仅作示意。',
        ),
      ) +
      `<div class="row"><button class="link" data-act="sample">${icon('save', 15)}${t('Example STL', '下载示例右指 STL')}</button><button class="link" data-act="pair">${t('Export pair', '导出双指 STL')}</button></div>`
    )
  if (tab === 'motors') {
    const torque = torqueUnit === 'kg' ? 'kgf·cm' : 'N·cm'
    const row = (path, l, u) =>
      `<tr><th scope="row">${l}<small>${u}</small></th>${['left', 'right'].map((key, i) => `<td>${num(key + '.' + path, (i ? t('Right', '右') : t('Left', '左')) + ' ' + l, u)}</td>`).join('')}</tr>`
    return (
      title(t('Independent rotary drives', '独立旋转驱动')) +
      `<div class="row"><label class="inline">${t('Torque unit', '扭矩单位')}<select id="torqueUnit"><option value="N">N·cm</option><option value="kg" ${torqueUnit === 'kg' ? 'selected' : ''}>kgf·cm</option></select></label><button data-act="copy" class="link">${t('Copy L → R', '左侧复制到右侧')}</button></div>
 <table class="drives"><thead><tr><td></td><th>${t('Left', '左电机')}</th><th>${t('Right', '右电机')}</th></tr></thead><tbody>
 ${row('torque', t('Working torque', '工作扭矩'), torque)}
 ${row('rpm', t('Loaded speed', '负载转速'), 'rpm')}
 ${row('eff', t('Efficiency', '传动效率'), '%')}
 ${row('open', t('Open angle', '张开角'), '°')}
 ${row('stop', t('Closing stop', '闭合限位'), '°')}
 </tbody></table>` +
      num('spacing', t('Shaft spacing', '电机轴距'), 'mm') +
      hint(
        t(
          'Use continuous torque and speed under load at the geared output. Do not enter stall torque or free speed. For a direct output set efficiency to 100%. Both fingers stop independently at first contact.',
          '请填减速输出端的持续工作扭矩和负载转速，避免使用堵转扭矩或空载转速。直接输出可将传动效率设为 100%。假定两侧分别在首次接触时停止。',
        ),
      )
    )
  }
  return (
    `<div class="row">${title(t('Overhead camera', '俯视摄像头'))}${scan}</div>` +
    segments('camera.enabled', [
      [true, t('Vision guided', '视觉定位')],
      [false, t('Fixed jig', '固定治具')],
    ]) +
    (!k.enabled
      ? hint(
          t(
            'A fixture sets the position. The camera check is skipped.',
            '工件由治具预先定位，跳过相机检查。',
          ),
        )
      : `<div class="row format">${[
          [1280, 720],
          [1920, 1080],
          [3840, 2160],
        ]
          .map(
            ([w, h]) =>
              `<button class="soft" data-res="${w}" aria-pressed="${k.width === w && k.height === h}">${w === 3840 ? '4K' : h + 'p'}</button>`,
          )
          .join('')}</div>` +
        grid(
          num('camera.width', t('Image width', '图像宽'), 'px'),
          num('camera.height', t('Image height', '图像高'), 'px'),
          num('camera.hfov', t('Horizontal FOV', '水平视场角'), '°'),
          num('camera.distance', t('Above table', '镜头离桌高度'), 'mm'),
          num('camera.fps', t('Frame rate', '帧率'), 'fps'),
          num('camera.pixelError', t('Detection error', '检测误差 ±'), 'px'),
        ) +
        `<button data-act="cal" class="soft wide">${icon('camera', 17)}${t('Calibrate & measure from image', '照片或摄像头 · 标定与测量')}</button>` +
        more(
          t('Optical centre & requirements', '光轴位置与识别要求'),
          grid(
            num('camera.x', t('Optical axis X', '光轴 X'), 'mm'),
            num('camera.z', t('Optical axis Z', '光轴 Z'), 'mm'),
            num('camera.minPixels', t('Min. short side', '最小短边像素'), 'px'),
            num('task.tolerance', t('Position tolerance', '定位容差 ±'), 'mm'),
          ),
        ) +
        hint(
          t(
            'Set the height before calibrating. The projection assumes a clear view before the gripper approaches. Detection error is a user estimate.',
            '标定前先输入镜头离桌高度。假定抓取前无遮挡，检测误差需自行估计。',
          ),
        ))
  )
}
