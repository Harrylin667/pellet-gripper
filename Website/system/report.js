const f = (v, dp = 2) =>
  Number.isFinite(v) ? String(Number(v.toFixed(dp))) : '—'
export function names(t) {
  return {
    pass: t('Screen passed', '预检通过'),
    fail: t('Outside limits', '超出条件'),
    review: t('Review needed', '需要复核'),
    flat: t('Flat', '平爪'),
    groove: t('V-groove', 'V 槽'),
    mini: t('Mini V', '窄 V 槽'),
    custom: t('My design', '自定义'),
    cylinder: t('Cylinder', '圆柱'),
    box: t('Block', '方块'),
    hex: t('Hex prism', '六角柱'),
    vision: t('Vision', '视觉定位'),
    geometry: t('Contact', '几何接触'),
    force: t('Grip force', '夹持力'),
    motion: t('Motion', '运动与时间'),
    scan: t('Locate', '定位'),
    close: t('Close', '合拢'),
    raise: t('Lift', '抬升'),
    move: t('Move', '横移'),
    lower: t('Lower', '下降'),
    release: t('Release', '释放'),
    pinch: t('Grip', '夹住'),
    lift: t('Lift', '提起'),
    place: t('Transfer', '搬运放下'),
  }
}
export function cause(t, item, r) {
  const { id, side } = item
  const label = side
    ? (side === 'left' ? t('Left', '左侧') : t('Right', '右侧')) + ' · '
    : ''
  const text = {
    fov: t(
      'The part falls outside the field. Recenter the camera or raise it.',
      '工件超出视野，请调整光轴位置或升高镜头。',
    ),
    clearance: t(
      'The part may reach the lens during motion. Check the fixed camera position and housing clearance.',
      '工件运动范围可能碰到镜头，请核对固定相机的位置与外壳间隙。',
    ),
    pixels: t(
      'Too few pixels across the part. Use higher resolution or move closer.',
      '工件成像过小，请提高分辨率或降低镜头高度。',
    ),
    error: t(
      'Estimated localization error exceeds the tolerance. Check calibration and image scale.',
      '定位误差超过容差，请复查标定和像素比例。',
    ),
    openmesh: t(
      'Open or inconsistently oriented triangles. Check the mesh before trusting contact.',
      '网格存在开放边或面朝向不一致，请修复模型再核对接触。',
    ),
    floor: t(
      'A finger starts below the table. Adjust its Y offset.',
      '夹指低于桌面，请修正导入模型的 Y 偏移。',
    ),
    height: t(
      'No common vertical overlap. Check the part height and finger elevation.',
      '工件与双指没有共同的高度区间，请核对安装高度。',
    ),
    heightMismatch: t(
      'The two first contacts occur at different heights. Check for tipping or adjust finger elevation.',
      '双指首次接触高度错开，请调整安装高度或复核倾覆风险。',
    ),
    approx: t(
      'The mesh exceeds the collision check budget. Simplify and rerun.',
      '模型过于复杂，未能完成干涉检查。请简化后重试。',
    ),
    collision: t(
      'Fingers intersect during closure. Check the closed pose and pivot spacing.',
      '两指在合拢时相交，请核对闭合姿态与轴距。',
    ),
    blocked: t(
      'Initial pose overlaps the part. Increase the opening or reposition the part.',
      '初始开口已与工件干涉。请增大张开角，或移动工件。',
    ),
    miss: t(
      'Cannot reach the part. Reduce the closed gap or change its position.',
      '闭合到限位仍碰不到工件。请减小闭合间隙，或调整工件位置。',
    ),
    limit: t(
      'Less than 0.2° of closing reserve. Check backlash and print tolerances.',
      '接触时距限位不足 0.2°。请核对齿隙和打印公差。',
    ),
    opposed: t(
      'The contacts do not form a usable opposing pair. Check placement.',
      '未找到可用于对夹估算的接触点，请检查摆放位置。',
    ),
    moment: t(
      'The contact line misses the centre. Check tipping or self-centring.',
      '接触连线偏离工件中心，需复核倾覆或自动对中。',
    ),
    cone: t(
      'The simplified contact directions leave insufficient friction. Verify edge contacts, self-centring and surface grip.',
      '按简化接触方向估算，摩擦余量不足。请复核棱边接触、多点对中和表面摩擦。',
    ),
    weak: t(
      'Working torque below the estimated requirement. Reduce mass or increase available torque.',
      '工作扭矩低于估算需求。请减轻工件，或提高可用扭矩。',
    ),
    liftAxis: t(
      'Closing motors alone cannot lift. Add a lift axis or choose Grip.',
      '仅靠两台夹指电机不能抬升。请增加升降轴，或将任务改为「夹住」。',
    ),
    travelAxis: t(
      'A transfer needs a horizontal axis.',
      '搬运任务需要水平运动机构。',
    ),
    liftRange: t(
      'The required lift exceeds the available stroke.',
      '抬升高度超过升降轴行程。',
    ),
    travelRange: t(
      'Travel exceeds the available horizontal stroke.',
      '横移距离超过滑台行程。',
    ),
    slow: t(
      'The estimated time exceeds the budget. Check the loaded speeds and travel.',
      '预计时间超出限制，请核对负载转速与行程。',
    ),
  }
  return (
    label +
    (text[id] || id) +
    (id === 'weak'
      ? ' ≥ ' + f(r.grip?.torque?.[side === 'left' ? 0 : 1], 3) + ' N·cm'
      : '')
  )
}
export function report(c, r, t, icon) {
  const n = names(t),
    g = r.geometry,
    v = r.camera,
    a = r.grip,
    clock = r.clock
  const angle = (j) =>
    j.status === 'contact'
      ? f(j.angle, 3) + '°'
      : j.status === 'miss'
        ? t('Miss', '未触及')
        : t('Blocked', '干涉')
  const groups = ['vision', 'geometry', 'force', 'motion']
  function state(key) {
    const flags = r.problems.filter((x) => x.group === key)
    if ((key === 'vision' && !v.enabled) || (key === 'force' && !a))
      return 'off'
    if (flags.some((x) => x.level === 'fail')) return 'fail'
    return flags.length ? 'review' : 'pass'
  }
  const metrics = {
    vision: v.enabled
      ? v.inside
        ? f(v.pixels, 1) + ' px'
        : t('Cropped', '超出视野')
      : t('Jig', '治具'),
    geometry: angle(g.left) + ' / ' + angle(g.right),
    force: a?.demand ? f(a.ratio) + '×' : '—',
    motion: f(clock.time) + ' s',
  }
  const captions = {
    vision: v.enabled
      ? t('Est. error ', '估计误差 ') + f(v.error, 3) + ' mm'
      : t('Skipped', '未启用相机'),
    geometry: t('First touch · L / R', '首次接触 · 左 / 右'),
    force: t('Available / required', '可用夹力 / 需求夹力'),
    motion: t('Budget ', '限时 ') + c.task.deadline + ' s',
  }
  const roundUp = (value, decimals = 3) =>
    Math.ceil(value * 10 ** decimals) / 10 ** decimals
  const requiredPair = (values, unit) =>
    values ? values.map((v) => roundUp(v)).join(' / ') + ' ' + unit : '—'
  const facts = {
    vision: v.enabled
      ? [
          [
            t('Field at part top', '工件顶面视野'),
            f(v.spanX, 1) + ' × ' + f(v.spanZ, 1) + ' mm',
          ],
          [t('Sample pitch', '像素对应距离'), f(v.mm, 4) + ' mm/px'],
          [
            t('Short side / minimum', '成像短边 / 要求'),
            f(v.pixels, 1) + ' / ' + c.camera.minPixels + ' px',
          ],
          [
            t('Min. resolution at this aspect', '同宽高比最低分辨率'),
            r.sizing.resolution ? r.sizing.resolution.join(' × ') + ' px' : '—',
          ],
          [
            t('Imaging height range', '成像允许高度范围'),
            v.minDist > v.maxDist
              ? t('No overlap', '无可用区间')
              : f(v.minDist, 1) + '–' + f(v.maxDist, 1) + ' mm',
          ],
        ]
      : [],
    geometry: [
      [t('Contact angles · L / R', '接触角 · 左 / 右'), metrics.geometry],
      [
        t('Pivot radii · L / R', '接触半径 · 左 / 右'),
        [g.left, g.right]
          .map((j) => (j.status === 'contact' ? f(j.lever, 1) : '—'))
          .join(' / ') + ' mm',
      ],
      [t('Table clearance', '离桌间隙'), f(g.floor, 3) + ' mm'],
      [t('Vertical overlap', '共同高度区间'), f(g.overlap, 2) + ' mm'],
      [
        t('Contact height gap', '接触高度错开量'),
        g.contactHeightGap == null ? '—' : f(g.contactHeightGap, 3) + ' mm',
      ],
    ],
    force: a
      ? [
          [
            t('Output · L / R', '输出夹力 · 左 / 右'),
            f(a.left, 3) + ' / ' + f(a.right, 3) + ' N',
          ],
          [
            t('Per jaw required', '单侧需求含余量'),
            a.demand ? f(a.demand, 3) + ' N' : '—',
          ],
          [
            t('Torque needed · L / R', '所需扭矩 · 左 / 右'),
            requiredPair(r.sizing.torque, 'N·cm'),
          ],
          [
            t('Model mass ceiling', '模型载荷上限'),
            r.sizing.massGrams === null
              ? '—'
              : Math.floor(r.sizing.massGrams * 100) / 100 + ' g',
          ],
          [
            t('Vertical friction factor', '竖直可用摩擦系数'),
            f(a.muVertical, 3),
          ],
        ]
      : [],
    motion: [
      [t('One camera frame', '一帧采集'), f(clock.durations.scan, 3) + ' s'],
      [t('Closing duration', '合拢时间'), f(clock.durations.close, 3) + ' s'],
      [
        t('Lift / slide time', '抬升 / 横移'),
        f(clock.durations.raise, 3) + ' / ' + f(clock.durations.move, 3) + ' s',
      ],
      [
        t('Min. rpm · L / R', '限时最低转速 · 左 / 右'),
        requiredPair(r.sizing.rpm, 'rpm'),
      ],
      [t('Total planned time', '任务计划总时长'), f(clock.time, 3) + ' s'],
    ],
  }
  const first = r.problems.find((x) => x.level === 'fail') || r.problems[0]
  const label = (k) =>
    state(k) === 'off' ? t('Skipped', '未判断') : n[state(k)]
  const badge = (k) =>
    icon(
      { pass: 'check', review: 'alert', fail: 'cross', off: 'dash' }[state(k)],
      16,
    )
  const head = `<div role="status" class="result-head ${r.status}"><span class="signal">${icon(r.status === 'pass' ? 'check' : r.status === 'review' ? 'alert' : 'cross', 20)}</span><div><b>${n[r.status]}</b><p>${first ? cause(t, first, r) : t('Nominal setup meets the model checks. Confirm on a bench.', '当前参数满足简化模型条件，仍需实物验证。')}</p></div></div>`
  const metricsHtml = `<div class="metrics">${groups.map((k) => `<button data-goto="${k}" class="${state(k)}"><small>${badge(k)}${n[k]}</small><b>${metrics[k]}</b><span>${captions[k]}</span></button>`).join('')}</div>`
  const detail = groups
    .map((k, i) => {
      const issues = r.problems.filter((a) => a.group === k)
      return `<article id="check-${k}" class="${state(k)}">
   <div class="row"><h3>${n[k]}</h3><span class="status">${badge(k)}${label(k)}</span></div>
   ${issues.map((a) => `<p class="issue">${cause(t, a, r)}</p>`).join('')}
   <dl>${facts[k].map(([name, val]) => `<div><dt>${name}</dt><dd>${val}</dd></div>`).join('')}</dl>
   ${facts[k].length ? '' : `<p>${k === 'vision' ? t('Fixture positioning assumed.', '按治具定位处理。') : t('Two opposing contacts are required.', '需先获得双侧有效接触。')}</p>`}
   <button class="link" data-tab="${['camera', 'jaws', 'motors', 'task'][i]}">${t('Adjust', '调整参数')} ${icon('arrow', 14)}</button>
   </article>`
    })
    .join('')
  return { head: head + metricsHtml, detail }
}

