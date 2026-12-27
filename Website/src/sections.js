export function sections({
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
}) {
  let a = state.page
  let gallery = `<section class="block"><h2>${t('Prototype archive', '实物图集')}</h2><div class="gallery">${photoNames()
    .map((s, i) => photo(i, s))
    .join('')}</div></section>`
  const table = (headers, rows) =>
    `<div class="table"><table><thead><tr>${headers.map((s) => '<th>' + s + '</th>').join('')}</tr></thead><tbody>${rows.map((row) => '<tr>' + row.map((s) => '<td>' + s + '</td>').join('') + '</tr>').join('')}</tbody></table></div>`
  if (a === 'assembly')
    return (
      `<section class="block duo">${photo(2, t('Underside · gear pair', '底部 · 齿轮副'))}<div>${tag(t('Drive path', '传动路径'))}<h2>${t('One input, two arms', '单输入，双摇臂')}</h2><p>${t('The servo drives one pivot. A pair of external gears turns the opposite arm in reverse. In this reconstruction each scoop is fixed to its arm at two fasteners. Opening makes a V, so the front travels farther than the rear.', '舵机驱动一侧转轴，外啮合齿轮使另一侧反向转动。模型中每片铲斗由两个紧固点固定在摇臂上，因此张开呈 V 形，前端比后端移动得更远。')}</p><p>${t('The 20 mm shaft spacing, equal gearing, fastener locations and 35° stop are illustrative. The lift mechanism belongs to the course rig.', '轴距 20 mm、等齿数、孔位与 35° 限位均为示意值。升降结构属于课程试验台。')}</p></div></section>` +
      gallery
    )
  if (a === 'analysis')
    return `<section class="block">${tag(t('Instantaneous estimates', '瞬时理论估算'))}<h2>${t('Motion and force', '运动与力')}</h2><div id="numbers"></div><div class="duo" id="diagram"></div><div class="sliders">${getControl('torque', 'Input torque', '输入扭矩', 0.02, 0.25, 0.01, 'N·m')}${getControl('efficiency', 'Drive efficiency', '传动效率', 0.2, 1, 0.01, '')}${getControl('speed', 'Angular speed', '角速度', 5, 150, 5, '°/s')}</div><div id="curves"></div><div class="duo"><div><h3>${t('Rotate the lip about its shaft', '铲边绕轴转动')}</h3><code>g(θ) = 20 + (g₀ − 20) cos θ + 2z sin θ</code><p>${t('All lengths are in mm. g₀ is the closed slot. z is the original distance forward from the pivot to the section of interest. Use z = 12 + L/2 for the midpoint. The gap speed is Jω, where J = dg/dθ and ω is in rad/s.', '长度单位为 mm。g₀ 是闭合缝宽，z 是闭合时该截面到转轴的前向距离。中点 z = 12 + L/2。缝宽变化率为 Jω，其中 J = dg/dθ，ω 单位为 rad/s。')}</p></div><div><h3>${t('Virtual work', '虚功关系')}</h3><code>F = 1000 ητ / J</code><p>${t('Equal lateral loads at the two midpoints do work across the total gap. η accounts for losses. τ is the assumed input torque in N·m. ¹Force ratio uses τ / 0.01 m as the input force. Speed and torque are independent scenarios. This cannot rate the motor or predict a jam.', '两侧中点等大横向力对总间距做功。η 为效率，τ 是假设的输入扭矩，单位 N·m。¹力比以 τ / 0.01 m 为输入力。速度与扭矩分开估算，不能据此评定舵机能力或预测卡球。')}</p></div></div></section>`
  if (a === 'design')
    return `<section class="block"><h2>${t('Compare the four presets', '四版预设对比')}</h2>${table(
      t(
        [
          'Preset',
          'Guard',
          'Width',
          'Length',
          'Solid pair',
          'Fill proxy',
          'Trade-off',
        ],
        ['预设', '挡板', '宽', '长', '实体体积', '容积估算', '代价'],
      ),
      variants.map((v, i) => {
        let p = { ...baseline, ...v },
          k = evaluate(p, 0)
        return [
          'V' + (i + 1) + ' · ' + names()[i],
          p.guard + ' mm',
          p.width + ' mm',
          p.length + ' mm',
          fmt(k.material / 1000, 2) + ' cm³',
          Math.floor(k.capacity),
          t(
            [
              'Uncalibrated',
              'Entry obstruction',
              'New hole offset',
              'More sweep space',
            ],
            ['未标定', '可能阻碍进球', '安装孔偏移', '扫掠空间增加'],
          )[i],
        ]
      }),
    )}<div id="curves"></div><p>${t('The fill proxy uses two rectangular interiors, excludes the central slot and assumes a 55% fill fraction. Pellet mass uses a density of 1,400 kg/m³. Wall ends, bridging and local packing are unresolved. Solid volume estimates material demand before infill. The longer scoop requires a clearance check even if it collects more in simulation.', '容积估算采用两个矩形内腔，排除中缝，假设填充率为 55%，球密度为 1,400 kg/m³。未建模端部缺口、架桥与局部堆积。实体体积未扣除打印填充空隙。加长铲斗即使在模拟中收球更多，也需复核运动空间。')}</p></section>`
  if (a === 'lab') {
    let data = assets.summary
    const controlRows = assets.controls
      .trim()
      .split(/\r?\n/)
      .map((r) => r.split(','))
    const avg = (group, col) => {
      const rows = controlRows.filter((r) => r[0] === group)
      return fmt(
        rows.reduce((s, r) => s + Number(r[controlRows[0].indexOf(col)]), 0) /
          rows.length,
      )
    }
    return `<section class="block">${tag(t('Simulation only  /  Five seeds per design', '仅为仿真  /  每版五组种子'))}<h2>${t('Where pellets went', '球去了哪里')}</h2>
 <div class="duo"><div>${data.map((d) => `<div class="bars"><strong>${d.design}</strong><div><div style="width:${(d.meanPickup / 60) * 100}%">${fmt(d.meanPickup)}</div><div style="width:${(d.meanDelivered / 60) * 100}%">${fmt(d.meanDelivered)}</div></div></div>`).join('')}<p>■ ${t('Lifted', '提起')}　<em>■</em> ${t('Delivered · mean count', '交付 · 均值')}</p></div>
 <div><h3>${t('Track the same pellets', '追踪同一批球')}</h3><p>${t('132 spheres start in one layer with both descent paths clear. The solver checks which pellets are aboard after lift, still aboard on arrival and in the receiver after release. Some stay in the scoops after opening.', '132 颗球单层布置，预留下降路径。求解器依次检查提起时在铲内、抵达后仍在铲内、释放后落进目标箱的小球。张开后仍可能有球滞留。')}</p><p>${t('In the main comparison, the two-bin path, 2.64 s cycle, full-span end guards and 32° opening simplify the course setup. The data cannot establish real performance.', '主实验的双箱路径、2.64 秒周期、无退让的端挡板和 32° 开角均是对实物的简化。数据不能证明真实表现。')}</p></div></div>
 ${table(
   t(
     [
       'Design',
       'Runs',
       'Lifted ± SD',
       'Lost',
       'Delivered ± SD',
       'Retained',
       'Delivered / lifted',
     ],
     [
       '版本',
       '次数',
       '提起 ± 样本标准差',
       '途中损失',
       '交付 ± 样本标准差',
       '保留率',
       '交付 / 提起',
     ],
   ),
   data.map((d) => [
     d.design,
     d.n,
     fmt(d.meanPickup) + ' ± ' + fmt(d.sdPickup, 2),
     fmt(d.meanLost),
     fmt(d.meanDelivered) + ' ± ' + fmt(d.sdDelivered, 2),
     pct(d.retention),
     pct(d.delivery),
   ]),
 )}
 <h3>${t('Change just one feature', '一次只改变一个特征')}</h3>
 ${table(
   t(
     ['Matched control', 'Lifted', 'Lost in transit', 'Delivered'],
     ['配对对照', '提起', '途中损失', '交付'],
   ),
   [
     [
       t('V1 · 5.4 mm slot, 10 mm guards', 'V1 · 5.4 mm 缝，10 mm 挡板'),
       fmt(data[0].meanPickup),
       fmt(data[0].meanLost),
       fmt(data[0].meanDelivered),
     ],
     ...[
       ...new Set(
         controlRows
           .slice(1)
           .map((row) => row[0])
           .filter((n) => n !== 'V1'),
       ),
     ].map((key) => [
       key === 'no-guard'
         ? t('Remove guards', '移除挡板')
         : t('Widen slot to 6.6 mm', '缝宽改为 6.6 mm'),
       ...['pickup', 'lost', 'delivered'].map((c) => avg(key, c)),
     ]),
   ],
 )}
 <p>${t('The controls suggest distinct escape routes. They do not test jamming. The solver prescribes jaw motion and permits small contact overlaps. Read the methods before comparing designs.', '对照结果提示了不同的漏球路径。仿真强制执行夹爪运动，接触允许少量穿透，不能据此检验卡球。比较前请阅读方法说明。')}</p><div class="actions">${btn('controls', icon(Download) + t('Controls CSV', '对照 CSV'), 'secondary')}${btn('json', icon(Download) + t('Replay JSON', '回放 JSON'), 'secondary')}</div></section>`
  }
  return (
    gallery +
    `<section class="block duo"><div><h3>${t('Scope and authorship', '范围与分工')}</h3><p>${t('Lixun Lin designed, printed, assembled and tested the physical end effector. The rail system was course equipment. AI assisted with the digital reconstruction, code, analysis, experiments and documentation.', '林同学完成实物末端执行器的设计、打印、组装与测试。导轨系统是课程设备。数字复原、代码、计算、仿真实验及文档由 AI 协助完成。')}</p><p>${t('No original CAD, torque trace, calibrated dimensions or repeated hardware trials are available. Measure the closed slot under load and log spill, jams and delivered counts before choosing a redesign.', '缺少原始 CAD、扭矩记录、尺寸标定与重复实物试验。选择改进方案前，应测量负载下的缝宽，记录溢出、卡球和交付量。')}</p></div>
 <div><h3>${t('Reproduce from the source package', '用源码包复现')}</h3><code>npm ci && npm test && npm start</code><p>${t('See CAD/ for drawings, Experiments/ for MuJoCo runs and Documentation/ for the engineering report. The GitHub link opens the course repository. The overview scrubs a subset of V1 pellets through closure in either direction. It uses full end guards. Assembly mode shows the 3 mm setback.', 'CAD/ 包含图纸，Experiments/ 包含 MuJoCo 实验，Documentation/ 包含工程报告。GitHub 链接指向原始课程项目。概览按开角正反向回放 V1 合拢阶段的部分小球，端挡板延伸至铲口。装配模式保留 3 mm 退距。')}</p><code>python Experiments/run.py --batch --repeat 5</code></div></section>`
  )
}
