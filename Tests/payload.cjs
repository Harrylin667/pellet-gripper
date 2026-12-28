// Build first. With Playwright installed, run node Tests/payload.cjs
const { chromium } = require('playwright')
const { pathToFileURL } = require('node:url')
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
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
      acceptDownloads: true,
      viewport: { width: 1350, height: 820 },
    })
    p.setDefaultTimeout(15000)
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    const sel = (s) => p.locator(s)
    const btn = (v) => sel('[data-v2="' + v + '"]')
    const press = (v) => btn(v).click()
    const atMass = (g) =>
      p.waitForFunction(
        (n) =>
          document
            .querySelector('[data-v2="mass:' + n + '"]')
            ?.getAttribute('aria-pressed') === 'true',
        g,
      )
    const download = async (v) => {
      const [file] = await Promise.all([p.waitForEvent('download'), press(v)])
      return fs.readFile(await file.path())
    }
    for (const offline of [false, true]) {
      const url = pathToFileURL(
        offline ? 'dist/index.html' : 'dist/site/index.html',
      )
      if (offline) url.searchParams.set('view', 'plan')
      url.hash = 'modular/groove/cylinder/20/0.15/8g'
      await p.goto(url.href)
      await atMass(8)
      assert.equal(await sel('#load-grid button').count(), 18)
      assert.equal(await btn('weigh:groove:8').textContent(), '3/3')
      assert.equal(await btn('weigh:mini:8').textContent(), '0/3')
      assert.equal(await btn('weigh:flat:8').textContent(), '0/3?')
      await press('chooser')
      const visible = await sel('#m-load h2').boundingBox()
      assert(visible.y >= 50 && visible.y < 230)
      await sel('[data-scope=both]').click()
      assert.equal(await btn('weigh:mini:8').textContent(), '3/6')
      await sel('#load-input').fill('7.4')
      assert.match(
        await sel('#load-verdict').textContent(),
        /6 g and 8 g.*V-groove/,
      )
      await sel('#load-input').fill('18')
      assert.match(await sel('#load-verdict').textContent(), /4 to 16 g/)
      await sel('#load-input').fill('')
      assert(
        (await download('loadcsv')).equals(
          await fs.readFile('dist/site/payload.csv'),
        ),
      )
      await press('weigh:mini:6')
      await atMass(6)
      await press('frame:50')
      await press('mass:8')
      await atMass(8)
      assert.equal(await sel('#m-time').inputValue(), '50')
      assert.equal(await sel('.m-result[aria-pressed=true] .missed').count(), 1)
      await press('offset:2')
      assert.match(p.url(), /mini\/cylinder\/20\/0.15\/2\/8g$/)
      await p.reload()
      await atMass(8)
      const data = JSON.parse((await download('json')).toString())
      assert.equal(data.massMode, 'fixed')
      assert.equal(data.run.massG, 8)
      assert.equal(data.run.frames[0][3], 2)
      assert.equal(data.sensitivity.result8000, 'missed')
      const csv = (await download('csv')).toString().trim().split(/\r?\n/)
      assert.equal(csv.length, 163)
      const col = csv[0].split(',').indexOf('massG')
      assert(csv.slice(1).every((row) => row.split(',')[col] === '8'))
      for (const g of [12, 16, 4, 10]) {
        await press('mass:' + g)
        await atMass(g)
        assert.match(await sel('#m-signal').textContent(), new RegExp(g + ' g'))
      }
      await sel('.load-study summary').click()
      await press('example')
      await atMass(0)
      assert.match(p.url(), /groove\/cylinder\/20\/0.15$/)
      for (const lang of ['en', 'zh']) {
        if (lang === 'zh') await sel('[data-act=lang]').first().click()
        for (const w of [320, 375, 660, 768, 940, 1024, 1344]) {
          await p.setViewportSize({ width: w, height: 805 })
          const fit = await p.evaluate(() =>
            [
              ...document.querySelectorAll(
                '#load-grid,#load-grid button,.load-pick,.load-query,body',
              ),
            ].every((el) => el.scrollWidth <= el.clientWidth + 1),
          )
          assert(fit, 'load layout at ' + w + ' ' + lang)
        }
      }
      console.log(
        'PASS ' +
          (offline ? 'single file' : 'Pages') +
          ' · six masses, scope, weight lookup, frame, offset links, exports and layouts',
      )
    }
    // A late response must never replace the subsequent selection.
    // Give this in-memory copy an HTTP origin so Chromium can intercept
    // failed and reordered requests consistently, even for local builds.
    const origin = 'https://gripper.test/'
    await p.route(origin + '**', async (route) => {
      const name = new URL(route.request().url()).pathname.slice(1)
      if (!/^[a-zA-Z0-9_-]+\.(js|html|jpg|mp4)$/.test(name))
        return route.fulfill({ status: 404, body: '' })
      return route.fulfill({ path: 'dist/site/' + name })
    })
    const base = origin + 'index.html?lang=en&view=plan#modular'
    await p.goto(base)
    await atMass(0)
    await press('module:groove')
    await press('object:box')
    await press('offset:-2')
    await press('mass:8')
    await atMass(8)
    assert.equal(await sel('#m-time').inputValue(), '0')
    assert(await btn('toggle').isDisabled())
    assert.match(await sel('#m-signal').textContent(), /Start pose/)
    const raw = JSON.parse((await download('json')).toString())
    assert.equal(raw.replayWithheld, true)
    assert.equal(raw.sensitivity.review, true)
    await press('mass:0')
    await atMass(0)
    assert(!(await btn('toggle').isDisabled()))
    assert.equal(await sel('#m-time').inputValue(), '30')
    await p.route('**/payload12-v22.js', (route) => route.abort(), { times: 1 })
    await press('mass:12')
    await p.waitForFunction(() =>
      document.querySelector('#load-message').textContent.includes('retry'),
    )
    await atMass(0)
    await press('mass:12')
    await atMass(12)
    let release
    const gate = new Promise((r) => (release = r))
    await p.route(
      '**/payload4-v22.js',
      async (route) => {
        await gate
        await route.fallback()
      },
      { times: 1 },
    )
    const firstRequest = p.waitForRequest('**/payload4-v22.js')
    await press('mass:4')
    await firstRequest
    await press('mass:0')
    release()
    await p.waitForFunction(
      () => typeof assets.payload4 !== 'undefined' && assets.payload4 !== null,
    )
    await atMass(0)
    assert.deepEqual(errors, [])
    console.log('PASS · unavailable archive, retry and late response')
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
