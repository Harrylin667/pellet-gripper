import { masses, tools, placementScore, bracket } from './payload.js'

export function massOptions(run, grams, t) {
  const label = t('Part mass (g)', '工件质量 (g)')
  const reference = t('Auto', '基准')
  const readout = grams ? t('Fixed', '固定') : t('By density', '按密度')
  return `<div class="m-group load-pick" role="group" aria-label="${label}">
 <div class="m-label">${label}<span>${readout} · ${run.massG} g</span></div>
 <div class="m-options">${[0, ...masses].map((g) => `<button data-v2="mass:${g}" aria-pressed="${grams === g}" title="${g ? g + ' g' : t('Density 1,600 kg/m³', '密度 1,600 kg/m³')}">${g || reference}</button>`).join('')}</div>
 <div id="load-message" role="status"></div></div>`
}

// This panel only reads the checked outcome grid. Loading a trajectory is
// an explicit action, so typing a measured value never substitutes a trial.
export function payloadView({
  t,
  name,
  sketch,
  icon,
  downloadIcon,
  summary,
  source,
}) {
  let both = false
  let value = ''
  function render(host, run, grams) {
    const shape =
      name(run.object) +
      ' · ' +
      (run.object === 'cylinder' ? 'Ø ' : '') +
      run.width +
      ' mm'
    const mu = 'μ ' + run.mu.toFixed(2)
    host.innerHTML = `<div class="m-kicker">V2.2 &nbsp;·&nbsp; ${shape}</div>
 <h2>${t('Which fingers fit the load?', '按重量选夹指')}</h2>
 <p>${t('Each cell counts deliveries from three starting positions. Select a cell to replay that setup at your current offset and friction.', '每格统计三个起点的送达次数。点选格子，可按当前偏移和摩擦系数回放对应夹指与重量。')}</p>
 <div class="load-layout">
 <div class="load-gridbox">
  <div class="load-row"><strong>${t('Deliveries', '送达次数')}</strong><div class="m-options" role="group" aria-label="${t('Friction settings in table', '表内摩擦系数')}"><button data-scope="one">${mu}</button><button data-scope="both">${t('Both μ', '两档 μ')}</button></div></div>
  <div id="load-grid"></div>
  <div class="load-key"><span>${t('All starts', '全部送达')}</span><span>${t('Some', '部分送达')}</span><span>${t('None', '均未送达')}</span><span>${t('? Review', '? 待复核')}</span></div>
 </div>
 <div class="load-query">
  <label for="load-input">${t('Weighed your part?', '实际称重多少？')}</label>
  <div class="load-field"><input id="load-input" type="number" min="0" step="any" inputmode="decimal" placeholder="${run.massG}" aria-describedby="load-note"><span>g</span></div>
  <div id="load-verdict" role="status"></div>
 </div>
 </div>
 <p id="load-note" class="m-caption">${t('Only the six masses shown were simulated in this sweep. Two friction settings combine μ 0.15 and 0.65 for six starts. A ? marks at least one case under review. It does not count as a delivery.', '本轮只仿真表内六档质量。选择「两档 μ」会合并 0.15 和 0.65 两档、共六次抓取。「?」表示至少一组待复核，未计入送达。')}</p>
 <details class="load-study"><summary>${t('Would lifting more slowly help?', '慢一点提起会更稳吗？')}</summary>
 <p>${t('We compared two V profiles lifting an 8.0425 g cylinder (Ø20 × 16 mm), with two friction settings and three starting positions. Doubling lift time from 0.60 to 1.20 s delivered the same 9 of 12 cases. The cycle grew from 3.48 to 4.08 s. At μ 0.15 only the original V delivered. Both fingers delivered at μ 0.65.', '用两种 V 槽夹取 8.0425 g 的圆柱（直径 20 mm、高 16 mm），每套夹指试两档摩擦、三个起点。抬升从 0.60 秒延长到 1.20 秒，两种速度都是同样 9 组送达，单轮却从 3.48 秒增至 4.08 秒。μ 为 0.15 时只有原 V 槽送达，μ 为 0.65 时两种都能送达。')}</p>
 <p>${t('The two integration rates agreed on outcomes but some failed trajectories differed. The viewer uses the 0.60 s lift.', '两种计算步长下结果分类一致，但部分失败轨迹差异较大。网页回放采用 0.60 秒抬升。')}</p>
 <div class="m-links"><button data-v2="example">${t('Replay original V · 0.60 s', '回放原 V 槽 · 0.60 秒')}</button><a target="_blank" rel="noopener" href="${source}Experiments/Modular/slow_lift.md">${t('Study and data ↗', '对照实验与数据 ↗')}</a></div>
 </details>
 <div class="m-links"><button data-v2="loadcsv">${t('All six masses · 972 runs · CSV', '六档质量 · 972 组 · CSV')}${icon(downloadIcon, 15)}</button></div>`
    const grid = host.querySelector('#load-grid')
    const input = host.querySelector('#load-input')
    input.value = value
    const out = host.querySelector('#load-verdict')
    const scope = [...host.querySelectorAll('[data-scope]')]
    const score = (m, g) =>
      placementScore(summary[g], { ...run, module: m }, both)
    function suggest() {
      const user = input.value !== '' || input.validity.badInput
      const g = user ? input.valueAsNumber : run.massG
      const nearby = bracket(g)
      for (const el of grid.querySelectorAll('[data-col]'))
        el.classList.toggle('near', nearby.includes(+el.dataset.col))
      if (!nearby.length) {
        out.textContent = t(
          'Enter a mass from 4 to 16 g. No tests cover other values.',
          '请输入 4 到 16 g。超出这个范围没有可对照的工况。',
        )
        return
      }
      const label = nearby.map((n) => n + ' g').join(t(' and ', ' 和 '))
      const tested = nearby.length === 1
      const winners = tools.filter((m) =>
        nearby.every((n) => {
          const { pass, total } = score(m, n)
          return pass === total
        }),
      )
      const heading = tested
        ? t('Simulated at ', '仿真重量 ') + label
        : t('Compare ', '对照 ') + label
      const verdict = winners.length
        ? winners.map(name).join(t(', ', '、')) +
          t(' passed every selected start.', '在所选工况下全部送达。')
        : t(
            'No pair passed every selected start.',
            '没有一套夹指在所选工况下全部送达。',
          )
      out.innerHTML = `<b>${heading}</b><div>${verdict}</div><p>${tested ? t('Check the real part before use.', '实际抓取仍需验证。') : t('Only neighbouring tested masses are compared. No prediction between them.', '仅对照邻近两档结果，中间重量未做推算。')}</p>`
    }
    function draw() {
      scope.forEach((e) =>
        e.setAttribute(
          'aria-pressed',
          String((e.dataset.scope === 'both') === both),
        ),
      )
      grid.innerHTML = `<span>g</span>${masses.map((g) => `<strong data-col="${g}">${g}</strong>`).join('')}${tools
        .map(
          (m) =>
            `<span>${sketch(m)}${name(m)}</span>${masses
              .map((g) => {
                const { pass, total, review } = score(m, g)
                const label =
                  name(m) +
                  ' · ' +
                  g +
                  ' g · ' +
                  pass +
                  '/' +
                  total +
                  ' ' +
                  t('delivered', '送达') +
                  (review ? ' · ' + review + t(' to review', ' 组待复核') : '')
                return `<button data-v2="weigh:${m}:${g}" class="${review ? 'check' : pass === total ? 'all' : pass ? 'some' : 'none'}" aria-label="${label}" title="${label}" aria-pressed="${m === run.module && g === grams}">${pass}/${total}${review ? '<sup>?</sup>' : ''}</button>`
              })
              .join('')}`,
        )
        .join('')}`
      suggest()
    }
    scope.forEach(
      (btn) =>
        (btn.onclick = () => {
          both = btn.dataset.scope === 'both'
          draw()
        }),
    )
    input.oninput = () => {
      value = input.value
      suggest()
    }
    draw()
  }
  return { render }
}
