// Run with Playwright Chromium after npm run build. The local page must be standalone.
const { chromium } = require('playwright')
const { pathToFileURL } = require('node:url')
const fs = require('node:fs/promises')
const assert = require('node:assert/strict')
;(async () => {
  const c = process.env.TEST_BROWSER_MODULE
    ? (await import(process.env.TEST_BROWSER_MODULE)).default
    : null
  const browser = await chromium.launch(
    c
      ? {
          executablePath: await c.executablePath(),
          args: c.args.filter((x) => !x.startsWith('--disable-web-security')),
        }
      : { args: ['--enable-unsafe-swiftshader'] },
  )
  try {
    const p = await browser.newPage({
      viewport: { width: 1380, height: 945 },
      acceptDownloads: true,
      reducedMotion: 'reduce',
    })
    const errors = [],
      network = []
    p.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message)
    })
    p.on('request', (r) => {
      if (/^https?:/.test(r.url()) && r.resourceType() !== 'document')
        network.push(r.url())
    })
    p.setDefaultTimeout(45000)
    const url = new URL(
      process.env.SYSTEM_URL || pathToFileURL('dist/site/system.html').href,
    )
    const el = (s) => p.locator(s)
    const act = (id) =>
      el('[data-act="' + id + '"]')
        .first()
        .click()
    const tab = (id) => el('nav [data-tab="' + id + '"]').click()
    const choice = (k, v) =>
      el('[data-choice="' + k + '"][data-value="' + v + '"]').click()
    const field = (k) => el('[data-config="' + k + '"]')
    const change = async (k, v) => {
      await field(k).fill(String(v))
      await field(k).blur()
    }
    const check = (status) =>
      el('#verdict[data-status="' + status + '"]').waitFor()
    const download = async (id) => {
      const [d] = await Promise.all([p.waitForEvent('download'), act(id)])
      return fs.readFile(await d.path())
    }
    const noOverflow = async () => {
      const data = await p.evaluate(() => ({
        width: innerWidth,
        content: document.documentElement.scrollWidth,
        lang: document.documentElement.lang,
        tab: document.querySelector('nav [aria-pressed=true]').dataset.tab,
      }))
      assert(data.content <= data.width + 1, JSON.stringify(data))
    }
    url.searchParams.set('lang', 'zh')
    url.searchParams.set('view', 'plan')
    await p.goto(url.href)
    await check('pass')
    assert.equal(await el('[data-view="iso"]').count(), 0)
    await el('#example').selectOption('heavy')
    await check('fail')
    await el('#example').selectOption('short')
    await check('fail')
    await el('#example').selectOption('cap')
    await check('pass')
    await field('task.stage').selectOption('none')
    await check('fail')
    assert.match(await el('#check-motion').innerText(), /升降轴/)
    await choice('task.mode', 'pinch')
    await check('pass')
    await act('reset')
    await tab('motors')
    await change('right.torque', 0.1)
    await check('fail')
    assert.match(await el('#check-force').innerText(), /右侧/)
    await act('copy')
    await check('pass')
    await change('right.stop', 24)
    await check('invalid')
    await change('right.stop', 0)
    await check('pass')
    await el('#torqueUnit').selectOption('kg')
    assert(
      Math.abs(
        Number(await field('left.torque').inputValue()) * 9.80665 - 3.2,
      ) < 1e-6,
    )
    await tab('camera')
    await el('#fields summary').click()
    await change('camera.x', 500)
    await check('fail')
    await choice('camera.enabled', 'false')
    await check('pass')
    assert.equal(await el('[data-view="camera"]').count(), 0)
    await act('reset')
    await tab('camera')
    await act('cal')
    const sample = await p.evaluate(() => {
      const a = document.createElement('canvas')
      a.width = 960
      a.height = 540
      const b = a.getContext('2d')
      b.fillStyle = 'white'
      b.fillRect(0, 0, 960, 540)
      b.fillStyle = 'black'
      b.fillRect(240, 264, 480, 12)
      return a.toDataURL('image/png').split(',')[1]
    })
    await el('#cal-file').setInputFiles({
      name: 'reference.png',
      mimeType: 'image/png',
      buffer: Buffer.from(sample, 'base64'),
    })
    const frame = el('#cal-preview')
    await frame.waitFor()
    const rect = await frame.boundingBox()
    await el('#cal-mm').fill('125')
    for (const u of [0.25, 0.75])
      await frame.click({ position: { x: rect.width * u, y: rect.height / 2 } })
    await el('#cal-apply').click()
    await check('pass')
    assert.equal(await field('camera.width').inputValue(), '960')
    assert.equal(await el('#time').isDisabled(), true)
    await el('[data-view=top]').click()
    console.log('Pass · stage constraints, motors, calibration and fixed jig')
    await act('reset')
    await act('import')
    await el('#mesh0').setInputFiles({
      name: 'bad.stl',
      mimeType: 'model/stl',
      buffer: Buffer.from('bad file'),
    })
    await el('#mesh-alert:not(:empty)').waitFor()
    await el('#mesh0').setInputFiles('CAD/Modular/flat/right.stl')
    await el('.meshInfo:not(:empty)').waitFor()
    await el('#applyModel').click()
    await el('dialog[open]').waitFor({ state: 'detached' })
    await check('pass')
    const project = await download('save')
    const json = JSON.parse(project)
    assert.equal(json.config.jaw, 'custom')
    assert(json.geometry.left && json.geometry.right)
    const stl = await download('pair')
    assert.equal(stl.length, 84 + stl.readUInt32LE(80) * 50)
    await act('import')
    await el('#mode').selectOption('pair')
    await el('#mesh0').setInputFiles({
      name: 'pair.stl',
      mimeType: 'model/stl',
      buffer: stl,
    })
    await el('.meshInfo:not(:empty)').waitFor()
    await el('#applyModel').click()
    await el('dialog[open]').waitFor({ state: 'detached' })
    await check('pass')
    await act('reset')
    const restore = (buffer) =>
      el('#project').setInputFiles({
        name: 'saved.json',
        mimeType: 'application/json',
        buffer,
      })
    await restore(project)
    await el('#message:not(:empty)').waitFor()
    assert.match(await el('#summary').textContent(), /自定义/)
    await restore(Buffer.from('{}'))
    await el('#message').filter({ hasText: '无效项目' }).waitFor()
    await act('batch')
    await el('[data-trial="35"]').waitFor()
    assert.equal(await el('[data-trial]').count(), 36)
    const csv = await download('csv')
    assert.equal(csv.toString().trim().split(/\r?\n/).length, 37)
    const report = JSON.parse(await download('report'))
    assert.equal(report.result.status, 'pass')
    assert.equal(report.config.jaw, 'custom')
    assert.equal(report.placementTests.length, 36)
    assert.equal(report.geometry, undefined)
    assert(report.result.sizing.massGrams > 18)
    await el('[data-trial="31"]').click()
    await check('pass')
    await act('run')
    await p.waitForFunction(
      () => document.querySelector('#time').value === '1000',
    )
    assert.match(await el('#readout').textContent(), /释放/)
    console.log(
      'Pass · STL, project and report round-trips, 36 placements and motion',
    )
    await el('#example').selectOption('nut')
    await check('review')
    await act('angles')
    await el('[data-trial="47"]').waitFor()
    const results = JSON.parse(await download('report')).placementTests
    assert.equal(results.length, 48)
    assert.equal(results[6].yaw, 30)
    assert.equal(results[6].status, 'pass')
    assert.equal(results[6].study, 'yaw')
    await el('[data-trial="6"]').click()
    await check('pass')
    assert.equal(await field('part.yaw').inputValue(), '30')
    for (const lang of ['zh', 'en']) {
      if (lang === 'en') await act('lang')
      for (const width of [320, 375, 820, 1024, 1350]) {
        await p.setViewportSize({ width, height: 810 })
        for (const id of ['task', 'motors', 'camera', 'jaws']) {
          await el('nav [data-tab="' + id + '"]').evaluate((b) => b.click())
          await noOverflow()
        }
        await el('.hero [data-act=import]').evaluate((b) => b.click())
        assert(
          await el('dialog[open]').evaluate(
            (d) => d.scrollWidth <= d.clientWidth + 1,
          ),
        )
        await el('dialog[open] #cancel').evaluate((b) => b.click())
      }
    }
    assert((await p.pdf({ format: 'A4' })).length > 4096)
    console.log('Pass · bilingual narrow and wide screens, PDF')
    url.searchParams.delete('view')
    await p.goto(url.href)
    await check('pass')
    await el('[data-view="iso"]').waitFor()
    await el('[data-view="camera"]').click()
    await act('fit')
    await act('run')
    await p.waitForFunction(
      () => document.querySelector('#time').value === '1000',
    )
    await el('#example').selectOption('heavy')
    await check('fail')
    assert.deepEqual(errors, [])
    assert.deepEqual(network, [])
    console.log('Pass · 3D rendering, sensor, no external assets or uploads')
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
