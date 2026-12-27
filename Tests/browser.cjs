// npm run build first. See README for optional Playwright setup.
const { chromium } = require('playwright')
const { pathToFileURL } = require('node:url')
const { resolve } = require('node:path')
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
;(async () => {
  const options = process.env.TEST_BROWSER_MODULE
    ? (await import(process.env.TEST_BROWSER_MODULE)).default
    : null
  const browser = await chromium.launch(
    options
      ? {
          args: options.args.filter(
            (x) => !x.startsWith('--disable-web-security'),
          ),
          executablePath: await options.executablePath(),
        }
      : { args: ['--enable-unsafe-swiftshader'] },
  )
  try {
    const p = await browser.newPage({
      viewport: { width: 1366, height: 840 },
      acceptDownloads: true,
    })
    p.setDefaultTimeout(20000)
    const errors = []
    p.on('pageerror', (err) => {
      errors.push(err.message)
      console.error(err.message)
    })
    p.on('console', (msg) => {
      if (msg.type() === 'warning' || msg.type() === 'error')
        console.log(msg.text().slice(0, 120))
    })
    const click = (a) =>
      p
        .locator('[data-act="' + a + '"]')
        .first()
        .click()
    const route = async (name) => {
      await click('page:' + name)
      await p.locator('[data-page="' + name + '"]').waitFor()
    }
    const slide = (selector, n) =>
      p.locator(selector).evaluate((input, n) => {
        input.value = n
        input.dispatchEvent(new Event('input', { bubbles: true }))
      }, n)
    const save = async (action) => {
      const [dl] = await Promise.all([
        p.waitForEvent('download'),
        click(action),
      ])
      return fs.readFile(await dl.path())
    }
    await p.goto(
      process.env.TEST_URL || pathToFileURL(resolve('dist/index.html')).href,
    )
    await p.locator('canvas').waitFor()
    await click('movie')
    // Wait for actual playback, including on slow software-rendered browsers.
    await p.waitForFunction(() => {
      const media = document.querySelector('video')
      return media && (media.error || (media.videoWidth > 0 && media.currentTime > 0))
    })
    const video = await p
      .locator('video')
      .evaluate((v) => [
        v.videoWidth,
        v.duration,
        v.currentTime,
        v.error?.message,
      ])
    console.log('Video', video)
    assert.equal(video[3], undefined, video[3])
    assert.ok(video[0] > 0 && video[2] > 0, 'Video did not play')
    await click('close')
    await click('photo:0')
    await click('next')
    await click('prev')
    await click('close')
    await click('full')
    await p.keyboard.press('Escape')
    await click('play')
    await p.waitForTimeout(500)
    await click('play')
    await click('in')
    await click('out')
    await click('fit')
    assert.ok((await save('snap')).length > 5000)
    console.log('Gallery, controls and PNG passed')
    await route('assembly')
    for (const v of ['front', 'side', 'top', 'bottom', 'iso'])
      await click('view:' + v)
    await click('explode')
    await p.waitForTimeout(1500)
    await click('part:2')
    await click('hide:1')
    await click('hide:1')
    await click('explode')
    await p.waitForTimeout(1200)
    const glb = await save('glb')
    assert.equal(glb.toString('ascii', 0, 4), 'glTF')
    assert.equal(glb.readUInt32LE(8), glb.length)
    console.log('Assembly and GLB passed', glb.length)
    await route('analysis')
    await slide('[data-p=gap]', 6.5)
    assert.ok(await p.locator('.warn').count())
    await slide('#travel', 35)
    await slide('[data-p=torque]', 0.18)
    assert.equal(await p.locator('#curves svg').count(), 2)
    await click('reset')
    assert.match(await p.locator('#margin').innerText(), /0.30/)
    await route('design')
    await click('design:3')
    await slide('[data-p=length]', 59)
    assert.equal(JSON.parse(await save('save')).parameters.length, 59)
    console.log('Parameter propagation passed')
    await route('lab')
    await p.waitForFunction(
      () => document.querySelector('#scenario').options.length > 10,
    )
    const choices = await p.locator('#scenario option').allTextContents()
    console.log('Scenarios', choices.length)
    for (const keyword of [
      'No end guards',
      '6.6 mm slot',
      'Fast',
      'V4',
      '3 mm setback',
      '8 kHz',
    ]) {
      const choice = choices.find((c) => c.includes(keyword))
      await p.locator('#scenario').selectOption({ label: choice })
      await slide('#travel', 100)
      const replay = JSON.parse(await save('json'))
      const counts = await p.locator('#counts strong').allTextContents()
      const { pickup, lost, delivered } = replay.result
      assert.deepEqual(counts.map(Number), [pickup, lost, delivered])
      if (keyword === '6.6 mm slot') assert.equal(delivered, 0)
      console.log(choice, counts)
    }
    assert.equal((await save('csv')).toString().trim().split('\n').length, 21)
    await click('replay')
    await p.waitForTimeout(300)
    await click('replay')
    await route('notes')
    for (const lang of ['zh-CN', 'en']) {
      await click('lang')
      assert.equal(await p.locator('html').getAttribute('lang'), lang)
      for (const width of [375, 768, 1280]) {
        await p.setViewportSize({ width, height: 810 })
        for (const name of [
          'home',
          'assembly',
          'analysis',
          'design',
          'lab',
          'notes',
        ]) {
          await route(name)
          const overflow = await p.evaluate(
            () => document.documentElement.scrollWidth - innerWidth,
          )
          assert.ok(overflow <= 1, [lang, width, name, overflow].join(' '))
        }
      }
    }
    assert.deepEqual(errors, [])
    console.log(
      'PASS · offline video, 3D, bilingual and 36 responsive page checks',
    )
  } finally {
    await browser.close()
  }
})().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
