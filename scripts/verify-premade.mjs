// Run after building. Set BAOBAB_HOST, CAMOUFOX and CAMOUFOX_DRIVER as for verify-dropdowns.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { demoPreview as preview } from './demo-preview.mjs'

const host = process.env.BAOBAB_HOST ?? '127.0.0.1'
const origin = 'http://' + host + ':4194'
const dir = 'tmp/mobile-round3/'
await mkdir(dir, { recursive: true })
const report = { origin, errors: [], external: [], checks: [] }
const server = await preview({ preview: { host, port: 4194, strictPort: true } })

// Run in the document world even in browsers that isolate automation scripts.
function sampleOrbit() {
  const c = document.querySelector('.pollen')
  const ctx = c.getContext('2d')
  const draw = ctx.drawImage,
    clear = ctx.clearRect,
    arc = ctx.arc
  const times = []
  let smallest = Infinity,
    arcs = 0,
    stamps = 0,
    subpixel = 0,
    tile
  ctx.clearRect = function (...args) {
    times.push(performance.now())
    return clear.apply(this, args)
  }
  ctx.drawImage = function (image, x, y, w, h) {
    stamps++
    tile = image.width
    if (x % 1 && y % 1) subpixel++
    smallest = Math.min(smallest, w, h)
    return draw.call(this, image, x, y, w, h)
  }
  ctx.arc = function (...args) {
    arcs++
    return arc.apply(this, args)
  }
  setTimeout(() => {
    ctx.drawImage = draw
    ctx.clearRect = clear
    ctx.arc = arc
    const ms = times
      .slice(1)
      .map((t, i) => t - times[i])
      .sort((a, b) => a - b)
    c.dataset.sample = JSON.stringify({
      frames: times.length,
      p50: ms[Math.floor(ms.length * 0.5)],
      p95: ms[Math.floor(ms.length * 0.95)],
      dpr: c.width / c.clientWidth,
      arcs,
      stamps,
      subpixel,
      smallest,
      tile,
    })
  }, 1800)
}

