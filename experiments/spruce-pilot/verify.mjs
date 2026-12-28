import { chromium } from 'playwright'
import { preview } from 'vite'
import { mkdir, readdir, stat, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { extname } from 'node:path'
import assert from 'node:assert/strict'

const directory = new URL('./verification/', import.meta.url)
await mkdir(directory, { recursive: true })
const browser = await chromium.launch({ args: ['--enable-precise-memory-info'] })
const server = await preview({ preview: { host: '127.0.0.1', port: 4173 } })
const url = server.resolvedUrls.local[0]
const report = { chromium: browser.version(), errors: [], external: [], layouts: {}, bytes: {} }
for (const name of await readdir('dist/assets')) {
  const type = extname(name)
  report.bytes[type] = (report.bytes[type] ?? 0) + (await stat('dist/assets/' + name)).size
}
report.bytes.licenses = 0
for (const name of await readdir('dist/licenses')) report.bytes.licenses += (await stat('dist/licenses/' + name)).size
report.bytes.html = (await stat('dist/index.html')).size
report.totalBytes = Object.values(report.bytes).reduce((a,b) => a+b, 0)

async function run(width, height, reduce = false, deviceScaleFactor = 1) {
  const page = await browser.newPage({ viewport: {width, height}, reducedMotion: reduce ? 'reduce' : 'no-preference', deviceScaleFactor, hasTouch: width < 1000 })
  page.setDefaultTimeout(5000)
  page.on('pageerror', e => report.errors.push(String(e)))
  page.on('console', m => { if (m.type() === 'error') report.errors.push(m.text()) })
  await page.route('**/*', route => {
    if (route.request().url().startsWith(url)) return route.continue()
    report.external.push(route.request().url())
    return route.abort()
  })
  const click = name => page.getByRole('button', { name, exact: true }).click()
  async function check(name, capture = true) {
    await page.evaluate(async () => {
      await document.fonts.ready
      await document.querySelector('.crown').decode()
      window.scrollTo(0,0)
    })
    const bounds = await page.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
      overflow: [...document.querySelectorAll('button:not(nav button), nav small, label, .caption, h1, h2, .alert')].filter(e => e.scrollWidth > e.clientWidth+1).map(e => e.textContent)
    }))
    report.layouts[name] = bounds
    assert.equal(bounds.width, bounds.client)
    assert.deepEqual(bounds.overflow, [])
    if (capture) await page.screenshot({path: fileURLToPath(new URL(name + '.png', directory)), scale: 'css', fullPage: true})
  }
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window)
    window.requestedFrames = 0
    window.requestAnimationFrame = callback => {
      window.requestedFrames++
      return raf(callback)
    }
  })
  await page.goto(url)
  await page.locator('.scene').waitFor()
  if (!reduce) await check('pilot-' + width + ({1440:'-daylight',768:'-tablet',390:'-mobile'}[width] ?? '-day'), [1440,768,390].includes(width))
  await click('Режим жюри')
  await click('Вызвать град')
  await click('Режим жюри')
  await page.waitForFunction(() => document.querySelector('canvas')?.width > 300)
  await check(reduce ? 'pilot-reduced-motion-hail' : 'pilot-' + width + '-hail', width === 1440)
  if (width === 1440) {
    const metrics = await page.evaluate(async reduced => {
      const canvas = document.querySelector('canvas')
      const img = document.querySelector('.crown')
      const data = {
        devicePixelRatio, appliedDpr: canvas.width / canvas.clientWidth,
        canvas: [canvas.width,canvas.height], image: [img.naturalWidth,img.naturalHeight],
        rgbaBytes: img.naturalWidth * img.naturalHeight * 4
      }
      const signature = () => canvas.toDataURL() + img.style.transform
      const before = signature()
      const startCount = window.requestedFrames
      let peakHeap = 0
      const deltas = []
      let last
      for (let i=0; i<(reduced ? 12 : 181); i++) {
        const timestamp = await new Promise(requestAnimationFrame)
        peakHeap = Math.max(peakHeap, performance.memory.usedJSHeapSize)
        if (last) deltas.push(timestamp-last)
        last = timestamp
      }
      data.static = before === signature()
      data.peakSampledJSHeap = peakHeap
      data.appFrames = window.requestedFrames - startCount - deltas.length - 1
      if (!reduced) {
        deltas.sort((a,b) => a-b)
        data.frames = deltas.length
        data.p50 = +deltas[89].toFixed(2)
        data.p95 = +deltas[170].toFixed(2)
      }
      return data
    }, reduce)
    assert.equal(metrics.static, reduce)
    assert.equal(metrics.appFrames === 0, reduce)
    assert.equal(metrics.appliedDpr, Math.min(2, deviceScaleFactor))
    report[reduce ? 'reduced' : 'hail'] = metrics
  }
  const radio = page.getByRole('radio').nth(1)
  if (width < 1000) await radio.tap()
  else { await radio.focus(); await page.keyboard.press('Space') }
  await page.reload()
  assert(await radio.isChecked())
  await click('Проверить ответ')
  await page.getByText('Верно!', { exact:false }).waitFor()
  for (const n of [5,6,4]) {
    await page.locator('nav button').nth(n-1).click()
    await page.locator('nav [aria-current]').getByText('0' + n).waitFor()
    await check(width + '-stage-' + n, false)
  }
  await click('Режим жюри')
  await click('Сбросить')
  await page.locator('.jury[aria-expanded=false]').waitFor()
  if (reduce || width === 390) {
    await click('Материалы преподавателя')
    await page.getByText('Задание для наблюдения').waitFor()
    await click('Теория')
    await click('Режим жюри')
    await click('Вызвать град')
    await click('Режим жюри')
    await page.getByRole('radio').first().check()
    await click('Проверить ответ')
    await page.locator('.scene.damage').waitFor()
    assert.equal(await page.locator('progress').getAttribute('value'), '65')
    await click('Применить удобрение')
    await click('Применить удобрение')
    await page.locator('.scene:not(.damage)').waitFor()
    assert.equal(await page.locator('progress').getAttribute('value'), '95')
  }
  await page.close()
}

try {
  await run(1440,900,false,3)
  await run(768,1024)
  await run(390,844)
  await run(360,800)
  await run(430,900)
  await run(1440,900,true)
  assert.deepEqual(report.errors, [])
  assert.deepEqual(report.external, [])
  await writeFile(new URL('measurements.json',directory), JSON.stringify(report,null,2))
} finally {
  console.log({...report,layouts:Object.keys(report.layouts).length})
  await browser.close()
  server.httpServer.close()
}
