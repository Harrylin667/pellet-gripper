// Standalone manual observations. Keep the archive and the measurements separate.
export function createBenchLog({ t, download }) {
  const entries = []
  let open = false

  function csv() {
    const rows = [
      [
        'recorded_utc',
        'source',
        'fingers',
        'object',
        'nominal_width_mm',
        'nominal_mu',
        'nominal_offset_x_mm',
        'measured_mass_g',
        'observed_result',
      ],
      ...entries.map(({ time, setup, mass, result }) => [
        time,
        'physical',
        ...setup,
        mass,
        result,
      ]),
    ]
    // All cells are numeric, ISO dates, or fixed identifiers. No free text.
    const data = rows.map((row) => row.join(',')).join('\r\n') + '\r\n'
    download(
      new Blob([data], { type: 'text/csv;charset=utf-8' }),
      'bench-observations.csv',
    )
  }

  function render(host, run) {
    const { module: finger, object, width, mu, offset = 0 } = run
    const setup = [finger, object, width, mu, offset]
    const names = {
      flat: t('Flat', '平爪'),
      groove: t('V-groove', 'V 槽爪'),
      mini: t('Mini V', '窄 V 槽'),
      cylinder: t('Cylinder', '圆柱'),
      box: t('Block', '方块'),
      hex: t('Hex', '六角柱'),
    }
    const outcomes = {
      missed: t('No lift', '未提起'),
      dropped: t('Dropped in transit', '途中掉落'),
      unsettled: t('Failed placement', '未放稳'),
      delivered: t('Placed', '已放稳'),
    }
    const description = ([m, o, w, f, x]) =>
      [
        names[m],
        names[o],
        (o === 'cylinder' ? 'Ø ' : '') + w + ' mm',
        t('Nominal μ ', '标称 μ ') + f,
        'ΔX ' + (x > 0 ? '+' : '') + x + ' mm',
      ].join(' · ')
    const button = (key, label) =>
      `<button type="button" data-bench="${key}">${label}</button>`
    host.innerHTML = `<details class="bench-log" ${open ? 'open' : ''}>
      <summary>${t('Bench log', '实物测试记录')} <span class="bench-count"></span></summary>
      <div class="bench-body">
        <p>${t('Log physical trials separately from simulations. Entries stay in this tab only. Export before refreshing or closing.', '实物记录和仿真结果分开保存。记录仅在当前标签页临时保留，刷新或关闭前请导出。')}</p>
        <strong>${description(setup)}</strong>
        <label>${t('Measured mass in g (optional)', '实测质量 g（可选）')}<input type="number" inputmode="decimal" step="any" min="0" autocomplete="off"></label>
        <div class="bench-outcomes" role="group" aria-label="${t('Record one physical trial', '记录一次实物测试')}">
          ${Object.entries(outcomes)
            .map(([k, label]) => button(k, label))
            .join('')}
        </div>
        <div class="bench-status" role="status"></div>
        <div class="bench-tools">${button('undo', t('Undo last trial', '撤销上一次'))}${button('csv', t('Export all trials · CSV', '导出全部实测 · CSV'))}</div>
      </div></details>`
    const details = host.querySelector('details')
    details.ontoggle = () => {
      open = details.open
    }
    const input = host.querySelector('input')
    const control = (id) => host.querySelector('[data-bench="' + id + '"]')
    const undo = control('undo'),
      save = control('csv')
    const refresh = () => {
      const last = entries.at(-1)
      const count = entries.filter((e) =>
        e.setup.every((v, i) => v === setup[i]),
      ).length
      host.querySelector('.bench-count').textContent = String(entries.length)
      host.querySelector('.bench-status').textContent =
        t('This setup ', '当前组合 ') +
        count +
        t(' · Total ', ' 次 · 共 ') +
        entries.length +
        t('', ' 次') +
        (last
          ? '\n' +
            t('Last trial · ', '上次 · ') +
            description(last.setup) +
            ' · ' +
            outcomes[last.result]
          : '')
      undo.disabled = save.disabled = !last
    }
    input.oninput = () => input.setCustomValidity('')
    for (const result of Object.keys(outcomes)) {
      control(result).onclick = () => {
        const mass = input.value === '' ? null : input.valueAsNumber
        input.setCustomValidity(
          mass !== null && !(mass > 0 && Number.isFinite(mass))
            ? t('Enter a positive mass or leave blank.', '请输入正数或留空。')
            : '',
        )
        if (!input.reportValidity()) return
        entries.push({ time: new Date().toISOString(), setup, mass, result })
        refresh()
      }
    }
    undo.onclick = () => {
      entries.pop()
      refresh()
    }
    save.onclick = csv
    refresh()
  }
  return { render }
}
