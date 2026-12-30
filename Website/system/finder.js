import { search } from './search.js'
import { evaluate } from './engine.js'
import { names, cause } from './report.js'

// The worker is bundled into system.html. Never transfer the original buffers,
// since the renderer and the project exporter must retain the active meshes.
function runLocal(input, progress, complete, fail) {
  let stopped = false,
    worker,
    url,
    fallback = false
  function dispose() {
    if (worker) worker.terminate()
    worker = undefined
    if (url) URL.revokeObjectURL(url)
    url = undefined
  }
  function done(data) {
    dispose()
    if (!stopped && data) complete(data)
  }
  function failure() {
    dispose()
    if (!stopped) fail()
  }
  function onMain() {
    if (fallback || stopped) return
    fallback = true
    dispose()
    const { config, models, options } = input
    search(config, models, options, progress, () => stopped).then(done, failure)
  }
  try {
    url = URL.createObjectURL(
      new Blob([G_SEARCH_WORKER], { type: 'text/javascript' }),
    )
    worker = new Worker(url)
    worker.onmessage = ({ data }) => {
      if (stopped || fallback) return
      if (data.progress) progress(data.progress)
      else if (data.error) failure()
      else done(data.result)
    }
    worker.onerror = (e) => {
      e.preventDefault()
      onMain()
    }
    worker.postMessage(input)
  } catch {
    onMain()
  }
  return () => {
    stopped = true
    dispose()
  }
}

const fmt = (x, dp = 3) => (Number.isFinite(x) ? String(+x.toFixed(dp)) : '—')
const isFull = (q) =>
  q.pass === 9 &&
  q.trials.length === 9 &&
  q.trials.every((v) => v.status === 'pass')
const initialPoint = (q) => {
  if (isFull(q)) return 4
  if (q.center !== 'pass') return 4
  const failed = q.trials.findIndex((v) => v.status === 'fail')
  return failed >= 0 ? failed : q.trials.findIndex((v) => v.status === 'review')
}
function table(data) {
  const rows = [
    'rank,jaw,yaw_deg,pass_count,all_nine_pass,x_mm,z_mm,status,grip_ratio,planned_s,issues',
  ]
  data.candidates.forEach((q, i) => {
    for (const r of q.trials)
      rows.push(
        [
          i + 1,
          q.jaw,
          q.yaw,
          q.pass,
          isFull(q),
          r.x,
          r.z,
          r.status,
          r.ratio,
          r.time,
          r.issues.join('|'),
        ].join(','),
      )
  })
  return rows.join('\r\n') + '\r\n'
}

