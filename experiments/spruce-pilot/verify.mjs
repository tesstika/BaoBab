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
  const requestedStages = new Set()
  page.on('request', request => {
    const match = request.url().match(/spruce-stage(\d)/)
    if (match) requestedStages.add(Number(match[1]))
  })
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
      overflow: [...document.querySelectorAll('button:not(nav button,.pin), nav small, label, .caption, h1, h2, .alert')].filter(e => e.scrollWidth > e.clientWidth+1).map(e => e.textContent)
    }))
    await page.evaluate(() => {
      const area = document.querySelector('.scene').getBoundingClientRect()
      const zoom = document.querySelector('.zoom').getBoundingClientRect()
      for (const element of document.querySelectorAll('.leader,.pin,.warning,.caption,.organ-name')) {
        const r = element.getBoundingClientRect()
        if (!r.width) continue
        if (r.x < area.x || r.right > area.right || r.y < area.y || r.bottom > area.bottom
          || (r.right > zoom.x && r.y < zoom.bottom)) throw Error('Callout collision: ' + element.textContent)
      }
    })
    report.layouts[name] = bounds
    assert.equal(bounds.width, bounds.client)
    assert.deepEqual(bounds.overflow, [])
    if (capture) {
      await page.mouse.move(0,0)
      await page.waitForTimeout(120)
    }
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
  if (width < 640) {
    await page.getByText('Этап 04 · Саженец').waitFor()
    await page.locator('.pin').nth(1).tap()
    assert.equal(await page.locator('.legend button').nth(1).getAttribute('aria-pressed'), 'true')
    assert.equal(await page.locator('.organ-name').textContent(), 'Боковой побег')
    await page.locator('.legend button').first().tap()
    assert.equal(await page.locator('.organ-name').textContent(), 'Верхушечная почка')
    assert.equal(await page.locator('.pin').first().getAttribute('aria-pressed'), 'true')
  }
  if (!reduce) await check('pilot-' + width + ({1440:'-daylight',768:'-tablet',390:'-mobile'}[width] ?? '-day'), [1440,768,390].includes(width))
  assert.deepEqual([...requestedStages], [4])
  if (width === 1440 && !reduce) report.transitions = []
  async function stageMetrics(number) {
    const metrics = await page.evaluate(async () => {
      const root = document.querySelector('.roots')
      const img = document.querySelector('.crown')
      await Promise.all([root.decode(), img.decode()])
      const rect = root.getBoundingClientRect()
      const origin = getComputedStyle(root).transformOrigin.split(' ').map(parseFloat)
      const scene = document.querySelector('.scene').getBoundingClientRect()
      const retired = window.previousCrown
      const previousStyle = retired?.style.transform
      window.previousCrown = img
      const before = img.style.transform
      for (let i=0; i<5; i++) await new Promise(requestAnimationFrame)
      return {
        source: root.currentSrc.split('/').pop(),
        dimensions: [root.naturalWidth, root.naturalHeight],
        rgbaBytes: root.naturalWidth * root.naturalHeight * 4,
        collar: [rect.left + origin[0] - scene.left, rect.top + origin[1] - scene.top].map(v=>+v.toFixed(2)),
        uniqueImageSources: new Set([...document.images].map(im=>im.src)).size,
        plates: document.querySelectorAll('.plate').length,
        crowns: document.querySelectorAll('.crown').length,
        moving: img.style.transform !== before,
        retiredCrownStopped: retired ? !retired.isConnected && retired.style.transform === previousStyle : null,
        canvases: document.querySelectorAll('canvas').length
      }
    })
    assert(metrics.source.startsWith('spruce-stage'+number))
    assert.notEqual(metrics.retiredCrownStopped, false)
    assert.equal(metrics.plates, 1)
    assert.equal(metrics.crowns, 1)
    assert.equal(metrics.uniqueImageSources, 1)
    assert.equal(metrics.canvases, 0)
    assert.equal(metrics.moving, !reduce)
    if (!reduce && width === 1440 && report.transitions.length < 4) report.transitions.push({...metrics,requestedStages:[...requestedStages]})
    return metrics
  }
  const first = await stageMetrics(4)
  if (width === 1440 && !reduce) {
    for (const n of [5,6,4]) {
      await page.locator('nav button').nth(n-1).click()
      await stageMetrics(n)
      if (n !== 4) await check('pilot-1440-stage' + n)
    }
  }
  await click('Режим жюри')
  await click('Вызвать град')
  await click('Режим жюри')
  await page.waitForFunction(() => document.querySelector('canvas')?.width > 300)
  await check(reduce ? 'pilot-reduced-motion-hail' : 'pilot-' + width + '-hail', width === 1440)
  assert.equal(await page.locator('.alert a').isVisible(), width < 1024)
  if (width >= 1024) {
    const top = await page.evaluate(async () => {
      window.scrollTo(0, 320)
      await new Promise(requestAnimationFrame)
      return document.querySelector('.specimen').getBoundingClientRect().top
    })
    assert.equal(top, 24)
    await page.evaluate(() => window.scrollTo(0,0))
  }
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
    const current = await stageMetrics(n)
    assert(current.collar.every((v,i) => Math.abs(v-first.collar[i]) < .1))
    await check('pilot-' + width + '-after-quiz-stage' + n, false)
    if (n !== 4 && !reduce) {
      await click('Режим жюри')
      await click('Вызвать град')
      await click('Режим жюри')
      await page.waitForFunction(() => document.querySelector('canvas')?.width > 300)
      await check('pilot-' + width + '-storm' + n, width === 1440 || width === 390)
      await click('Режим жюри')
      await click('Остановить град')
      await click('Режим жюри')
    }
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
  await run(1024,900)
  await run(768,1024)
  await run(390,844)
  await run(360,800)
  await run(430,900)
  await run(1440,900,true)
  assert.deepEqual(report.errors, [])
  assert.deepEqual(report.external, [])
  await writeFile(new URL('measurements.json',directory), JSON.stringify(report,null,2))
} finally {
  console.log({...report,transitions: report.transitions?.map(m => [m.source,m.collar,m.retiredCrownStopped]),layouts:Object.keys(report.layouts).length})
  await browser.close()
  server.httpServer.close()
}