async function check(browser, width, theme) {
  const mobile = width === 390
  const page = await browser.newPage({
    viewport: { width, height: mobile ? 844 : 900 },
    hasTouch: mobile,
    deviceScaleFactor: mobile ? 3 : 1,
    reducedMotion: 'no-preference',
  })
  page.setDefaultTimeout(9000)
  const result = { engine: browser.version(), width, theme, stages: [], substrates: [] }
  report.checks.push(result)
  page.on('pageerror', (e) => report.errors.push(String(e)))
  page.on('console', (m) => {
    if (m.type() === 'error') report.errors.push(m.text())
  })
  page.on('response', (r) => {
    if (r.status() >= 400) report.errors.push(r.url())
  })
  page.on('request', (r) => {
    if (new URL(r.url()).origin !== origin) report.external.push(r.url())
  })
  const press = (el) => (mobile ? el.tap() : el.click())
  const button = (name) => page.getByRole('button', { name, exact: true })
  const l = (s) => page.locator(s)
  const book = () =>
    page.evaluate(() =>
      JSON.parse(localStorage['baobab:platform:v1']).books.find(
        (b) => b.id === location.pathname.split('/').pop(),
      ),
    )
  const capture = async (name) => {
    await page.evaluate(async () => {
      await document.fonts.ready
      await Promise.all([...document.images].map((img) => img.decode()))
    })
    await page.screenshot({ path: dir + name + '.png', scale: 'css' })
  }
  await page.goto(origin)
  result.secure = await page.evaluate(() => isSecureContext)
  if (host !== '127.0.0.1') assert.equal(result.secure, false)
  if (theme === 'light') await press(l('header [aria-label="Светлая"]'))
  await l('.pollen[data-particles="3800"]').waitFor()
  await page.waitForTimeout(1000)
  assert.equal(await l('html').getAttribute('data-theme'), theme)
  await page.addScriptTag({ content: '(' + sampleOrbit.toString() + ')()' })
  await l('.pollen[data-sample]').waitFor()
  result.orbit = JSON.parse(await l('.pollen').getAttribute('data-sample'))
  const o = result.orbit
  console.log(result.engine, width, theme, o)
  assert(o.frames > 20 && o.arcs === 0 && o.stamps === 3800 * o.frames && o.tile === 24)
  assert(o.subpixel > o.stamps * 0.95 && o.smallest >= 4.8 && o.dpr <= 2)
  assert.equal(await l('.stage-rail button').count(), 6)
  if (mobile) {
    const tilt = button('Наклон модели')
    assert.equal(await tilt.isVisible(), true)
    assert.equal(await l('.gesture').isVisible(), true)
    assert.equal(await tilt.getAttribute('aria-expanded'), 'false')
    if (browser.browserType().name() === 'chromium')
      await capture(theme === 'dark' ? 'orbit-soft-390' : 'orbit-soft-light-390')
    await press(tilt)
    if (theme === 'dark' && browser.browserType().name() === 'firefox') {
      await page.waitForTimeout(300)
      await capture('gecko-tilt-390')
    }
    await press(button('Наклонить вверх'))
    await press(tilt)
    assert.equal(await tilt.getAttribute('aria-expanded'), 'false')
    await press(tilt)
    await press(button('Сбросить наклон'))
    await press(l('.stage-rail button').first())
    assert.equal(await tilt.getAttribute('aria-expanded'), 'false')
    const orbit = l('.orbit')
    assert.match(await orbit.evaluate((e) => getComputedStyle(e).touchAction), /pan-y/)
    await orbit.evaluate((el) => el.scrollIntoView({ block: 'center' }))
    const y = await page.evaluate(() => scrollY)
    await orbit.hover()
    await page.mouse.wheel(0, 160)
    await page.waitForFunction((y) => scrollY > y + 40, y)
    result.scroll = (await page.evaluate(() => scrollY)) - y
  } else {
    assert.equal(await l('.tilt').isVisible(), false)
    assert.equal(await l('.gesture').isVisible(), false)
    await press(l('.stage-rail button').first())
    assert.equal(await l('.orbit').getAttribute('data-stage'), '1')
  }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.waitForTimeout(300)
  await l('.pollen').evaluate((c) => c.removeAttribute('data-sample'))
  await page.addScriptTag({ content: '(' + sampleOrbit.toString() + ')()' })
  await l('.pollen[data-sample]').waitFor()
  result.reduced = JSON.parse(await l('.pollen').getAttribute('data-sample')).frames
  assert.equal(result.reduced, 0)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto(origin + '/auth')
  await press(l('.auth .between').filter({ hasText: 'Анна Иванова' }))
  await press(button('Мои растения'))
  await press(button('Продолжить наблюдение'))
  await l('.game .alert time').waitFor()
  const initial = await book()
  assert.equal(initial.id, 'anna-spruce')
  assert.equal(initial.event.kind, 'hail')
  await press(l('.game fieldset > label').first())
  for (let n = 1; n <= 4; n++) {
    await press(l('nav [data-index="' + n + '"]'))
    await l('nav [aria-current=step][data-index="' + n + '"]').waitFor()
    const plate = l('.scene .roots')
    assert.match(await plate.getAttribute('src'), new RegExp('spruce-stage' + n))
    assert((await l('.organ').count()) >= 2)
    if (n < 4) {
      await l('.completed strong').waitFor()
      assert.equal(await l('.completed strong').innerText(), 'Этап пройден · награда уже получена')
      assert.equal(await l('.scene.storm').count(), 0)
      if (n === 2) {
        if (mobile && theme === 'dark' && browser.browserType().name() === 'chromium') {
          await page.waitForTimeout(500)
          await capture('premade-stage-switch-390')
          await l('.side .completed').scrollIntoViewIfNeeded()
          await capture('premade-banner-390')
        }
        await press(button('Увеличить иллюстрацию'))
        await l('.inspector[open] .organ-list').waitFor()
        assert.equal(await l('.organ-list h2').innerText(), initial.stages[n - 1].title)
        await press(button('Закрыть инспектор'))
        await press(button('Потренироваться без награды'))
        for (const [i, j] of [2, 0, 1].entries()) {
          await press(l('.pair [role=combobox]').nth(i))
          await press(l('[role=option][data-value="' + j + '"]'))
        }
        await press(button('Проверить ответ'))
        await page.reload()
        await l('.completed').waitFor()
      }
    } else {
      await l('.game .alert time').waitFor()
      assert(await l('.game input[type=radio]').first().isChecked())
    }
    const b = await book()
    assert.equal(b.stageId, initial.stageId)
    assert.deepEqual(b.event, initial.event)
    assert.equal(b.fertilizer, initial.fertilizer)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0)
    result.stages.push({
      n,
      view: b.viewedStageId ?? b.stageId,
      fertilizer: b.fertilizer,
      deadline: b.event.deadline,
    })
  }
  for (const [i, label] of [
    'Красно-охристая почва саванны',
    'Торфяная смесь',
    'Минерально-перлитный субстрат',
    'Гидропонный модуль',
    'Лесной суглинок',
    'Вулканический гумус',
  ].entries()) {
    await page.goto(origin + '/plant/baobab')
    await press(l('.setup [role=combobox]').last())
    await press(l('[role=option][data-value="' + i + '"]'))
    assert.equal(await l('.painting .cutaway').count(), Number(i > 0))
    const modifiers = await l('.conditions').innerText()
    await press(button('Начать наблюдение'))
    await l('.scene .roots').waitFor()
    assert.equal(await l('.conditions').innerText(), modifiers)
    assert.equal(await l('.plate .cutaway').count(), Number(i > 0))
    if (i === 3 && mobile && theme === 'light' && browser.browserType().name() === 'firefox') {
      await page.waitForTimeout(550)
      await capture('gecko-hydro-390')
    }
    assert.equal(await l('.leader > span').nth(1).textContent(), label)
    assert.equal(await l('.pin').nth(1).getAttribute('aria-label'), label)
    await press(button('Увеличить иллюстрацию'))
    await l('.inspector[open] .organ-list').waitFor()
    assert.equal(await l('.subject .cutaway').count(), Number(i > 0))
    assert((await l('.organ-list button').nth(1).textContent()).includes(label))
    assert((await l('.organ-list p').nth(1).textContent()).length > 20)
    await press(button('Закрыть инспектор'))
    result.substrates.push(label)
  }
  await page.close()
}
try {
  const engines = [chromium]
  if (process.env.CAMOUFOX) engines.push((await import(process.env.CAMOUFOX_DRIVER ?? 'playwright')).firefox)
  for (const engine of engines) {
    const browser = await engine.launch(engine === chromium ? {} : { executablePath: process.env.CAMOUFOX })
    try {
      for (const width of [390, 1440])
        for (const theme of ['dark', 'light']) await check(browser, width, theme)
    } finally {
      await browser.close()
    }
  }
  assert.deepEqual(report.errors, [])
  assert.deepEqual(report.external, [])
} finally {
  await server.close()
  await writeFile(dir + 'premade.json', JSON.stringify(report, null, 2))
}
