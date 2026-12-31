// Exercise the release HTML. Only synthetic frames and an isolated browser profile
// are used. No hardware permissions or user data are required.
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const { chromium } = require('playwright')
const { pathToFileURL } = require('node:url')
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
      viewport: { width: 1360, height: 930 },
      acceptDownloads: true,
    })
    const errors = [],
      net = []
    p.on('pageerror', (e) => {
      console.error(e.message)
      errors.push(e.message)
    })
    p.on('request', (r) => {
      if (/^https?:/.test(r.url()) && r.resourceType() !== 'document')
        net.push(r.url())
    })
    p.setDefaultTimeout(30000)
    const url = new URL(
      process.env.SYSTEM_URL || pathToFileURL('dist/site/system.html'),
    )
    url.searchParams.set('view', 'plan')
    url.searchParams.set('lang', 'zh')
    url.searchParams.set('demo', 'scan')
    const el = (s) => p.locator(s),
      click = (s) => el(s).evaluate((node) => node.click())
    const shot = async (selector, name) => {
      if (!process.env.SCAN_SHOTS) return
      await p.evaluate(() => document.fonts.ready)
      await el(selector).screenshot({
        path: process.env.SCAN_SHOTS + '-' + name + '.jpg',
        quality: 92,
      })
    }
    const download = async (selector) => {
      const [d] = await Promise.all([
        p.waitForEvent('download'),
        el(selector).click(),
      ])
      return (await fs.readFile(await d.path())).toString()
    }
    const report = async () => JSON.parse(await download('[data-act=report]'))
    await p.goto(url.href)
    await el('#sc-readout strong').waitFor()
    assert.equal(await el('[data-target]').count(), 3)
    assert.match(await el('#sc-readout').innerText(), /圆柱/)
    await click('[data-target="2"]')
    assert.match(await el('#sc-readout').innerText(), /六角柱/)
    await click('[data-target="1"]')
    assert.match(await el('#sc-readout').innerText(), /45°/)
    await el('#sc-estimate').waitFor()
    await shot('.scan-dialog', 'scan')
    const [card] = await Promise.all([
      p.waitForEvent('download'),
      el('#sc-card').click(),
    ])
    assert(
      (await fs.readFile(await card.path())).equals(
        await fs.readFile('CAD/Modular/bench/scale-card.pdf'),
      ),
    )
    await el('#sc-mode').selectOption('reference')
    assert(await el('#sc-apply').isDisabled())
    await el('#sc-ref').selectOption('1')
    assert(await el('#sc-apply').isDisabled())
    await el('#sc-ref').selectOption('0')
    await el('#sc-mm').fill('24')
    assert(!(await el('#sc-apply').isDisabled()))
    await el('#sc-mode').selectOption('demo')
    await el('#sc-apply').click()
    const r = await report()
    assert.equal(r.config.part.shape, 'box')
    assert.ok(
      Math.abs(r.config.part.width - 26) < 0.3 &&
        Math.abs(r.config.part.depth - 18) < 0.3,
    )
    assert.equal(r.imageMeasurement.source, 'demo')
    assert.equal(r.imageMeasurement.scale.mode, 'demo')
    assert.equal(r.config.part.yaw, 45)
    assert.equal(r.bench.count, 0)
    await click('[data-act=search]')
    await el('[data-rank="0"]').waitFor()
    await click('[data-find=close]')
    await el('[data-config="part.width"]').fill('30')
    await el('[data-config="part.width"]').blur()
    assert.equal((await report()).imageMeasurement, undefined)
    console.log(
      'Pass · automatic shape and angle, scale via separate object, test, search and stale report removal',
    )
    await click('[data-act=reset]')
    await click('[data-act=scan]')
    const makePng = async (kind) => {
      const png = await p.evaluate((kind) => {
        const cv = document.createElement('canvas')
        cv.width = 800
        cv.height = 500
        const ctx = cv.getContext('2d')
        ctx.fillStyle = '#f2f4fa'
        ctx.fillRect(0, 0, 800, 500)
        if (kind !== 'none') {
          ctx.fillStyle = '#1d6784'
          ctx.beginPath()
          ctx.arc(kind === 'edge' ? 10 : 410, 265, 60, 0, Math.PI * 2)
          ctx.fill()
        }
        return cv.toDataURL('image/png').split(',')[1]
      }, kind)
      await el('#sc-file').setInputFiles({
        name: kind + '.png',
        mimeType: 'image/png',
        buffer: Buffer.from(png, 'base64'),
      })
      await el('#sc-preview').waitFor()
    }
    await makePng('none')
    await el('#sc-hint.sc-warn').waitFor()
    assert(await el('#sc-apply').isDisabled())
    await makePng('edge')
    await el('#sc-readout').filter({ hasText: '截断' }).waitFor()
    assert(await el('#sc-apply').isDisabled())
    await makePng('round')
    await el('#sc-readout strong').waitFor()
    assert(await el('#sc-apply').isDisabled())
    await el('#sc-mode').selectOption('ruler')
    await el('#sc-mm').fill('80')
    assert(await el('#sc-confirm').isDisabled())
    await el('#sc-preview').evaluate((cv) => {
      const r = cv.getBoundingClientRect()
      for (const x of [120, 520])
        cv.onclick({
          clientX: r.left + (r.width * x) / 800,
          clientY: r.top + r.height * 0.2,
        })
    })
    assert(await el('#sc-confirm').isEnabled())
    assert(await el('#sc-apply').isDisabled())
    await el('#sc-confirm').check()
    assert(await el('#sc-apply').isEnabled())
    await el('#sc-position').check()
    assert(await el('#sc-apply').isDisabled())
    await el('#sc-confirm').check()
    await el('#sc-apply').click()
    const actual = await report()
    assert.equal(actual.imageMeasurement.scale.mode, 'ruler')
    assert.equal(actual.imageMeasurement.source, 'image')
    assert.equal(actual.config.part.x, 2)
    assert.equal(actual.config.part.z, 55)
    assert(Math.abs(actual.config.part.width - 24) < 0.2)
    assert(!JSON.stringify(actual).includes('data:image'))
    console.log(
      'Pass · rejected blank and clipped frames, calibrated local PNG, real image confirmation and position',
    )
    await click('[data-act=scan]')
    await p.evaluate(() => {
      const api = {
        getUserMedia: async () => {
          throw Error('denied')
        },
      }
      Object.defineProperty(navigator, 'mediaDevices', {
        value: api,
        configurable: true,
      })
    })
    await click('#sc-start')
    await el('#sc-hint.sc-warn').waitFor()
    await p.evaluate(() => {
      navigator.mediaDevices.getUserMedia = async () => {
        const cv = document.createElement('canvas')
        cv.width = 600
        cv.height = 400
        window.feed = cv.captureStream(10)
        const ctx = cv.getContext('2d')
        window.drawTimer = setInterval(() => {
          ctx.fillStyle = 'white'
          ctx.fillRect(0, 0, 600, 400)
          ctx.fillStyle = '#2255ea'
          ctx.fillRect(175, 120, 250, 160)
        }, 40)
        return window.feed
      }
    })
    await click('#sc-start')
    await el('#sc-capture:enabled').waitFor()
    await el('#sc-capture').click()
    await el('#sc-readout').filter({ hasText: '方块' }).waitFor()
    assert(
      await p.evaluate(() => {
        clearInterval(window.drawTimer)
        return window.feed.getTracks()[0].readyState === 'ended'
      }),
    )
    await click('#sc-close')
    console.log(
      'Pass · simulated camera refusal, preview, frozen frame and track cleanup',
    )
    url.searchParams.set('demo', 'bench')
    await p.goto(url.href)
    await el('#bench-time').waitFor()
    await shot('#bench', 'bench')
    await el('#bench-time').fill('5')
    await click('[data-observed=success]')
    assert.equal(await el('#bench-count').textContent(), '0')
    await el('#bench-time').fill('2.1')
    await click('[data-observed=success]')
    await el('#bench-note').fill('synthetic observation')
    await click('[data-observed=slip]')
    assert.equal(await el('#bench-rate').textContent(), '50%')
    assert.equal(await el('#bench-diff').textContent(), '1 / 2')
    const csv = await download('#bench-csv')
    assert(csv.includes('synthetic observation'))
    const saved = await report()
    assert.equal(saved.bench.successRate, 0.5)
    assert.equal(saved.bench.failureCounts.slip, 1)
    assert(!JSON.stringify(saved).includes('synthetic observation'))
    await p.reload()
    assert.equal(await el('#bench-count').textContent(), '2')
    await el('[data-config="part.mass"]').fill('30')
    await el('[data-config="part.mass"]').blur()
    assert.equal(await el('#bench-count').textContent(), '0')
    await click('[data-act=reset]')
    await click('#bench-undo')
    assert.equal(await el('#bench-count').textContent(), '1')
    await click('#bench-undo')
    console.log(
      'Pass · bench observation stats, deadlines, scoped persistence, undo, CSV & report',
    )
    for (const lang of ['zh', 'en']) {
      url.searchParams.set('demo', 'scan')
      url.searchParams.set('lang', lang)
      await p.goto(url.href)
      await el('#sc-readout strong').waitFor()
      for (const width of [320, 375, 768, 795, 1024, 1380]) {
        await p.setViewportSize({ width, height: 815 })
        const layout = await p.evaluate(() => {
          const d = document.querySelector('dialog')
          return [
            innerWidth,
            document.documentElement.scrollWidth,
            d.scrollWidth,
            d.clientWidth,
          ]
        })
        assert(
          layout[1] <= width + 1 && layout[2] <= layout[3] + 1,
          lang + ' / ' + layout.join(','),
        )
      }
    }
    assert.deepEqual(net, [])
    assert.deepEqual(errors, [])
    console.log(
      'Pass · bilingual phone and desktop layouts and no remote transfers',
    )
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