export function createFinder(root, { stocks, t, icon, file, apply }) {
  const pick = (s) => root.querySelector(s)
  const namesFor = names(t)
  let base,
    options,
    data,
    cancel,
    index = 0,
    point = 4,
    changed = false
  const button = (id, text, cls = 'link') =>
    `<button type="button" class="${cls}" data-find="${id}">${text}</button>`
  const title = (q) =>
    namesFor[q.jaw] +
    (base.part.shape === 'cylinder' ? '' : ' · ' + fmt(q.yaw, 6) + '°')
  function reset() {
    cancel?.()
    cancel = null
    base = null
    data = null
    changed = false
    root.hidden = true
    root.replaceChildren()
  }
  function start(config) {
    reset()
    base = structuredClone(config)
    const round = base.part.shape === 'cylinder'
    root.innerHTML = `<div class="row find-title"><h2 id="finder-title">${t('Find a setup', '筛选抓取方案')}</h2>
      <div class="row">${button('restore', icon('reset', 15) + t('Restore original', '恢复初始配置'))}
      <button type="button" class="close" data-find="close" aria-label="${t('Close search', '关闭筛选')}">×</button></div></div>
      <div class="find-toggles">
        <label><input type="checkbox" id="one-jaw">${t('Only test ', '只测') + namesFor[base.jaw]}</label>
        ${round ? '' : `<label><input type="checkbox" id="one-angle">${t('Lock angle at ', '固定角度 ') + fmt(base.part.yaw, 6)}°</label>`}
        <small>${namesFor[base.part.shape]} · ${base.part.mass} g · ${namesFor[base.task.mode]} · ${t('Placement', '摆放偏差')} X / Z ±${base.task.tolerance} mm</small>
      </div>
      <div id="find-state" role="status" aria-live="polite"></div>
      <div id="find-output"></div>`
    pick('[data-find=restore]').hidden = true
    root.hidden = false
    run()
    root.scrollIntoView({ block: 'start' })
    pick('#one-jaw').focus({ preventScroll: true })
  }
  function run() {
    cancel?.()
    data = null
    options = {
      currentOnly: pick('#one-jaw').checked,
      fixedAngle: pick('#one-angle')?.checked ?? true,
    }
    const models = Object.fromEntries(
      Object.entries(stocks)
        .filter(([k]) => !options.currentOnly || k === base.jaw)
        .map(([k, { pair, closed }]) => [k, { pair, closed }]),
    )
    pick('#find-state').textContent = t(
      'Testing fingers and placements…',
      '正在计算夹指组合和摆放位置…',
    )
    const out = pick('#find-output')
    out.innerHTML = `<div class="find-progress"><progress aria-label="${t('Search progress', '筛选进度')}" max="1" value="0"></progress><small></small>${button('cancel', t('Cancel', '取消'))}</div>`
    const bar = pick('progress'),
      counts = pick('.find-progress small')
    cancel = runLocal(
      { config: base, models, options },
      ({ done, total }) => {
        bar.max = total
        bar.value = done
        counts.textContent = done + ' / ' + total
      },
      (result) => {
        cancel = null
        data = result
        display()
      },
      () => {
        cancel = null
        retry(true)
      },
    )
  }
  function retry(failed = false) {
    pick('#find-state').textContent = failed
      ? t(
          'Unable to complete search. Check the model or try a simpler mesh.',
          '无法完成筛选，请核对模型或简化网格。',
        )
      : t(
          'Search cancelled. No partial recommendation.',
          '已取消筛选，未生成推荐。',
        )
    pick('#find-output').innerHTML = button(
      'retry',
      t('Run again', '重新筛选'),
      'soft',
    )
  }
  function display() {
    const eligible = data.candidates.filter(isFull).length
    const count = data.candidates.length
    const summary = t(
      count +
        ' setups · ' +
        data.total +
        ' trials · ' +
        eligible +
        ' passed at all nine points',
      count +
        ' 种组合 · ' +
        data.total +
        ' 次预检 · ' +
        eligible +
        ' 种组合通过全部九点',
    )
    pick('#find-state').textContent = summary
    const list = data.candidates
      .map(
        (
          q,
          i,
        ) => `<button type="button" data-rank="${i}"><small>${i + 1}</small><b>${title(q)}</b>
    <span class="${isFull(q) ? 'pass' : q.fail ? 'fail' : 'review'}">${q.pass} / 9</span></button>`,
      )
      .join('')
    pick('#find-output').innerHTML = `<div class="find-body">
     <div class="ranks" role="group" aria-label="${t('Ranked setups', '候选方案排序')}">${list}</div>
     <div id="find-details"></div>
    </div>
    <div class="find-bottom">
      <p>${t('Only nine-point passes qualify. Compare the lowest force ratio, then the longest time. Counts apply to these positions only.', '九个位置全部通过才推荐。优先选择最小夹力比更高、最长用时更短的方案。通过点数仅代表这些位置。')}</p>
      ${button('csv', icon('save', 16) + t('All trials · CSV', '全部工况 · CSV'))}
    </div>`
    select(0)
  }
  function select(i) {
    index = i
    const q = data.candidates[i]
    point = initialPoint(q)
    root
      .querySelectorAll('[data-rank]')
      .forEach((b, n) => b.setAttribute('aria-pressed', String(i === n)))
    const tag = isFull(q)
      ? t('All nine passed', '九点通过')
      : !data.candidates.some(isFull)
        ? t('No setup passed all nine', '没有组合通过全部九点')
        : t('Partial result', '未全部通过')
    const grid = q.trials
      .map(
        (r, n) =>
          `<button data-spot="${n}" class="${r.status}" aria-label="X ${fmt(r.x, 6)} Z ${fmt(r.z, 6)} · ${namesFor[r.status]}">${icon(r.status === 'pass' ? 'check' : r.status === 'fail' ? 'cross' : 'alert', 18)}</button>`,
      )
      .join('')
    const ratio = q.minRatio == null ? '—' : fmt(q.minRatio, 3) + '×'
    const time = q.maxTime == null ? '—' : fmt(q.maxTime, 3) + ' s'
    pick('#find-details').innerHTML = `<div class="pick-info">
       <div class="pick-name"><b>${title(q)}</b><span class="status ${isFull(q) ? 'pass' : 'review'}">${tag}</span></div>
       <div class="pick-stats">
        <div><small>${t('Passed', '通过点数')}</small><strong>${q.pass} / 9</strong></div>
        <div><small>${t('Min. force ratio', '最小夹力比')}</small><strong>${ratio}</strong></div>
        <div><small>${t('Longest plan', '最长计划用时')}</small><strong>${time}</strong></div>
       </div>
       ${isFull(q) ? button('apply', t('Use this setup', '应用这套方案') + icon('arrow', 16), 'primary') : ''}
      </div>
      <div class="spot-grid">
        <div class="spot-map" role="group" aria-label="${t('Tested placements', '测试位置')}">${grid}</div>
        <small>X → &nbsp; Z ↓</small>
      </div>
      <div id="spot-detail" aria-live="polite"></div>`
    inspect(point)
  }
  function inspect(n) {
    point = n
    const r = data.candidates[index].trials[n]
    root
      .querySelectorAll('[data-spot]')
      .forEach((b, k) => b.setAttribute('aria-pressed', String(n === k)))
    const bad = r.issues.includes('outside-domain')
    let reason = ''
    if (bad)
      reason = t(
        'This point falls outside the input limits.',
        '此点超出允许的坐标范围。',
      )
    else if (r.status !== 'pass') {
      try {
        const g = stocks[r.jaw]
        const test = evaluate(at(r), g.pair, g.closed)
        const item =
          test.problems.find((v) => v.level === 'fail') || test.problems[0]
        if (item) reason = cause(t, item, test)
      } catch {
        reason = t(
          'Review the geometry and placement.',
          '需要复核几何与工件位置。',
        )
      }
    } else
      reason =
        t('Grip ratio ', '夹力比 ') + fmt(r.ratio) + '× · ' + fmt(r.time) + ' s'
    pick('#spot-detail').innerHTML =
      `<div class="${r.status}"><b>${namesFor[r.status]}</b> <span>X ${fmt(r.x, 6)} · Z ${fmt(r.z, 6)} mm</span>
      <p>${reason}</p></div>${bad ? '' : button('inspect', t('Load point', '载入此点') + icon('go', 14))}`
  }
  function at(r) {
    return {
      ...base,
      jaw: r.jaw,
      part: { ...base.part, yaw: r.yaw, x: r.x, z: r.z },
    }
  }
  function load(next, restore = false) {
    changed = !restore
    pick('[data-find=restore]').hidden = !changed
    apply(next)
  }
  root.onchange = (e) => {
    if (e.target.matches('input[type=checkbox]')) run()
  }
  root.onclick = (e) => {
    const b = e.target.closest('button')
    if (!b) return
    const { find, rank, spot } = b.dataset
    if (find === 'close') return reset()
    if (find === 'restore') return load(base, true)
    if (find === 'cancel') {
      cancel?.()
      cancel = null
      return retry()
    }
    if (find === 'retry') return run()
    if (!data) return
    if (find === 'csv')
      return file('grip-lab-search.csv', table(data), 'text/csv')
    if (rank !== undefined) return select(+rank)
    if (spot !== undefined) return inspect(+spot)
    const q = data.candidates[index]
    if (find === 'apply' && isFull(q)) return load(at(q.trials[4]))
    if (
      find === 'inspect' &&
      !q.trials[point].issues.includes('outside-domain')
    )
      return load(at(q.trials[point]))
  }
  return {
    start,
    reset,
    snapshot: () =>
      data
        ? { base, options, ...data, selectedIndex: index, selectedPoint: point }
        : undefined,
  }
}
