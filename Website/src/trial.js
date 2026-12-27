// This editor works offline as a CLI builder. Only the local Python service runs a solver.
const local = location.origin === 'http://127.0.0.1:4174'
const inputs = [
  ['seed', 'Seed', '随机种子', 0, 4294967295, 1],
  ['count', 'Pellets', '球数', 1, 400, 1],
  ['diameter', 'Diameter · mm', '球径 · mm', 4, 8, 0.1],
  ['gravity', 'Gravity · m/s²', '重力 · m/s²', 1, 15, 0.01],
  ['friction', 'Friction', '滑动摩擦系数', 0.02, 1, 0.01],
  ['angle', 'Opening · °', '开角 · °', 5, 35, 0.5],
  ['gap', 'Slot · mm', '缝宽 · mm', 1, 8, 0.1],
  ['width', 'Width · mm', '单侧宽度 · mm', 10, 20, 0.1],
  ['length', 'Length · mm', '长度 · mm', 36, 64, 0.1],
  ['guard', 'Guard · mm', '端挡高度 · mm', 0, 16, 0.1],
  ['setback', 'Setback · mm', '挡板退距 · mm', 0, 6, 0.1],
  ['offset', 'X offset · mm', '横向偏移 · mm', -6, 6, 0.1],
  ['close', 'Closing time · s', '闭合时间 · s', 0.2, 1, 0.04],
  ['transfer', 'Travel time · s', '搬运时间 · s', 0.24, 1, 0.04],
]
export function trialEditor(t, c) {
  return `<section class="block editor"><h2>${t('Set up a trial', '配置新实验')}</h2><p>${local ? t('The local Python server will calculate a new trajectory. Save the JSON to keep it.', '本地 Python 服务将计算新轨迹。请下载 JSON 保留结果。') : t('Build a command for the source package. To run directly from this form, start the included local solver and open its address.', '可为源码包生成命令。若想直接在这里计算，启动压缩包内的本地求解服务并打开对应地址。')}</p>
 <form id="trial"><div class="grid">${inputs.map(([k, en, cn, min, max, step]) => `<label>${t(en, cn)}<input name="${k}" type="number" min="${min}" max="${max}" step="${step}" value="${c[k]}" required></label>`).join('')}</div>
 <code id="command"></code>
 ${local ? `<button class="primary">${t('Solve and replay', '求解并回放')}</button>` : `<code>python Experiments/serve.py　 →　 http://127.0.0.1:4174</code>`}
 <p role="status"></p></form></section>`
}
export function bindTrial(t, accept) {
  const form = document.querySelector('#trial')
  if (!form) return
  const get = () =>
    Object.fromEntries(
      inputs.map(([key]) => [key, form.elements.namedItem(key).valueAsNumber]),
    )
  const update = () => {
    form.querySelector('code').textContent = form.checkValidity()
      ? 'python Experiments/run.py ' +
        Object.entries(get())
          .map(([k, n]) => '--' + k + ' ' + n)
          .join(' ') +
        ' --out output/custom'
      : t('Check number ranges and step sizes.', '请检查参数范围和步长。')
  }
  form.oninput = update
  update()
  form.onsubmit = async (event) => {
    event.preventDefault()
    if (!local) return
    const button = form.querySelector('button'),
      message = form.querySelector('p')
    button.disabled = true
    message.textContent = t('Solving contacts…', '正在求解接触…')
    try {
      const response = await fetch('/trial', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(get()),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Solver error')
      if (form.isConnected) accept(result)
    } catch (err) {
      message.textContent = err.message
    } finally {
      button.disabled = false
    }
  }
}
