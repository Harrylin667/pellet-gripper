// Run after npm run build, using Playwright Chromium. Set MODULAR_URL for a deployed build.
const { chromium } = require('playwright')
const { pathToFileURL } = require('node:url')
const fs = require('node:fs/promises')
const assert = require('node:assert/strict')
const db = require('../Experiments/Modular/runs.json')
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
      : { args: ['--enable-unsafe-swiftshader'] },
  )
  try {
    const p = await b.newPage({
      viewport: { width: 1280, height: 800 },
      acceptDownloads: true,
    })
    const errors = []
    p.on('pageerror', (e) => {
      console.error(e.message)
      errors.push(e.message)
    })
    p.setDefaultTimeout(15000)
    const url =
      process.env.MODULAR_URL || pathToFileURL('dist/site/index.html').href
    const el = (s) => p.locator(s)
    const press = (id) => el('[data-v2="' + id + '"]').click()
    const act = (id) =>
      el('[data-act="' + id + '"]')
        .first()
        .click()
    const save = async (func) => {
      const [dl] = await Promise.all([p.waitForEvent('download'), func()])
      return fs.readFile(await dl.path())
    }
    const frame = async (n) =>
      assert.equal(Number(await el('#m-time').inputValue()), n)
    for (const plan of [false, true]) {
      await p.setViewportSize({ width: 1280, height: 800 })
      const base = new URL(url)
      if (plan) base.searchParams.set('view', 'plan')
      base.hash = 'modular'
      await p.goto(base.href)
      await el('[data-page=modular] #m-time').waitFor()
      assert.equal(await el('.plan-mode').count(), Number(plan))
      await frame(30)
      assert.match(await el('.m-hud').textContent(), /Mini V.*16 mm.*36.0 mm/)
      assert.equal(await el('.m-matrix button').count(), 54)
      const keys = new Set()
      for (const [width, passes, flagged] of [
        [16, 24, 0],
        [20, 27, 2],
        [24, 21, 3],
      ]) {
        await press('filter:' + width)
        assert.equal(await el('.m-matrix button.delivered').count(), passes)
        assert.equal(await el('.m-matrix button.uncertain').count(), flagged)
        const ids = await el('.m-matrix button').evaluateAll((rows) =>
          rows.map((node) => node.dataset.v2),
        )
        ids.forEach((id) => keys.add(id))
      }
      assert.equal(keys.size, 162)
      await press('filter:16')
      await press('case:42')
      await frame(30)
      assert.match(p.url(), /#modular\/mini\/cylinder\/16\/0.15$/)
      await press('offset:-2')
      assert.match(p.url(), /#modular\/mini\/cylinder\/16\/0.15\/-2$/)
      await p.reload()
      await el('#m-time').waitFor()
      assert.match(await el('.m-hud').textContent(), /X -2 mm/)
      const offset = JSON.parse((await save(() => press('json'))).toString())
      assert.equal(offset.run.frames[0][3], -2)
      assert.equal(offset.run.offset, -2)
      await press('offset:2')
      await frame(30)
      await press('offset:0')
      await el('.bench-log summary').click()
      await el('.bench-log input').fill('5.2')
      await el('[data-bench="delivered"]').click()
      assert.equal(await el('.bench-count').textContent(), '1')
      const log = (
        await save(() => el('[data-bench="csv"]').click())
      ).toString()
      assert.match(log, /,physical,mini,cylinder,16,0.15,0,5.2,delivered/)
      await el('[data-bench="undo"]').click()
      assert.equal(await el('.bench-count').textContent(), '0')
      await el('.bench-log summary').click()
      const miniFit = () => el('[data-fit="mini"]').getAttribute('data-contact')
      assert.equal(await miniFit(), 'true')
      await el('#fit-angle').evaluate((el) => {
        el.value = '0.55'
        el.dispatchEvent(new Event('input', { bubbles: true }))
      })
      assert.equal(await miniFit(), 'false')
      await el('#fit-reset').click()
      assert.equal(await miniFit(), 'true')
      await press('swap')
      assert.match(await el('.m-hud').textContent(), /V-groove.*0.0 mm/)
      await press('width:20')
      assert.match(await el('#m-signal').textContent(), /35.9 mm/)
      await press('contact')
      assert.equal(await el('.m-contact').getAttribute('aria-pressed'), 'true')
      await press('frame:50')
      await press('swap')
      await frame(50)
      assert.match(await el('.m-hud').textContent(), /Flat.*0.0 mm/)
      await act('full')
      await press('frame:87')
      await frame(87)
      await p.keyboard.press('Escape')
      assert.match(await el('#m-signal').textContent(), /Missed/)
      await press('compare:groove')
      await frame(87)
      assert.match(await el('#m-signal').textContent(), /Delivered/)
      await act('fit')
      assert.equal(await el('.m-contact').getAttribute('aria-pressed'), 'false')
      await el('.m-force summary').click()
      assert.match(await el('#m-limit').textContent(), /0.069 N.*0.079 N/)
      await el('#m-mass').fill('2')
      assert.match(await el('#m-limit').textContent(), /Positive/)
      await el('#m-torque').fill('-1')
      assert.match(await el('#m-limit').textContent(), /ranges/)
      await frame(87)
      await press('module:flat')
      await press('object:box')
      await press('width:24')
      await press('mu:0.65')
      assert.match(p.url(), /#modular\/flat\/box\/24\/0.65$/)
      await p.reload()
      await el('.m-warn').waitFor()
      assert.equal(
        await el('.m-result[aria-pressed=true] .uncertain').count(),
        1,
      )
      const data = JSON.parse((await save(() => press('json'))).toString())
      assert.deepEqual(data.run, {
        ...JSON.parse(JSON.stringify(db.runs[5])),
        offset: 0,
      })
      assert.equal(data.sensitivity.result8000, 'lifted')
      const csv = (await save(() => press('csv')))
        .toString()
        .trim()
        .split(/\r?\n/)
      assert.equal(csv.length, 163)
      assert.equal(csv.filter((x) => x.endsWith(',true')).length, 5)
      for (const [name, file] of [
        ['flat.step', 'flat/pair.step'],
        ['groove.step', 'groove/pair.step'],
        ['modules.pdf', 'modules.pdf'],
        ['workshop.zip', 'bench/workshop.zip'],
        ['alignment.pdf', 'bench/alignment.pdf'],
        ['mini.pdf', 'mini/mini.pdf'],
        ['mini.step', 'mini/pair.step'],
      ]) {
        const content = await save(() =>
          el('a[download="' + name + '"]').click(),
        )
        assert(content.equals(await fs.readFile('CAD/Modular/' + file)))
      }
      for (const lang of ['en', 'zh-CN']) {
        if (lang === 'zh-CN') await act('lang')
        for (const [width, height] of [
          [320, 640],
          [375, 812],
          [430, 760],
          [568, 320],
          [768, 1024],
          [945, 700],
          [1180, 760],
          [1440, 960],
        ]) {
          await p.setViewportSize({ width, height })
          const bad = await p.evaluate(() => {
            const $ = (s) => document.querySelector(s),
              r = (s) => $(s).getBoundingClientRect()
            const flags = {
              width: document.documentElement.scrollWidth <= innerWidth + 1,
              nav: $('nav').scrollWidth <= $('nav').clientWidth + 1,
              title: r('.m-hud').right <= r('.m-contact').left + 1,
              deck: r('#m-time').width >= 100,
              tiles: r('.m-tiles').right <= innerWidth,
              canvas: r('#viewport').height > 105,
            }
            return Object.entries(flags)
              .filter(([_, ok]) => !ok)
              .map(([k]) => k)
          })
          assert.deepEqual(bad, [], [plan, lang, width, bad].join(' '))
        }
      }
      await p.setViewportSize({ width: 393, height: 852 })
      await press('filter:20')
      await press('case:33')
      assert.match(await el('.m-hud').textContent(), /六角柱/)
      await press('run')
      await p.waitForFunction(
        () => +document.querySelector('#m-time').value > 1,
      )
      await press('toggle')
      await el('#m-time').evaluate((s) => {
        s.value = 86
        s.dispatchEvent(new Event('input', { bubbles: true }))
      })
      await press('toggle')
      await p.waitForFunction(
        () => +document.querySelector('#m-time').value === 87,
      )
      await press('module:scoop')
      await frame(36)
      await press('frame:66')
      await press('module:flat')
      await frame(30)
      await act('page:lab')
      await el('[data-page=lab] #travel').waitFor()
      await p.goBack()
      await el('[data-page=modular] #m-time').waitFor()
      await act('page:home')
      await el('[data-page=home] #travel').waitFor()
      await act('page:modular')
      await el('[data-page=modular] #m-time').waitFor()
      assert.deepEqual(errors, [])
      console.log(
        'PASS',
        plan ? '2D plan' : 'WebGL',
        '· all 162 cases, fit, log, same-frame swap, close-up, static estimate, downloads, 16 layouts, replay, deep links, V1 navigation',
      )
    }
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
