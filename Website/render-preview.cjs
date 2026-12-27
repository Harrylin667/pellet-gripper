// Optional. Rebuild the 1° overview frames after a geometry or lighting change.
// npm run build && node Website/render-preview.cjs && npm run build
const { chromium } = require('playwright')
const { pathToFileURL } = require('node:url')
const fs = require('node:fs/promises')
;(async () => {
  const c = process.env.TEST_BROWSER_MODULE
    ? (await import(process.env.TEST_BROWSER_MODULE)).default
    : null
  const b = await chromium.launch(
    c
      ? {
          executablePath: await c.executablePath(),
          args: c.args.filter((a) => !a.startsWith('--disable-web-security')),
        }
      : { args: ['--enable-unsafe-swiftshader'] },
  )
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 1100 } })
    await p.goto(pathToFileURL('dist/index.html').href)
    if (await p.locator('#viewport.plan').count())
      throw Error('WebGL 2 required to generate frames')
    await p.addStyleTag({
      content:
        '#viewport {width:1008px!important;height:756px!important;inset:0!important;}',
    })
    await p.waitForFunction(
      () => document.querySelector('#viewport canvas')?.height === 756,
    )
    const frames = []
    for (let angle = 0; angle <= 32; angle++) {
      const frame = await p.evaluate(async (a) => {
        const s = document.querySelector('#travel')
        s.value = a
        s.dispatchEvent(new Event('input', { bubbles: true }))
        await new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        )
        return document
          .querySelector('#viewport canvas')
          .toDataURL('image/webp', 0.9)
      }, angle)
      if (
        !frame.startsWith('data:image/webp;') ||
        frame.length < 5000 ||
        frames.includes(frame)
      )
        throw Error('Missing frame ' + angle)
      frames.push(frame)
    }
    await fs.writeFile('Website/preview.json', JSON.stringify(frames) + '\n')
    console.log(
      'Preview frames',
      frames.length,
      JSON.stringify(frames).length,
      'bytes',
    )
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
