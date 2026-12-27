const { chromium } = require('playwright')
const { pathToFileURL } = require('node:url')
const assert = require('node:assert/strict')
;(async () => {
  const modulePath = process.env.TEST_BROWSER_MODULE
  const c = modulePath ? (await import(modulePath)).default : null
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
    const p = await b.newPage({ viewport: { width: 1366, height: 840 } })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    const start = pathToFileURL('dist/index.html').href
    const click = (k) =>
      p
        .locator('[data-act="' + k + '"]')
        .first()
        .click()
    const travel = (n) =>
      p.locator('#travel').evaluate((s, n) => {
        s.value = n
        s.dispatchEvent(new Event('input', { bubbles: true }))
      }, n)
    const image = () => p.locator('#viewport canvas').screenshot()
    await p.goto(start)
    await p.locator('.plan canvas').waitFor()
    const open = await image()
    await travel(0)
    assert.ok(!open.equals(await image()))
    await click('page:assembly')
    await p.locator('[data-act="hide:4"]').waitFor()
    assert.equal(await p.locator('[data-act=glb]').count(), 0)
    await click('hide:4')
    await click('page:design')
    await click('design:3')
    await click('lang')
    await p.goto(start + '?view=plan#lab')
    await p.waitForFunction(
      () => document.querySelector('#scenario')?.options.length > 10,
    )
    await travel(66)
    assert.deepEqual(
      (await p.locator('#counts strong').allTextContents()).map(Number),
      [35, 0, 32],
    )
    await p.locator('#scenario').selectOption({ label: '6.6 mm slot' })
    await travel(66)
    assert.deepEqual(
      (await p.locator('#counts strong').allTextContents()).map(Number),
      [26, 26, 0],
    )
    await p.setViewportSize({ width: 375, height: 810 })
    await click('lang')
    await click('play')
    await p.waitForFunction(
      () =>
        Number(document.getElementById('travel').value) > 1 &&
        Number(document.getElementById('travel').value) < 66,
    )
    await click('play')
    assert.equal(await p.locator('html').getAttribute('lang'), 'zh-CN')
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth > innerWidth),
      false,
    )
    assert.deepEqual(errors, [])
    console.log(
      'PASS · no WebGL, moving jaws, bilingual mobile playback and cohort counts',
    )
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
