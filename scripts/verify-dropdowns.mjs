// Run against dist. Set BAOBAB_HOST to a local LAN address and CAMOUFOX to the Gecko binary.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { preview } from 'vite'

const host = process.env.BAOBAB_HOST ?? '127.0.0.1'
const server = await preview({ preview: { host, port: 4195, strictPort: true } })
const origin = 'http://' + host + ':4195'
const dir = 'tmp/mobile-round2/'
await mkdir(dir, { recursive: true })
const report = { origin, errors: [], external: [], checks: [] }
async function run(browser, width) {
  const mobile = width === 390
  const page = await browser.newPage({ viewport: { width, height: mobile ? 844 : 900 }, hasTouch: mobile })
  page.setDefaultTimeout(6000)
  page.on('pageerror', (err) => report.errors.push(String(err)))
  page.on('console', (m) => {
    if (m.type() === 'error') report.errors.push(m.text())
  })
  page.on('response', (r) => {
    if (r.status() >= 400) report.errors.push(r.url())
  })
  page.on('request', (r) => {
    if (new URL(r.url()).origin !== origin) report.external.push(r.url())
  })
  await page.goto(origin)
  await page.locator('.landing h1').waitFor()
  const secure = await page.evaluate(() => window.isSecureContext)
  if (host !== '127.0.0.1') assert.equal(secure, false)
  await page.evaluate(() => {
    const db = JSON.parse(localStorage['baobab:platform:v1'])
    db.session = 'teacher'
    const b = db.books[0]
    b.stageId = b.stages[1].stageId
    b.done = [b.stages[0].stageId]
    b.event = { stageId: b.stageId, id: 'fixture', kind: 'overwatering', deadline: Date.now() + 240000 }
    localStorage['baobab:platform:v1'] = JSON.stringify(db)
  })
  const press = (el) => (mobile ? el.tap() : el.click())
  for (const [path, selector] of [
    ['/plant/picea-abies', '.setup'],
    ['/teacher', '.materials-grid'],
    ['/watch/anna-spruce', '.game'],
  ]) {
    if (path.startsWith('/watch'))
      await page.evaluate(() => {
        const db = JSON.parse(localStorage['baobab:platform:v1'])
        db.session = 'anna'
        localStorage['baobab:platform:v1'] = JSON.stringify(db)
      })
    await page.goto(origin + path)
    if (path === '/teacher') {
      await press(page.getByRole('button', { name: 'Редактор списка растений' }))
      await press(page.getByRole('button', { name: 'Учебные материалы', exact: true }))
    }
    const fields = page.locator(selector).getByRole('combobox')
    await fields.first().waitFor()
    const n = await fields.count()
    assert(n >= 2)
    if (selector === '.game') await press(page.getByRole('button', { name: 'Развернуть' }))
    await page.evaluate(() => {
      const stats = (window.stats = { opens: 0, clicks: 0, commits: 0, focus: 0, peak: 0, beats: 0 })
      setInterval(() => stats.beats++, 40)
      document.addEventListener(
        'focus',
        (e) => {
          if (e.target.matches('[role=combobox]')) stats.focus++
        },
        true,
      )
      document.addEventListener(
        'click',
        (e) => {
          if (e.target.closest('[role=combobox]')) stats.clicks++
          if (e.target.closest('[role=option]')) stats.commits++
        },
        true,
      )
      new MutationObserver((records) => {
        for (const m of records)
          for (const e of m.addedNodes) if (e.matches?.('[role=listbox]')) stats.opens++
        stats.peak = Math.max(stats.peak, document.querySelectorAll('[role=listbox]').length)
      }).observe(document.body, { childList: true })
    })
    const count = 18
    for (let i = 0; i < count; i++) {
      const field = fields.nth(i % n)
      const before = await field.getAttribute('value')
      await press(field)
      const list = page.getByRole('listbox')
      await list.waitFor()
      assert.equal(await list.count(), 1)
      if (!i && selector === '.game') {
        const t = await page.locator('time').innerText()
        await page.waitForTimeout(1250)
        assert.notEqual(await page.locator('time').innerText(), t)
        assert.equal(await list.count(), 1)
      }
      const options = list.locator('[role=option][aria-selected=false]')
      const option = options.nth(Math.floor(i / n) % (await options.count()))
      const value = await option.getAttribute('data-value')
      assert.notEqual(before, value)
      await press(option)
      await list.waitFor({ state: 'detached' })
      assert.equal(await field.getAttribute('value'), value)
    }
    const stats = await page.evaluate(() => window.stats)
    console.log(browser.version(), width, path, stats)
    report.checks.push({ engine: browser.version(), width, secure, path, ...stats })
    assert.equal(stats.opens, count)
    assert.equal(stats.clicks, count)
    assert.equal(stats.commits, count)
    assert.equal(stats.peak, 1)
    assert(stats.focus <= count && stats.beats > 0)
    const field = fields.first()
    await field.press('Enter')
    await field.press('ArrowDown')
    await field.press('Escape')
    assert.equal(await page.getByRole('listbox').count(), 0)
    if (selector === '.game') await press(page.getByRole('button', { name: 'Свернуть' }))
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0)
  }
  await page.close()
}
try {
  const engines = [chromium]
  if (process.env.CAMOUFOX) engines.push((await import(process.env.CAMOUFOX_DRIVER ?? 'playwright')).firefox)
  for (const engine of engines) {
    const browser = await engine.launch(engine === chromium ? {} : { executablePath: process.env.CAMOUFOX })
    try {
      for (const width of [1440, 390]) await run(browser, width)
    } finally {
      await browser.close()
    }
  }
  assert.deepEqual(report.errors, [])
  assert.deepEqual(report.external, [])
} finally {
  await server.close()
  await writeFile(dir + 'dropdowns.json', JSON.stringify(report, null, 2))
}
