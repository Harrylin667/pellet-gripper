// Exercise the actual deployable directory, including archived file:// use.
// npm run build && node Tests/studio.cjs
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const { chromium } = require('playwright')
;(async () => {
  const c = process.env.TEST_BROWSER_MODULE
    ? (await import(process.env.TEST_BROWSER_MODULE)).default
    : null
  const b = await chromium.launch({
    executablePath: c ? await c.executablePath() : undefined,
    args: [
      ...(c
        ? c.args.filter((x) => !x.startsWith('--disable-web-security'))
        : []),
      '--disable-webgl',
    ],
  })
  try {
    const p = await b.newPage({
      viewport: { width: 393, height: 852 },
      reducedMotion: 'reduce',
      hasTouch: true,
    })
    const errors = [],
      requests = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('request', (r) => requests.push(r.url().split('/').pop()))
    p.setDefaultTimeout(20000)
    const start =
      process.env.STUDIO_URL || pathToFileURL('dist/site/index.html').href
    const click = (name) =>
      p
        .locator('[data-act="' + name + '"]')
        .first()
        .click()
    const travel = (value) =>
      p.locator('#travel').evaluate((s, value) => {
        s.value = value
        s.dispatchEvent(new Event('input', { bubbles: true }))
      }, value)
    const imagesLoaded = () =>
      p.evaluate(async () => {
        await Promise.all(
          Array.from(document.images, (img) => {
            img.loading = 'eager'
            return img.decode()
          }),
        )
      })
    await p.goto(start)
    const canvas = p.locator('#viewport canvas')
    await p.waitForFunction(() =>
      document
        .querySelector('#viewport canvas')
        ?.getAttribute('aria-label')
        ?.includes('one-degree'),
    )
    await p.waitForFunction(
      () => typeof assets !== 'undefined' && assets.preview?.length === 33,
    )
    await imagesLoaded()
    assert(!requests.includes('packed.js'))
    assert(!requests.includes('cycle.mp4'))
    const initial = await canvas.screenshot()
    await travel(0)
    await p.waitForTimeout(300)
    assert(!initial.equals(await canvas.screenshot()))
    await click('inspect')
    const tour = p.locator('#inspection')
    await tour.waitFor()
    for (const [key, image] of [
      ['ArrowRight', 'IMG_1014.jpg'],
      ['ArrowRight', 'gripper-open.jpg'],
      ['ArrowRight', 'IMG_2696.jpg'],
      ['ArrowLeft', 'gripper-open.jpg'],
    ]) {
      await p.keyboard.press(key)
      const img = tour.locator('img')
      await img.evaluate((el) => el.decode())
      assert.equal(await img.getAttribute('src'), image)
    }
    await p.keyboard.press('Escape')
    assert.equal(
      await p.evaluate(() => document.activeElement.dataset.act),
      'inspect',
    )
    await p.locator('.inspect').tap()
    const screen = await tour.locator('figure').boundingBox()
    const session = await p.context().newCDPSession(p)
    const touch = (type, u) =>
      session.send('Input.dispatchTouchEvent', {
        type,
        touchPoints:
          type === 'touchEnd'
            ? []
            : [
                {
                  x: screen.x + screen.width * u,
                  y: screen.y + screen.height * 0.52,
                },
              ],
      })
    await touch('touchStart', 0.82)
    for (let i = 7; i >= 2; i--) await touch('touchMove', i / 10)
    await touch('touchEnd')
    await tour.locator('img[src="IMG_1014.jpg"]').waitFor()
    await tour.locator('.close').tap()
    await tour.waitFor({ state: 'hidden', timeout: 3000 })
    await session.detach()
    await click('full')
    await p.keyboard.press('Escape')
    await click('movie')
    await p.waitForFunction(
      () => document.querySelector('video')?.currentTime > 0,
    )
    await click('close')
    for (const lang of ['en', 'zh-CN']) {
      if (lang === 'zh-CN') await click('lang')
      for (const [width, height] of [
        [320, 640],
        [375, 667],
        [393, 852],
        [768, 1024],
        [1280, 720],
        [1440, 960],
      ]) {
        await p.setViewportSize({ width, height })
        const bad = await p.evaluate(() => {
          const el = (s) => document.querySelector(s)
          const r = (s) => el(s).getBoundingClientRect()
          const checks = {
            page: document.documentElement.scrollWidth <= innerWidth + 1,
            tabs: el('nav').scrollWidth <= el('nav').clientWidth + 1,
            transport: r('.transport').bottom <= innerHeight + 1,
            slider:
              r('#travel').width >= 72 && r('.inspect').right <= innerWidth,
            headline:
              r('h1').height <
              1.55 * parseFloat(getComputedStyle(el('h1')).fontSize),
            icons: Array.from(
              document.querySelectorAll('.details .watch svg'),
            ).every((s) => s.getBoundingClientRect().width <= 20),
          }
          return Object.keys(checks).filter((k) => !checks[k])
        })
        assert.deepEqual(bad, [], [lang, width, bad].join(' '))
      }
    }
    await p.setViewportSize({ width: 375, height: 812 })
    await p.locator('.details [data-act="page:lab"]').click()
    await p.locator('.presets').waitFor()
    // No seeking between selections. Each preset must preserve the selected instant.
    await click('seek:49')
    await click('preset:1')
    assert.equal(await p.locator('#value').textContent(), '1.96 s')
    assert.equal(await p.locator('#travel').inputValue(), '49')
    await click('full')
    await click('seek:66')
    assert.deepEqual(await p.locator('.monitor strong').allTextContents(), [
      '32',
      '9',
      '22',
    ])
    await p.keyboard.press('Escape')
    for (const [n, expected] of [
      [0, 32],
      [1, 22],
      [2, 0],
    ]) {
      await click('preset:' + n)
      assert.equal(await p.locator('#value').textContent(), '2.64 s')
      assert.equal(
        Number(await p.locator('#counts strong').last().textContent()),
        expected,
      )
    }
    await p.locator('#seed').selectOption({ label: '种子 43' })
    for (const [index, delivered] of [
      [1, 20],
      [2, 0],
    ]) {
      await click('preset:' + index)
      assert.equal(await p.locator('#travel').inputValue(), '66')
      assert.equal(
        await p.locator('#seed option:checked').textContent(),
        '种子 43',
      )
      assert.equal(
        Number(await p.locator('#counts strong').last().textContent()),
        delivered,
      )
      assert.equal(
        await p
          .locator('.presets [aria-pressed=true]')
          .getAttribute('data-act'),
        'preset:' + index,
      )
    }
    await click('preset:0')
    await click('lang')
    assert.equal(
      await p.locator('#seed option:checked').textContent(),
      'Seed 43',
    )
    await click('seek:36')
    await p.locator('#travel').press('ArrowRight')
    assert.equal(await p.locator('#travel').inputValue(), '37')
    await click('seek:0')
    assert.equal(await p.locator('#value').textContent(), '0.00 s')
    for (const [width, height] of [
      [320, 640],
      [390, 844],
      [844, 390],
      [1366, 850],
    ]) {
      await p.setViewportSize({ width, height })
      await click('full')
      const ok = await p.evaluate(() => {
        const rect = (sel) =>
          document.querySelector(sel).getBoundingClientRect()
        const monitor = document.querySelector('.monitor')
        return (
          monitor.scrollWidth <= monitor.clientWidth + 1 &&
          rect('.monitor').right <= rect('.stack').left + 1 &&
          rect('.checkpoints').bottom <= rect('.transport').top + 1
        )
      })
      assert.ok(ok, 'full-screen controls at ' + width)
      await p.keyboard.press('Escape')
    }
    await p.goBack()
    await p.locator('[data-page=home]').waitFor()
    await p.addInitScript(() => {
      window.DecompressionStream = undefined
    })
    await p.goto(start + '?view=plan#lab')
    await p
      .locator('.options [role=status]')
      .filter({ hasText: /baseline replay/ })
      .waitFor()
    await travel(66)
    assert.equal(
      Number(await p.locator('#counts strong').last().textContent()),
      32,
    )
    assert.deepEqual(errors, [])
    console.log(
      'PASS · deployed assets, 12 hero layouts, photo tour, 4 full-screen layouts, preview controls, same-instant comparisons, browser back and gzip fallback',
    )
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