export function method(t) {
  return `<details class="method"><summary>${t('How this estimate works', '计算方法与适用边界')}</summary>
 <p>${t('This is a local feasibility check for two independently controlled rotary fingers. It predicts first contact with a stationary, upright, uniform part. The motor bodies, brackets and table in the preview are illustrative. The motion is a kinematic preview.', '平台在浏览器内预检两台独立旋转电机控制的夹指。假定工件静止、直立、质量均匀。电机外壳、支架和台面为示意，动画按计划姿态播放。')}</p>
 <p>${t('An unobstructed top-down pinhole view is assumed before pickup. At part height h the image spans 2(H − h) tan(FOV/2). We check coverage, minimum caliper width and assumed pixel error. A lens inside the swept part bounds triggers review. Check camera housing clearance, focus, detection accuracy, distortion and occlusion separately.', '抓取前按无遮挡的垂直针孔投影计算，工件顶面视野宽度为 2(H − h) tan(FOV/2)。检查覆盖范围、实际短边成像和给定像素误差。镜头中心落入工件运动包围范围会提示复核。相机外壳间隙、对焦、识别精度、畸变和遮挡需另行验证。')}</p>
 <p>${t('Mesh triangles are clipped to the part height and swept against its footprint. Finger interference is sampled at most 0.5° apart. Thin contacts can be missed. Near-stop reserve below 0.2° is flagged. Motor and fastener interference is outside this model.', '将夹指三角面裁剪至工件高度范围，沿转轴求与工件轮廓的首次接触。两指互撞检查的角度采样间隔不超过 0.5°，极薄特征仍可能漏检。距限位不足 0.2° 会提示复核。未检查电机和紧固件干涉。')}</p>
 <p>${t('Force per side is estimated as ητ/r using a full pivot radius. Use the weaker side. We project the contact chord onto the object normals, using a bisector at corners. With minimum alignment b, remaining vertical friction factor is √((1 + μ²)b² − 1). A negative radicand needs review.', '每侧按 ητ/r 估算夹力，r 为完整接触半径，取两侧较小值。按工件法线与接触连线的最小方向余弦 b 估算竖向可用摩擦系数 √((1 + μ²)b² − 1)，棱角处取法线角平分线。根号内为负时需复核。')}</p>
 <p>${t('Lift and transfer use a conservative per-side demand S × max(Fmin, m[(g + ay)/(2μv) + ax]). Grip alone requires S × Fmin. The table motion is prescribed, with quintic rest-to-rest timing and one camera frame. Electronics, acceleration torque, slip, compliance, self-centring, force closure, object damage, return stroke and real motor heating are not simulated.', '抬升或搬运的单侧需求取 S × max(Fmin, m[(g + ay)/(2μv) + ax])，只夹住时取 S × Fmin。运动用五次平滑曲线并计入一帧采集时间。未模拟供电与驱动、加速扭矩、打滑、柔性、自对中、力闭合、损伤、回程和发热。')}</p>
 <p>${t('Sizing holds the other inputs fixed. Resolution preserves the current aspect ratio. Minimum loaded speeds divide the available time between closing and any reopening. The mass ceiling covers grip only. Verify torque and speed at the same operating point. A dash indicates an unavailable or inapplicable estimate.', '各项选型参考单独计算，其余参数不变。最低分辨率保持当前宽高比。最低负载转速按限时扣除拍摄和滑台运动后分配给合拢与释放的时间计算。载荷上限只考虑夹持。请同时核对电机在该转速下能提供的工作扭矩。横线表示无法估算或不适用。')}</p>
 </details>`
}
