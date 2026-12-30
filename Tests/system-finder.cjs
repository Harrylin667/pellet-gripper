// Optional browser integration test after npm run build, using Playwright Chromium.
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const fs = require('node:fs/promises')
const { chromium } = require('playwright')
;(async () => {
  const c = process.env.TEST_BROWSER_MODULE
    ? (await import(process.env.TEST_BROWSER_MODULE)).default
    : null
  const b = await chromium.launch(
    c
      ? {
          executablePath: await c.executablePath(),
          args: c.args.filter((x) => !x.startsWith('--disable-web-security')),
        }
      : {},
  )
  try {
    const p = await b.newPage({
      acceptDownloads: true,
      viewport: { width: 1350, height: 870 },
    })
    p.setDefaultTimeout(45000)
    const errors = [],
      connections = [],
      workers = []
    p.on('pageerror', (e) => {
      console.error(e)
      errors.push(e.message)
    })
    p.on('request', (r) => {
      if (r.resourceType() !== 'document' && /^https?:/.test(r.url()))
        connections.push(r.url())
    })
    p.on('worker', (w) => workers.push(w.url()))
    const el = (s) => p.locator(s)
    const click = (s) => el(s).evaluate((b) => b.click())
    const act = (id) => click('[data-act="' + id + '"]')
    const find = (id) => click('[data-find="' + id + '"]')
    const download = async (selector) => {
      const [download] = await Promise.all([
        p.waitForEvent('download'),
        el(selector).click(),
      ])
      return fs.readFile(await download.path())
    }
    const ready = () => el('[data-rank="0"]').waitFor()
    const url = new URL(
      process.env.SYSTEM_URL || pathToFileURL('dist/site/system.html'),
    )
    url.searchParams.set('lang', 'zh')
    url.searchParams.set('view', 'plan')
    await p.goto(url.href)
    await el('#verdict[data-status=pass]').waitFor()
    await click('nav [data-tab=camera]')
    await act('cal')
    const png = await p.evaluate(() => {
      const cv = document.createElement('canvas')
      cv.width = 960
      cv.height = 540
      const ctx = cv.getContext('2d')
      ctx.fillStyle = '#eee'
      ctx.fillRect(0, 0, 960, 540)
      ctx.fillStyle = 'teal'
      ctx.fillRect(240, 110, 480, 4)
      ctx.beginPath()
      ctx.arc(485, 280, 60, 0, Math.PI * 2)
      ctx.fill()
      return cv.toDataURL('image/png').split(',')[1]
    })
    await el('#cal-file').setInputFiles({
      name: 'bench.png',
      mimeType: 'image/png',
      buffer: Buffer.from(png, 'base64'),
    })
    await el('#cal-preview').waitFor()
    await el('#cal-mm').fill('96')
    const pair = async (pts) =>
      el('#cal-preview').evaluate((cv, pts) => {
        const box = cv.getBoundingClientRect()
        for (const [x, y] of pts)
          cv.onclick({
            clientX: box.left + (x / 960) * box.width,
            clientY: box.top + (y / 540) * box.height,
          })
      }, pts)
    await pair([
      [240, 112],
      [720, 112],
    ])
    await click('#cal-measure')
    assert(await el('#cal-apply').isDisabled())
    await pair([
      [425, 280],
      [545, 280],
    ])
    assert.match(await el('#cal-width').textContent(), /24 mm/)
    assert(!(await el('#cal-position').isChecked()))
    await click('#cal-position')
    await click('#cal-apply')
    const input = (k) => el('[data-config="part.' + k + '"]').inputValue()
    assert.equal(await input('width'), '24')
    assert.equal(await input('x'), '1')
    assert.equal(await input('z'), '54')
    assert.equal(await el('dialog').count(), 0)
    await act('reset')
    await el('#example').selectOption('block')
    await el('[data-act=search]').click()
    await ready()
    assert(workers.some((s) => s.startsWith('blob:')))
    assert.equal(await el('[data-rank]').count(), 36)
    assert.match(await el('#find-state').textContent(), /36.*324.*18/)
    assert.match(await el('.pick-name').textContent(), /45°/)
    assert.equal(await el('.spot-map .pass').count(), 9)
    const files = process.env.FINDER_SHOTS
    async function shot(name) {
      if (!files) return
      await p.evaluate(() => document.fonts.ready)
      await el('#finder').screenshot({
        path: files + '-' + name + '.jpg',
        quality: 92,
      })
    }
    await shot('block')
    const csv = (await download('[data-find=csv]'))
      .toString()
      .trim()
      .split(/\r?\n/)
    assert.equal(csv.length, 325)
    assert.match(csv[1], /^1,mini,45,9,true,/)
    await find('apply')
    assert.equal(await input('yaw'), '45')
    assert.equal(await el('#verdict').getAttribute('data-status'), 'pass')
    const report = JSON.parse(await download('[data-act=report]'))
    assert.equal(report.config.jaw, 'mini')
    assert.equal(report.setupSearch.base.jaw, 'flat')
    assert.equal(report.setupSearch.total, 324)
    assert.equal(report.setupSearch.candidates[0].trials.length, 9)
    assert.equal(report.version, '3.1')
    await find('restore')
    assert.equal(await input('yaw'), '0')
    assert.equal(await el('#verdict').getAttribute('data-status'), 'review')
    await click('#one-jaw')
    await ready()
    assert.equal(await el('[data-rank]').count(), 12)
    await click('#one-angle')
    await ready()
    assert.equal(await el('[data-rank]').count(), 1)
    assert.equal(await el('[data-find=apply]').count(), 0)
    await el('#example').selectOption('nut')
    assert.equal(await el('#finder').isVisible(), false)
    await act('search')
    await ready()
    assert.equal(await el('[data-find=apply]').count(), 0)
    assert.equal(await el('.spot-map .pass').count(), 3)
    await click('[data-spot="4"]')
    assert.match(await el('#spot-detail').textContent(), /预检通过/)
    await click('[data-spot="0"]')
    assert.doesNotMatch(await el('#spot-detail').textContent(), /预检通过/)
    await shot('nut')
    await find('inspect')
    assert.equal(await input('x'), '-1')
    assert.equal(await input('z'), '51')
    await find('restore')
    await find('close')
    console.log(
      'Pass · image measurement, worker search, angle lock, restore, rejection at offsets, CSV & JSON',
    )
    await p.evaluate(() => {
      window.Worker = undefined
    })
    await el('#example').selectOption('block')
    await p.evaluate(() => {
      document.querySelector('[data-act=search]').click()
      document.querySelector('[data-find=cancel]').click()
    })
    assert.equal(await el('[data-rank]').count(), 0)
    await find('retry')
    await ready()
    assert.match(await el('#find-state').textContent(), /36.*324.*18/)
    for (const lang of ['zh', 'en']) {
      if (lang === 'en') {
        await act('lang')
        await act('search')
        await ready()
      }
      for (const width of [320, 375, 768, 850, 1024, 1380]) {
        await p.setViewportSize({ width, height: 845 })
        const dimensions = await p.evaluate(() => [
          innerWidth,
          document.documentElement.scrollWidth,
        ])
        assert.equal(dimensions[1], width, lang + ' ' + dimensions.join(','))
        if (width === 375) await shot(lang)
      }
    }
    await el('[data-config="part.mass"]').fill('100')
    await el('[data-config="part.mass"]').blur()
    assert.equal(await el('#finder').isVisible(), false)
    await act('search')
    await el('#example').selectOption('cap')
    await p.waitForTimeout(300)
    assert.equal(await el('#finder').isVisible(), false)
    assert.equal(await el('[data-rank]').count(), 0)
    url.searchParams.set('demo', 'measure')
    await p.goto(url.href)
    await el('#cal-preview').waitFor()
    assert.equal(await el('#cal-mm').inputValue(), '60')
    await pair([
      [240, 86],
      [720, 86],
    ])
    await click('#cal-measure')
    await pair([
      [384, 270],
      [576, 270],
    ])
    assert.match(await el('#cal-width').textContent(), /24 mm/)
    if (files)
      await el('dialog').screenshot({
        path: files + '-measure.jpg',
        quality: 92,
      })
    await click('#cal-apply')
    assert.equal(await input('width'), '24')
    assert.match(await el('#message').innerText(), /示例图/)
    url.searchParams.delete('demo')
    url.searchParams.set('example', 'block')
    url.searchParams.set('search', '1')
    await p.goto(url.href)
    await ready()
    assert.equal(await el('#example').inputValue(), 'block')
    assert.equal(await el('[data-rank]').count(), 36)
    assert.deepEqual(errors, [])
    assert.deepEqual(connections, [])
    console.log(
      'Pass · no-worker fallback, cancellation, edit invalidation, bilingual layouts, no network transfers',
    )
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
