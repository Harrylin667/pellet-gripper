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
    await p.locator('#seed').selectOption({ label: '种子 43' })
    for (const [index, delivered] of [
      [1, 20],
      [2, 0],
    ]) {
      await click('preset:' + index)
      await travel(66)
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
      'PASS · deployed assets, 12 hero layouts, preview controls, same-seed comparisons, browser back and gzip fallback',
    )
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
