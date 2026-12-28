import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createBenchLog } from '../Website/src/bench-log.js'

const run = {
  module: 'mini',
  object: 'cylinder',
  width: 16,
  mu: 0.15,
  offset: 2,
  massG: 5,
  delivered: true,
}

// Keep the unit tests independent of Playwright. Exercise the event handlers
// using the small part of the host API the component consumes.
function fixture() {
  const downloads = []
  let zh = false
  const log = createBenchLog({
    t: (english, chinese) => (zh ? chinese : english),
    download: (file, name) => downloads.push({ file, name }),
  })
  function render(config = run, chinese = false) {
    zh = chinese
    const input = {
      value: '',
      get valueAsNumber() {
        return Number(this.value)
      },
      setCustomValidity(v) {
        this.error = v
      },
      reportValidity() {
        return !this.error
      },
    }
    const nodes = {
      input,
      details: {},
      '.bench-count': {},
      '.bench-status': {},
    }
    const host = {
      querySelector(s) {
        return (nodes[s] ??= {})
      },
    }
    log.render(host, config)
    const control = (key) => nodes['[data-bench="' + key + '"]']
    return {
      host,
      nodes,
      input,
      control,
      click: (key) => control(key).onclick(),
    }
  }
  return { render, downloads }
}
test('Bench log starts empty and records only explicitly entered observations', async () => {
  const { render, downloads } = fixture()
  const { nodes, control, click, input, host } = render()
  assert.match(host.innerHTML, /Bench log/)
  assert.equal(nodes['.bench-count'].textContent, '0')
  assert(control('csv').disabled && control('undo').disabled)
  assert.equal(input.value, '')
  click('missed')
  input.value = '3.25'
  click('delivered')
  assert.equal(nodes['.bench-count'].textContent, '2')
  assert.equal(downloads.length, 0)
  click('csv')
  const lines = (await downloads[0].file.text()).trim().split('\r\n')
  assert.equal(lines.length, 3)
  assert.match(
    lines[0],
    /nominal_mu,nominal_offset_x_mm,measured_mass_g,observed_result/,
  )
  assert.match(lines[1], /,physical,mini,cylinder,16,0.15,2,,missed$/)
  assert.match(lines[2], /,physical,mini,cylinder,16,0.15,2,3.25,delivered$/)
})
test('Bench log keeps previous setups separate, supports undo and resets per instance', async () => {
  const { render, downloads } = fixture()
  const a = render()
  a.click('dropped')
  const b = render({ ...run, module: 'flat', offset: undefined }, true)
  assert.match(b.host.innerHTML, /实物测试记录/)
  assert.match(b.nodes['.bench-status'].textContent, /当前组合 0 次 · 共 1 次/)
  b.click('unsettled')
  assert.match(b.nodes['.bench-status'].textContent, /当前组合 1 次 · 共 2 次/)
  b.click('csv')
  assert.match(
    await downloads[0].file.text(),
    /,flat,cylinder,16,0.15,0,,unsettled/,
  )
  b.click('undo')
  assert.match(b.nodes['.bench-status'].textContent, /途中掉落/)
  assert.equal(fixture().render().nodes['.bench-count'].textContent, '0')
  b.click('undo')
  assert(b.control('csv').disabled && b.control('undo').disabled)
})
test('Bench log rejects invalid measured mass and accepts an omitted mass', () => {
  const { input, click, nodes } = fixture().render()
  for (const value of ['0', '-0.1', 'Infinity', 'NaN']) {
    input.value = value
    click('missed')
    assert(input.error)
    assert.equal(nodes['.bench-count'].textContent, '0')
  }
  input.value = ''
  click('missed')
  assert.equal(nodes['.bench-count'].textContent, '1')
})
