import { checked } from './config.js'
import { names } from './report.js'

const storageName = 'grip-lab.bench.v1'
const limit = 500
const outcomes = ['success', 'slip', 'miss', 'jam', 'timeout']
const statuses = ['pass', 'fail', 'review']

// Compact local grouping only. Hash the exact bytes of each installed
// finger independently so different geometries sharing bounds stay separate.
// These non-cryptographic checksums provide no authentication.
function tag(bytes) {
  let a = 2166136261,
    b = 5381
  for (const x of bytes) {
    a = Math.imul(a ^ x, 16777619)
    b = (Math.imul(b, 33) + x) | 0
  }
  return [bytes.length, a >>> 0, b >>> 0].map((n) => n.toString(36)).join('.')
}
export function benchKey(config, model) {
  const c = checked(config)
  const key = tag(new TextEncoder().encode(JSON.stringify(c)))
  const mesh = (m) => tag(new Uint8Array(m.buffer, m.byteOffset, m.byteLength))
  return [key, mesh(model.pair.left), mesh(model.pair.right)].join('/')
}

function valid(r) {
  return (
    r &&
    typeof r.key === 'string' &&
    /^[a-z0-9./]{1,100}$/.test(r.key) &&
    Number.isSafeInteger(r.at) &&
    r.at >= 0 &&
    r.at < 8640000000000000 &&
    outcomes.includes(r.observed) &&
    statuses.includes(r.predicted) &&
    (r.seconds === null ||
      (Number.isFinite(r.seconds) &&
        r.seconds >= 0.001 &&
        r.seconds <= 86400)) &&
    typeof r.note === 'string' &&
    r.note.length <= 120
  )
}
const mismatch = (r) =>
  r.predicted === 'review'
    ? null
    : (r.predicted === 'pass') !== (r.observed === 'success')
export function benchStats(rows) {
  let success = 0,
    mismatches = 0,
    unresolved = 0
  const failureCounts = { slip: 0, miss: 0, jam: 0, timeout: 0 }
  for (const r of rows) {
    if (r.observed === 'success') success++
    else failureCounts[r.observed]++
    if (r.predicted === 'review') unresolved++
    else if (mismatch(r)) mismatches++
  }
  const count = rows.length
  return {
    count,
    success,
    successRate: count ? success / count : null,
    mismatches,
    unresolved,
    failureCounts,
  }
}

// One bounded history for this site's configurations. Re-read before writing
// so changes made in a second tab between operations are normally preserved.
export function benchJournal(getStore) {
  let rows = [],
    persistent = true
  function read() {
    if (persistent)
      try {
        const saved = JSON.parse(getStore().getItem(storageName) || '[]')
        if (!Array.isArray(saved)) throw Error('Unreadable history')
        rows = saved.slice(-limit).filter(valid)
      } catch {
        persistent = false
      }
    return rows
  }
  function write(next) {
    rows = next.slice(-limit)
    if (persistent)
      try {
        getStore().setItem(storageName, JSON.stringify(rows))
      } catch {
        persistent = false
      }
  }
  return {
    get persistent() {
      return persistent
    },
    forSetup: (key) => read().filter((r) => r.key === key),
    append(r) {
      if (!valid(r)) throw Error('Invalid observation')
      write([...read(), r])
    },
    undo(key) {
      const all = read()
      const index = all.map((r) => r.key).lastIndexOf(key)
      if (index !== -1) write(all.filter((_, i) => i !== index))
    },
  }
}
const historyLog = benchJournal(() => window.localStorage)

function csvNote(note) {
  // Excel and similar applications may treat even quoted text as a formula.
  const text = note.replace(/[\u0000-\u001f]/g, ' ').trim()
  return (
    '"' + (/^[=+@-]/.test(text) ? "'" : '') + text.replaceAll('"', '""') + '"'
  )
}
export function benchCsv(c, rows) {
  const setup = checked(c)
  const { part, task } = setup
  const fields = [
    setup.jaw,
    task.mode,
    part.shape,
    part.width,
    part.shape === 'box' ? part.depth : '',
    part.height,
    part.mass,
    part.mu,
    part.x,
    part.z,
    part.yaw,
    task.deadline,
  ]
  return (
    '\uFEFF' +
    [
      'recorded_utc,setup_id,jaw,task,shape,width_mm,depth_mm,height_mm,mass_g,mu,x_mm,z_mm,yaw_deg,deadline_s,predicted,observed,mismatch,elapsed_s,note',
      ...rows.map((r) =>
        [
          new Date(r.at).toISOString(),
          r.key,
          ...fields,
          r.predicted,
          r.observed,
          mismatch(r) ?? '',
          r.seconds,
          csvNote(r.note),
        ].join(','),
      ),
    ].join('\r\n') +
    '\r\n'
  )
}

