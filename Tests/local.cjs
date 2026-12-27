const { chromium } = require('playwright')
const assert = require('node:assert/strict')
;(async () => {
  const c = process.env.TEST_BROWSER_MODULE
    ? (await import(process.env.TEST_BROWSER_MODULE)).default
    : null
  const b = await chromium.launch(
    c
      ? {
          args: c.args.filter((x) => !x.startsWith('--disable-web-security')),
          executablePath: await c.executablePath(),
        }
      : { args: ['--enable-unsafe-swiftshader'] },
  )
  try {
    const p = await b.newPage()
    p.on('pageerror', console.error)
    await p.goto('http://127.0.0.1:4174/#lab')
    await p.waitForFunction(
      () => document.querySelector('#scenario').options.length >= 17,
    )
    await p.fill('[name=count]', '70')
    await p.fill('[name=diameter]', '6.2')
    await p.fill('[name=seed]', '55')
    await p.fill('[name=gap]', '5.6')
    await p.fill('[name=length]', '54')
    const [res] = await Promise.all([
      p.waitForResponse((r) => r.url().endsWith('/trial')),
      p.click('#trial button'),
    ])
    const x = await res.json()
    console.log(x.config, x.result)
    assert.ok(res.ok())
    await p.waitForFunction(() =>
      document
        .querySelector('#scenario')
        .selectedOptions[0].textContent.includes('Custom'),
    )
    assert.equal(x.frames[0].balls.length, 210)
    assert.equal(x.config.seed, 55)
    assert.equal(x.config.length, 54)
    await p.fill('[name=length]', '64')
    await p.fill('[name=angle]', '35')
    await p.click('#trial button')
    await p.getByText(/could intersect/).waitFor()
    console.log('PASS · new solver run and geometry guard')
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