export function createBench(root, { t, icon, file }) {
  let key, config, prediction
  const n = names(t)
  const labels = {
    success: t('Success', '成功'),
    slip: t('Slipped', '滑落'),
    miss: t('Missed', '未夹到'),
    jam: t('Jam / collision', '卡住或碰撞'),
    timeout: t('Timeout', '超时'),
  }
  const $ = (k) => root.querySelector('#bench-' + k)
  const metrics = [
    ['count', t('Attempts', '实测次数')],
    ['rate', t('Success rate', '实测成功率')],
    ['diff', t('Disagreements', '预测不符')],
    ['unknown', t('Inconclusive', '预检待复核')],
  ]
  root.innerHTML = `<details>
    <summary><span>${t('Bench trials', '实物试验记录')}</span><small id="bench-badge"></small></summary>
    <div class="bench-body">
      <p id="bench-setup"></p>
      <div class="bench-stats">${metrics.map(([id, label]) => `<div><small>${label}</small><b id="bench-${id}">—</b></div>`).join('')}</div>
      <p id="bench-failures"></p>
      <div class="bench-inputs">
       <label>${t('Elapsed seconds · optional', '实测用时 (s) · 选填')}<input id="bench-time" type="number" min="0.001" max="86400" step="any" placeholder="2.15" inputmode="decimal"></label>
       <label>${t('Note · optional', '备注 · 选填')}<input id="bench-note" maxlength="120" type="text" placeholder="${t('e.g. Worn left pad', '例如，左侧胶垫磨损')}"></label>
      </div>
      <p id="bench-instruction">${t('Tap the observed outcome once per physical attempt. Record success only when the full task meets its deadline.', '每次实物试验后点选一次结果。请仅在规定时间内完成整个任务时记录成功。')}</p>
      <div class="bench-outcomes" role="group" aria-labelledby="bench-instruction">${outcomes.map((id) => `<button type="button" data-observed="${id}">${labels[id]}</button>`).join('')}</div>
      <div class="bench-tools">
       <button type="button" id="bench-undo" class="link">${icon('reset', 15)}${t('Undo latest', '撤销最近一次')}</button>
       <button type="button" id="bench-csv" class="link">${icon('save', 15)}${t('Current setup CSV', '当前配置 CSV')}</button>
      </div>
      <p id="bench-recent" role="status"></p>
      <p id="bench-privacy"></p>
    </div>
  </details>`
  const time = $('time'),
    note = $('note')
  function refresh() {
    const rows = historyLog.forSetup(key)
    const {
      count,
      success,
      successRate,
      mismatches,
      unresolved,
      failureCounts,
    } = benchStats(rows)
    const rate = count ? Number((successRate * 100).toFixed(1)) + '%' : '—'
    $('badge').textContent = count
      ? t(
          success + ' of ' + count + ' succeeded',
          count + ' 次实测 · ' + success + ' 次成功',
        )
      : t('Log real outcomes by setup', '按配置记录实际抓取结果')
    $('count').textContent = count
    $('rate').textContent = rate
    $('diff').textContent =
      count === unresolved ? '—' : mismatches + ' / ' + (count - unresolved)
    $('unknown').textContent = unresolved
    const common = Object.entries(failureCounts)
      .filter(([, num]) => num > 0)
      .sort((a, b) => b[1] - a[1])
    $('failures').textContent = common.length
      ? common.map(([id, num]) => labels[id] + ' × ' + num).join(' · ')
      : ''
    $('undo').disabled = $('csv').disabled = !count
    const last = rows.at(-1)
    $('recent').textContent = last
      ? [
          t('Latest', '最近一次'),
          new Date(last.at).toLocaleString(),
          labels[last.observed],
          last.seconds === null ? '' : last.seconds + ' s',
          last.note,
        ]
          .filter(Boolean)
          .join(' · ')
      : ''
    $('privacy').textContent =
      (historyLog.persistent
        ? t(
            'This browser keeps the latest 500 observations across all setups, including notes. Reopen the same project to see its records.',
            '当前浏览器保留所有配置最近 500 条记录及备注，重新打开相同项目即可查看。',
          )
        : t(
            'Local storage unavailable. Export your CSV before leaving this page.',
            '本地存储不可用，离开页面前请下载 CSV。',
          )) +
      t(
        ' Inconclusive predictions are excluded from disagreements.',
        '待复核的预检不计入预测不符的分母。',
      )
  }
  function clearInputs() {
    note.value = time.value = ''
    time.setCustomValidity('')
  }
  time.oninput = () => time.setCustomValidity('')
  root.onclick = (e) => {
    const button = e.target.closest('button')
    if (!button || !key || document.body.classList.contains('invalid')) return
    const observed = button.dataset.observed
    if (observed) {
      time.setCustomValidity('')
      if (!time.reportValidity()) return
      const seconds = time.value === '' ? null : time.valueAsNumber
      if (observed === 'success' && seconds > config.task.deadline) {
        time.setCustomValidity(
          t(
            'Elapsed time exceeds the task deadline. Log a timeout instead.',
            '用时已超过任务限时，请记录超时。',
          ),
        )
        return time.reportValidity()
      }
      historyLog.append({
        key,
        at: Date.now(),
        observed,
        predicted: prediction,
        seconds,
        note: note.value.trim(),
      })
      clearInputs()
    } else if (button === $('undo')) historyLog.undo(key)
    else if (button === $('csv'))
      return file(
        'grip-lab-bench.csv',
        benchCsv(config, historyLog.forSetup(key)),
        'text/csv;charset=utf-8',
      )
    else return
    refresh()
  }
  return {
    update(c, result, model) {
      const next = benchKey(c, model)
      if (next !== key) clearInputs()
      key = next
      config = c
      prediction = result.status
      $('setup').textContent = [
        n[c.jaw],
        n[c.part.shape],
        c.part.mass + ' g',
        n[c.task.mode],
        c.task.deadline + ' s',
        n[prediction],
      ].join(' · ')
      refresh()
    },
    snapshot: () => ({
      source: 'manual',
      setupId: key,
      ...benchStats(historyLog.forSetup(key)),
    }),
  }
}
