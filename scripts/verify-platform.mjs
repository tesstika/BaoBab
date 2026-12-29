import { chromium } from 'playwright'
import { demoPreview as preview } from './demo-preview.mjs'
import { readFile, mkdir, readdir, stat, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
const dir = 'verification/m7/'
await mkdir(dir, { recursive: true })
execFileSync(process.execPath, [
  'node_modules/vitest/vitest.mjs',
  'run',
  '--reporter=json',
  '--outputFile=.vitest/tests.json',
])
const tests = JSON.parse(await readFile('.vitest/tests.json', 'utf8'))
assert.equal(tests.numPassedTests, tests.numTotalTests)
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()
const browser = await chromium.launch()
const server = await preview({ preview: { host: '127.0.0.1', port: 4175 } })
const url = server.resolvedUrls.local[0]
const report = {
  branch: git('branch', '--show-current'),
  commit: git('rev-parse', 'HEAD'),
  tests: tests.numPassedTests,
  chromium: browser.version(),
  errors: [],
  httpErrors: [],
  visibleNativeRadios: 0,
  faviconStatus: {},
  particles: {},
  external: [],
  overflow: [],
  trunkMethod:
    'Stage 4 at neutral wind with motes and precipitation hidden. Compare mean RGB of adjacent 10x3 bark strips to the matching uncut painting. Delta subtracts natural bark variation. Motion frames are captured separately.',
  screens: {},
  trunk: {},
  map: {},
  tilt: {},
  inspector: {},
  persisted: {},
  dragRadians: {},
  stages: {},
  scroll: {},
  maxButtonRadiusPx: 0,
  pillButtons: 0,
  collars: {},
  motion: {},
  frames: [],
  timelineContrast: {},
  bytes: { js: 0, css: 0, fonts: 0, images: 0, svg: 0, licenses: 0, html: 0 },
  topoJSONSourceBytesIncludedInJS: (await stat('node_modules/world-atlas/countries-110m.json')).size,
}
for (const f of await readdir('dist', { recursive: true })) {
  const s = await stat('dist/' + f)
  if (!s.isFile() || f === 'tests.json') continue
  const kind = f.endsWith('.woff2')
    ? 'fonts'
    : /\.(webp|jpg)$/.test(f)
      ? 'images'
      : f.endsWith('.txt')
        ? 'licenses'
        : f.split('.').pop()
  report.bytes[kind] += s.size
}
report.totalBytes = Object.values(report.bytes).reduce((a, b) => a + b)
async function run(width, theme) {
  const dark = theme === 'dark',
    key = theme + '-' + width
  const page = await browser.newPage({
    viewport: { width, height: width === 390 ? 844 : 960 },
    hasTouch: width < 1000,
    reducedMotion: width === 768 ? 'reduce' : 'no-preference',
    deviceScaleFactor: width === 768 ? 3 : 1,
  })
  page.setDefaultTimeout(6500)
  await page.addInitScript(() => {
    const request = window.requestAnimationFrame.bind(window)
    window.appFrames = 0
    window.requestAnimationFrame = (callback) =>
      request((time) => {
        window.appFrames++
        callback(time)
      })
    const clear = CanvasRenderingContext2D.prototype.clearRect
    window.paints = []
    CanvasRenderingContext2D.prototype.clearRect = function (...args) {
      if (this.canvas.matches('.pollen,.scene canvas')) window.paints.push(performance.now())
      return clear.apply(this, args)
    }
  })
  async function measure(name, selector) {
    if (mobile) return
    const base = await page.evaluate(() => {
      window.paints = []
      return window.appFrames
    })
    await page.waitForTimeout(desktop ? 1800 : 550)
    const result = await page.locator(selector).evaluate((c, base) => {
      const times = window.paints
        .slice(1)
        .map((t, i) => t - window.paints[i])
        .sort((a, b) => a - b)
      return {
        dpr: c.width / c.clientWidth,
        appFrames: window.appFrames - base,
        samples: times.length,
        p50Ms: times[Math.floor(times.length * 0.5)] ?? null,
        p95Ms: times[Math.floor(times.length * 0.95)] ?? null,
      }
    }, base)
    report.motion[theme + '-' + name + (desktop ? '' : 'Reduced')] = result
    console.log(name, result)
    assert(result.dpr <= 2 && result.dpr > 0)
    if (desktop) assert(result.samples >= 10)
    else assert.equal(result.appFrames, 0)
  }
  page.on('response', (r) => {
    if (r.status() >= 400) report.httpErrors.push({ url: r.url(), status: r.status() })
  })
  page.on('pageerror', (e) => {
    console.log(String(e))
    report.errors.push(String(e))
  })
  page.on('console', (m) => {
    if (m.type() === 'error') report.errors.push(m.text())
  })
  await page.route('**/*', (r) => {
    if (r.request().url().startsWith(url)) return r.continue()
    report.external.push(r.request().url())
    return r.abort()
  })
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  const label = (name) => page.getByLabel(name)
  async function choose(field, value) {
    await field.click()
    await page.locator('[role="option"][data-value="' + value + '"]').click()
  }
  const jury = async (name) => {
    await page.locator('header .jury').click()
    await click(name)
  }
  const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('baobab:platform:v1')))
  const check = async (name, shot) => {
    console.log(key, name)
    await page.mouse.move(0, 0)
    await page.evaluate(async () => {
      window.scrollTo(0, 0)
      await document.fonts.ready
      await Promise.all([...document.images].filter((i) => i.loading !== 'lazy').map((i) => i.decode()))
    })
    await page.waitForTimeout(shot ? 1400 : 350)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    if (overflow > 0) report.overflow.push({ width, theme, name, overflow })
    assert.equal(await themeName(), theme)
    const other = dark ? 'Светлая' : 'Тёмная',
      original = dark ? 'Тёмная' : 'Светлая'
    const toggle = async (name) =>
      page
        .locator('header .theme')
        .getByRole('button', { name })
        .evaluate((el) => el.click())
    const background = () => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)
    const before = await background()
    await toggle(other)
    assert.notEqual(await background(), before)
    await toggle(original)
    assert.equal(await background(), before)
    if (shot) await page.waitForTimeout(340)
    const radii = await page.locator('button').evaluateAll((nodes) =>
      nodes.flatMap((el) => {
        const s = getComputedStyle(el)
        return [
          s.borderTopLeftRadius,
          s.borderTopRightRadius,
          s.borderBottomLeftRadius,
          s.borderBottomRightRadius,
        ].map(parseFloat)
      }),
    )
    report.maxButtonRadiusPx = Math.max(report.maxButtonRadiusPx, ...radii)
    report.pillButtons += radii.filter((r) => r >= 90).length
    assert(report.maxButtonRadiusPx <= 2)
    report.screens[key].push(name)
    if (shot)
      await page.screenshot({
        path: dir + 'm7-' + shot + '-' + width + '.png',
        fullPage: ['teacher', 'stages', 'attachments'].includes(name),
      })
  }
  report.screens[key] = []
  report.collars[key] = []
  const desktop = width === 1440,
    mobile = width === 390
  await page.goto(url)
  const themeName = () => page.evaluate(() => document.documentElement.dataset.theme)
  assert.equal(await themeName(), 'dark')
  assert.equal(await page.title(), 'BaoBab — Вырасти растение')
  report.faviconStatus[key] = await page.evaluate(async () => {
    const icon = document.querySelector('link[rel=icon][type="image/svg+xml"]')
    const response = await fetch(icon.href)
    if (!response.headers.get('content-type').includes('image/svg+xml'))
      throw new Error('Invalid favicon type')
    return response.status
  })
  assert.equal(report.faviconStatus[key], 200)
  const themeChanges = []
  for (const next of dark ? ['light', 'dark'] : ['light', 'dark', 'light']) {
    await page
      .locator('header .theme')
      .getByRole('button', { name: next === 'dark' ? 'Тёмная' : 'Светлая' })
      .click()
    assert.equal(await themeName(), next)
    await page.reload()
    themeChanges.push(await themeName())
    assert.equal(themeChanges.at(-1), next)
  }
  report.persisted[key] = themeChanges
  await check('landing', desktop && (dark ? '02-hero-dark' : '01-hero-light'))
  report.particles[key] = await page.locator('.pollen').evaluate((c) => +c.dataset.particles)
  assert.equal(report.particles[key], 3800)
  if (!dark)
    assert.equal(
      await page.locator('.orbit').evaluate((el) => getComputedStyle(el).backgroundColor),
      'rgb(20, 22, 19)',
    )
  await measure('hero', '.pollen')
  const orbit = page.locator('.orbit')
  const sources = []
  for (let n = 1; n <= 6; n++) {
    if (n === 1) {
      if (mobile) await orbit.tap()
      else await orbit.click()
    } else
      await page
        .locator('.stage-rail button')
        .nth(n - 1)
        .click()
    if (desktop || width === 768) {
      if (desktop && n === 2) {
        await page.waitForTimeout(330)
        const partial = await page.locator('.pollen').evaluate((c) => +c.dataset.progress)
        assert(partial > 0 && partial < 1)
      }
      await page.locator('.pollen[data-progress="1.0000"]').waitFor()
      sources.push(
        await page
          .locator('.pollen')
          .evaluate((c) => ({ height: +c.dataset.height, centroid: +c.dataset.centroid })),
      )
    } else sources.push(await orbit.getAttribute('data-stage'))
  }
  if (!mobile) assert(sources[5].height > sources[0].height + 40)
  report.stages[key] = sources
  if (desktop) {
    const box = await orbit.boundingBox()
    const angles = () => page.locator('.pollen').evaluate((el) => el.dataset.rotation.split(',').map(Number))
    const x = box.x + box.width * 0.36,
      y = box.y + box.height * 0.48
    await page.mouse.move(x, y)
    const before = await angles()
    await page.mouse.down()
    await page.mouse.move(x + 175, y + 103, { steps: 10 })
    await page.waitForTimeout(35)
    const during = await angles()
    await page.mouse.up()
    await page.waitForTimeout(220)
    const after = await angles()
    assert(during.every((n, i) => Math.abs(n - before[i]) > 0.45))
    assert(Math.abs(after[0] - during[0]) > 0.01)
    assert.equal(await orbit.getAttribute('data-stage'), '6')
    report.dragRadians[theme] = { before, during, after }
  }

  const samples = []
  const startFrames = await page.evaluate(() => window.appFrames)
  for (const fraction of [0.97, 0.86, 0.61, 0.86, 0.97]) {
    await page
      .locator('.section-title')
      .evaluate((el, n) => window.scrollBy(0, el.getBoundingClientRect().top - innerHeight * n), fraction)
    await page.waitForTimeout(105)
    samples.push(
      await page.locator('.section-title > div').evaluate((el) => {
        const s = getComputedStyle(el)
        return [Number(s.opacity), new DOMMatrix(s.transform === 'none' ? undefined : s.transform).m42]
      }),
    )
  }
  const topSamples = []
  for (const fraction of [0.35, 0.14, 0.03, 0.14, 0.35]) {
    topSamples.push(
      await page.locator('.section-title').evaluate(async (el, n) => {
        scrollBy(0, el.getBoundingClientRect().bottom - innerHeight * n)
        await new Promise((resolve) => setTimeout(resolve, 100))
        const style = getComputedStyle(el.firstElementChild)
        return [
          Number(style.opacity),
          new DOMMatrix(style.transform === 'none' ? undefined : style.transform).m42,
        ]
      }, fraction),
    )
  }
  const frames = (await page.evaluate(() => window.appFrames)) - startFrames
  report.scroll[key] = { samples, topSamples, frames }
  if (width === 768) {
    assert.equal(frames, 0)
    assert(topSamples.every(([opacity, y]) => opacity === 1 && y === 0))
    assert(samples.every(([opacity, y]) => opacity === 1 && y === 0))
  } else {
    for (const i of [0, 1, 3, 4]) {
      const j = i < 2 ? i + 1 : i - 1
      assert(
        topSamples[i][0] > topSamples[j][0] && topSamples[i][1] > topSamples[j][1],
        JSON.stringify(topSamples),
      )
      assert(samples[i][0] < samples[j][0] && samples[i][1] > samples[j][1], JSON.stringify(samples))
    }
    assert(Math.abs(samples[0][0] - samples[4][0]) < 0.02)
  }
  if (desktop && dark) {
    await page.locator('.cycle').evaluate((el) => el.scrollIntoView())
    await page.waitForTimeout(600)

    await page.locator('.chapter-index button').nth(2).click()
    await page.locator('.chapter-index button[aria-current]').filter({ hasText: 'Рост' }).waitFor()
    await page.waitForTimeout(600)
    await page.locator('.trial button').nth(1).click()
    await page.getByText('Верно. Сетка смягчит удар градин.').waitFor()
  }
  await page.evaluate(() => window.scrollTo(0, 0))

  await click('Начать работу')
  await check('auth')
  await page.getByRole('button', { name: /Анна Иванова/ }).click()
  if (desktop) await page.locator('.entry').last().focus()
  await check('catalog')
  const numbers = ['01', '02', '03', '04']
  for (const selector of ['.entry b', '.places b']) {
    assert.deepEqual(await page.locator(selector).allTextContents(), numbers)
    assert(
      await page
        .locator(selector)
        .evaluateAll((els) =>
          els.every((el) => el.clientHeight <= parseFloat(getComputedStyle(el).fontSize) * 1.5),
        ),
    )
  }
  for (const [i, name] of ['spruce-stage6', 'baobab-plate', 'sequoia-stage4', 'coffee-plate'].entries()) {
    assert(
      await page
        .locator('.entry img')
        .nth(i)
        .evaluate(
          (img, key) => img.src.includes(key) && img.naturalWidth === 864 && img.naturalHeight === 1152,
          name,
        ),
    )
  }
  const camera = async (selector) =>
    page
      .locator(selector)
      .evaluate((el) => ({ scale: +el.dataset.scale, x: +el.dataset.x, y: +el.dataset.y }))
  const waitScale = async (selector, n) => page.locator(selector + '[data-scale="' + n + '"]').waitFor()
  await click('Вся карта')
  await waitScale('.map', 1)
  const initial = await camera('.map')
  await page
    .locator('.entry')
    .first()
    .evaluate((el) => el.focus({ preventScroll: true }))
  await click('Фокус на ареал')
  await waitScale('.map', 2.4)
  const focused = await camera('.map')
  assert(Math.abs(focused.y) > 0.1)
  report.map[key] = { initial, focused }
  if (desktop) {
    const map = await page.locator('.map').boundingBox()
    await page.mouse.move(map.x + map.width * 0.25, map.y + map.height * 0.48)
    await page.mouse.down()
    await page.mouse.move(map.x + map.width * 0.35, map.y + map.height * 0.4, { steps: 5 })
    await page.mouse.up()
    await page.waitForTimeout(540)
    const pan = await camera('.map')
    assert(pan.x > focused.x)
    report.map[key].pan = pan
    await page.keyboard.down('Control')
    await page.mouse.wheel(0, -300)
    await page.keyboard.up('Control')
    await waitScale('.map', 3.2)
    await click('Вся карта')
    await waitScale('.map', 1)
  }
  await click('Вся карта')
  await waitScale('.map', 1)
  await page.locator('.map button').first().click()
  await waitScale('.map', 2.4)
  assert.equal(await page.locator('.case>div').count(), 4)
  for (const n of [1, 2, 3, 4, 5, 6]) {
    await page
      .locator('.preview-tabs button')
      .nth(n - 1)
      .click()
    assert(
      (await page.locator('.painting img[aria-hidden=false]').getAttribute('src')).includes(
        'spruce-stage' + n,
      ),
    )
  }
  if (desktop) {
    const box = await page.locator('.vitrine').boundingBox()
    await page.mouse.move(box.x + box.width * 0.72, box.y + box.height * 0.61)
    await page.waitForTimeout(500)
    report.tilt[theme] = await page.locator('.case').evaluate((el) => getComputedStyle(el).transform)
    assert.notEqual(report.tilt[theme], 'none')
  }
  await page
    .locator('.preview-tabs button')
    .nth(dark ? 3 : 5)
    .click()

  await click('Реальное время')
  await click('Реалистичный')
  await choose(label('Место посадки и условия среды'), '1')
  await choose(label('Субстрат / корневая среда'), '2')
  if (desktop) await page.setViewportSize({ width, height: 1170 })
  await check('plant')
  if (desktop) await page.setViewportSize({ width, height: 960 })
  await click('Начать наблюдение')
  await check('seed', false)
  await collar(1)
  assert.equal(await page.locator('.crown').count(), 0)
  if (!mobile) {
    const contrast = await page.evaluate(() => {
      const rgb = (value) => value.match(/\d+/g).slice(0, 3).map(Number)
      const luminance = (color) =>
        color
          .map((v) => v / 255)
          .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
          .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0)
      const paper = rgb(getComputedStyle(document.documentElement).backgroundColor)
      return Math.min(
        ...[...document.querySelectorAll('nav button:not([aria-current]) small')].map((label) => {
          const opacity = Number(getComputedStyle(label.parentElement).opacity)
          const ink = rgb(getComputedStyle(label).color).map((v, i) => opacity * v + (1 - opacity) * paper[i])
          const ratio = (luminance(ink) + 0.05) / (luminance(paper) + 0.05)
          return Math.max(ratio, 1 / ratio)
        }),
      )
    })
    report.timelineContrast[key] = contrast
    assert(contrast >= 4.5)
  }
  const first = (await db()).books[0]
  assert.deepEqual(
    [first.timeMode, first.difficultyMode, first.habitat, first.soil],
    ['real', 'realistic', 1, 2],
  )
  await click('Мои растения')
  await check('my-plants')
  await page.getByRole('button', { name: 'Продолжить наблюдение' }).first().click()
  await jury('4')
  await check('daylight')
  const crops = []
  async function seam(state) {
    if (!desktop || !dark) return
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.waitForTimeout(900)
    // Isolate tint from changing hail occlusion and subpixel resampling at wind angles. Compare the rendered bark
    // to the same plate without a split to subtract natural watercolor texture.
    const geom = await page.locator('.plate').evaluate((el) => {
      const r = el.getBoundingClientRect()
      const layers = [...el.querySelectorAll('img')].map((img) => {
        const s = getComputedStyle(img)
        return [s.filter, s.opacity, s.mixBlendMode]
      })
      return {
        x: Math.round(r.left + r.width * 0.5),
        y: Math.round(r.top + (r.height * +el.dataset.joint) / 100),
        layers,
        filter: getComputedStyle(el).filter,
      }
    })
    assert.deepEqual(...geom.layers)
    const clip = { x: geom.x - 60, y: geom.y - 60, width: 120, height: 120 }
    const weather = await page.addStyleTag({
      content: '.scene canvas,.day-motes{visibility:hidden}.plate .crown{transform:none!important}',
    })
    const actual = (await page.screenshot({ clip })).toString('base64')
    const unsplit = await page.addStyleTag({
      content: '.plate .roots{clip-path:none!important}.plate .crown{visibility:hidden!important}',
    })
    const baseline = (await page.screenshot({ clip })).toString('base64')
    await unsplit.evaluate((el) => el.remove())
    await weather.evaluate((el) => el.remove())
    crops.push({ state, actual })
    const stats = await page.evaluate(
      async ({ actual, baseline }) => {
        async function sample(data) {
          const c = document.createElement('canvas'),
            ctx = c.getContext('2d')
          const image = new Image()
          image.src = 'data:image/png;base64,' + data
          await image.decode()
          ctx.drawImage(image, 0, 0)
          function band(y) {
            const pixels = ctx.getImageData(55, y, 10, 3).data
            return [0, 1, 2].map(
              (channel) =>
                Array.from(pixels)
                  .filter((_, i) => i % 4 === channel)
                  .reduce((a, b) => a + b) / 30,
            )
          }
          return [band(57), band(60)]
        }
        const [top, bottom] = await sample(actual),
          [refTop, refBottom] = await sample(baseline)
        const delta = top.map((v, i) => Math.abs(v - bottom[i] - (refTop[i] - refBottom[i])))
        return { top, bottom, refTop, refBottom, delta, max: Math.max(...delta) }
      },
      { actual, baseline },
    )
    console.log('trunk', state, stats.delta)
    report.trunk[state] = { ...stats, ...geom }
    assert.equal(stats.max, 0)
    if (crops.length === 3) {
      const png = await page.evaluate(async (crops) => {
        const c = document.createElement('canvas')
        c.width = 1440
        c.height = 550
        const ctx = c.getContext('2d')
        ctx.fillStyle = '#181815'
        ctx.fillRect(0, 0, c.width, c.height)
        ctx.font = '20px Golos Text'
        ctx.fillStyle = '#f2efe7'
        for (let i = 0; i < 3; i++) {
          const img = new Image()
          img.src = 'data:image/png;base64,' + crops[i].actual
          await img.decode()
          ctx.drawImage(img, 12 + i * 480, 70, 456, 456)
          ctx.fillText(['Дневной свет', 'Град', 'После повреждения'][i], 20 + i * 480, 44)
          ctx.fillRect(12 + i * 480, 297, 18, 2)
          ctx.fillRect(450 + i * 480, 297, 18, 2)
        }
        return c.toDataURL().split(',')[1]
      }, crops)
      await writeFile(dir + 'm7-trunk-seam-closeup.png', Buffer.from(png, 'base64'))
    }
  }
  await seam('daylight')
  await click('Увеличить иллюстрацию')
  await page.locator('.inspector').waitFor()
  await page.locator('.zoom-tools button').nth(3).click()
  await waitScale('.inspect-view', 4)
  await click('Сбросить')
  await waitScale('.inspect-view', 1)
  await page.locator('.organ-list button').nth(1).click()
  await waitScale('.inspect-view', 2.6)
  const organ = await camera('.inspect-view')
  assert(Math.abs(organ.x) > 0.15)
  report.inspector[key] = { organ }
  assert.equal(await page.locator('.inspector').evaluate((el) => el.scrollWidth - el.clientWidth), 0)
  await click('Оптическая лупа')
  const field = await page.locator('.inspect-view').boundingBox()
  await page.mouse.move(field.x + field.width * 0.65, field.y + field.height * 0.55)
  await page.locator('.loupe').waitFor()
  await page.waitForTimeout(330)
  await click('Оптическая лупа')
  if (desktop) {
    await page.mouse.move(field.x + field.width * 0.6, field.y + field.height * 0.5)
    await page.mouse.down()
    await page.mouse.move(field.x + field.width * 0.42, field.y + field.height * 0.5, { steps: 6 })
    await page.mouse.up()
    await page.waitForTimeout(530)
    const pan = await camera('.inspect-view')
    assert(pan.x < organ.x)
    report.inspector[key].pan = pan
    await page.mouse.wheel(0, -320)
    await waitScale('.inspect-view', 4)
  }
  await click('Закрыть инспектор')

  await jury('Град')
  await check('hail')
  await measure('hail', '.scene canvas')
  if (desktop && dark) {
    const rect = await page.locator('.scene').boundingBox()
    const start = Date.now()
    for (const [i, suffix] of ['a', 'b', 'c'].entries()) {
      await page.waitForTimeout(Math.max(0, start + i * 350 - Date.now()))
      const sample = await page.locator('.plate').evaluate((el) => {
        const crown = getComputedStyle(el.querySelector('.crown')),
          roots = getComputedStyle(el.querySelector('.roots'))
        return { crown: crown.transform, roots: roots.transform, mask: crown.clipPath }
      })
      report.frames.push({ ...sample, atMs: Date.now() - start })
      await page.screenshot({ path: dir + 'm7-hail-frame-' + suffix + '.png', clip: rect })
    }
    assert(report.frames.every((f) => f.roots === 'none' && f.mask.startsWith('polygon')))
    assert.equal(new Set(report.frames.map((f) => f.crown)).size, 3)
  }
  assert(await page.locator('canvas').evaluate((c) => c.width <= 2 * c.clientWidth))
  if (desktop) {
    await page.evaluate(() => window.scrollTo(0, 360))
    assert.equal(await page.locator('.specimen').evaluate((e) => e.getBoundingClientRect().top), 24)
    await page.evaluate(() => window.scrollTo(0, 0))
  }
  if (width === 768)
    assert.equal(await page.locator('.crown').evaluate((e) => getComputedStyle(e).transform), 'none')
  async function collar(stage) {
    const plate = page.locator('.plate .roots')
    assert(
      await plate.evaluate(
        (img, n) =>
          img.src.includes('spruce-stage' + n) && img.naturalWidth === 864 && img.naturalHeight === 1152,
        stage,
      ),
    )
    if (desktop)
      assert(
        await page.locator('.scene').evaluate((el) => {
          const ruler = el.querySelector('.ruler').getBoundingClientRect()
          return [...el.querySelectorAll('.leader')].every(
            (label) => label.getBoundingClientRect().left > ruler.right,
          )
        }),
      )
    const coords = await page.locator('.plate').evaluate((el) =>
      [el.querySelector('.roots')].map((img) => {
        // Ground registration uses the static collar. The bend pivot above it has its own origin.
        const [x, y] = getComputedStyle(img).transformOrigin.split(' ').map(parseFloat)
        const frame = el.getBoundingClientRect(),
          box = img.getBoundingClientRect()
        return [box.left + x - frame.left - frame.width * 0.5, box.top + y - frame.top - frame.height * 0.62]
      }),
    )
    report.collars[key][stage - 1] = coords
  }
  await collar(4)
  await seam('hail')
  assert.equal(await page.locator('.alert a').count(), 0)
  if (mobile) {
    await page.locator('.pin').first().click()
    assert.equal(await page.locator('.organ-name').textContent(), 'Угроза для почки')
    assert.match(await page.locator('.legend button').first().innerText(), /Угроза для почки/)
  }
  await page.getByText('Плотно обернуть ветви плёнкой').click()
  await click('Проверить ответ')
  assert.equal((await db()).books[0].health, 85)
  if (desktop) {
    await page.waitForTimeout(220)
    report.fade = await page
      .locator('.scene')
      .evaluate((el) => ['.sky', 'canvas'].map((s) => getComputedStyle(el.querySelector(s)).opacity))
    assert(report.fade.every((v) => Number(v) > 0 && Number(v) < 1))
    report.failure = await page.locator('.loss').evaluate((el) => getComputedStyle(el).backgroundColor)
    assert.equal(report.failure, 'rgb(255, 221, 190)')
    await page.waitForTimeout(600)
    assert.equal(await page.locator('.sky').evaluate((el) => getComputedStyle(el).opacity), '0')
    assert.equal(await page.locator('progress').count(), 0)
    report.gauge = await page.locator('.gauge i').evaluate((el) => getComputedStyle(el).backgroundColor)
    assert.equal(report.gauge, 'rgb(61, 153, 104)')
    await seam('damaged')
  }
  await jury('Град')
  await page.getByText('Натянуть сетку на опорах над кроной').click()
  await page.reload()
  assert(await page.locator('input[type=radio]').nth(1).isChecked())
  await click('Проверить ответ')
  await click('Применить удобрение')
  if (desktop) {
    await page.waitForTimeout(320)
    assert(
      await page
        .locator('.nutrients i')
        .evaluateAll((nodes) => nodes.some((n) => Number(getComputedStyle(n).opacity) > 0.1)),
    )
  }
  await page.reload()
  const recovered = (await db()).books[0]
  assert.equal(recovered.health, 100)
  assert.equal(recovered.fertilizer, 0)
  assert(recovered.done.includes('sapling'))
  await click('Следующий этап')
  await check('sequence')
  await collar(5)
  for (const i of [2, 3, 1, 0]) await page.locator('.step').nth(i).click()
  await click('Проверить ответ')
  await click('Следующий этап')
  await check('crossword')
  await collar(6)
  await click('Развернуть')
  for (const [i, t] of ['ель', 'венок', 'хвоя'].entries())
    await page.locator('.cross ~ .pair input').nth(i).fill(t)
  await click('Проверить ответ')
  await jury('3')
  await click('Потренироваться без награды')
  await check('grouping')
  await collar(3)
  for (const [i, j] of [0, 1, 0, 1].entries())
    await page.locator('.group').nth(i).getByRole('button').nth(j).click()
  await click('Проверить ответ')
  await jury('2')
  await click('Потренироваться без награды')
  await check('matching', false)
  await collar(2)
  await page.getByText('Здоровье уже 100%').waitFor()
  for (const [i, j] of [2, 0, 1].entries())
    await choose(page.locator('.pair [role=combobox]').nth(i), String(j))
  await click('Проверить ответ')
  assert.equal((await db()).books[0].done.length, 6)
  assert.equal((await db()).books[0].fertilizer, 2)
  await jury('Кабинет преподавателя')
  await click('БИО-102')
  assert.match(await page.locator('.roster').innerText(), /Мария Волкова/)
  await click('БИО-101')
  await page.locator('.roster button').nth(1).press('Enter')
  assert.equal(await label('Активное растение').getAttribute('value'), 'pavel-spruce')
  await page.locator('.roster button').first().click()
  const slider = page.getByRole('slider')
  await slider.press('Home')
  assert.equal(await label('Здоровье (0–100)').inputValue(), '0')
  await label('Здоровье (0–100)').fill('67')
  assert.equal(await slider.inputValue(), '67')
  assert.equal(await page.locator('.health b').textContent(), '67 / 100')
  await choose(label('Текущий этап'), 'sapling')
  await page.locator('.check input').nth(1).uncheck()
  await click('Сохранить изменения')
  assert(await page.locator('.check input').nth(3).isChecked())
  assert(await page.locator('.check input').nth(3).isDisabled())
  await page.getByText('Изменения сохранены').waitFor()
  await check(
    'teacher',
    desktop
      ? dark
        ? '04-teacher-student-dark'
        : '03-teacher-student-light'
      : mobile && !dark && '07-teacher-mobile',
  )
  if (desktop) {
    report.amber = await page.locator('.gauge i').evaluate((el) => getComputedStyle(el).backgroundColor)
    assert.equal(report.amber, 'rgb(217, 164, 65)')
    assert.equal(await page.locator('.health b').getAttribute('data-level'), 'amber')
  }
  await click('Редактор списка растений')
  await check('editor')
  await page.locator('.species-roster button').nth(1).click()
  assert.equal(await page.getByLabel('Название', { exact: true }).inputValue(), 'Баобаб')
  await page.locator('.species-roster button').first().click()
  await click('Этапы и задания')
  await page.locator('.stage-rail button').nth(3).click()
  const options = page.locator('.answer-edit button')
  assert.equal(await options.count(), 3)
  report.visibleNativeRadios += await page.locator('.editor input[type=radio]:visible').count()
  assert.equal(report.visibleNativeRadios, 0)
  assert.equal(await page.locator('.editor input[type=file]:visible').count(), 0)
  await options.first().click()
  assert.equal(await options.first().getAttribute('aria-pressed'), 'true')
  await click('Сохранить изменения')
  assert.deepEqual((await db()).plants[0].stages[3].game.answers, ['0'])
  await options.nth(1).click()
  await click('Сохранить изменения')
  assert.deepEqual((await db()).plants[0].stages[3].game.answers, ['1'])
  await check('stages', desktop && dark && '05-teacher-plant-stages-dark')
  if (desktop) {
    const chooser = page.waitForEvent('filechooser')
    await click('Загрузить изображение этапа')
    await (await chooser).setFiles('src/assets/spruce-stage6.webp')
    await page.getByText('spruce-stage6.webp').waitFor()
    assert.match(await page.locator('.stage-preview img').getAttribute('src'), /^data:image\/webp/)
    await click('Сохранить изменения')
    assert.equal((await db()).plants[0].stages[3].imageName, 'spruce-stage6.webp')
    await click('Вернуть исходное изображение')
    await page.getByText('Базовая пластина атласа').waitFor()
  }
  await click('Учебные материалы')
  await choose(label('Куда прикрепить'), 'sapling')
  await label('Заголовок материала').fill('Работа в питомнике')
  await label('Содержание или URL').fill('Измерьте длину побега.')
  await click('Добавить материал')
  await click('Сохранить изменения')
  assert.equal((await db()).plants[0].stages[3].image, undefined)
  await check('attachments', desktop && !dark && '06-teacher-materials-light')
  await jury('Студент: Анна Иванова')
  await page.getByRole('button', { name: 'Продолжить наблюдение' }).first().click()
  await click('Материалы преподавателя')
  await page.getByText('Измерьте длину побега.').waitFor()
  await page.getByText('67 / 100').waitFor()
  assert(await page.locator('nav button').nth(1).isDisabled())
  await check('material')
  await page.goto(url + 'teacher')
  await page.waitForURL(url + 'catalog')
  await jury('Сбросить демо-сценарий')
  const clean = await db()
  assert(!clean.session)
  assert.equal(clean.books.length, 3)
  assert.equal(clean.plants[0].materials.length, 6)
  assert.equal(await themeName(), theme)
  if (desktop) {
    await click('Начать работу')
    await click('Регистрация студента')
    await label('Имя и фамилия').fill('Новый студент')
    await label('Электронная почта').fill('user@example.test')
    await label('Пароль').fill('plant-demo')
    await page.locator('[name=consent]').check()
    await click('Зарегистрироваться')
    await page.waitForURL(url + 'catalog')
    await click('Выйти')
    await click('Начать работу')
    await label('Электронная почта').fill('user@example.test')
    await label('Пароль').fill('plant-demo')
    await click('Войти')
    await page.waitForURL(url + 'catalog')
    await click('Мои растения')
    await page.getByText(/Пока нет наблюдений/).waitFor()
    await jury('Наблюдение: Ель')
    for (const name of ['Град', 'Переувлажнение', 'Вредители', 'Болезнь', 'Гниль', 'Риск вырубки']) {
      await jury(name)
      await page.locator('.alert strong').filter({ hasText: name }).waitFor()
      await page.locator('canvas').waitFor()
    }
    // Advance only this tab's wall clock through the real expiry path.
    const expiry = (await db()).books.find((b) => b.id === 'anna-spruce').event.deadline
    await page.evaluate((t) => {
      Date.now = () => t + 1000
    }, expiry)
    await page.getByText('Время истекло. Здоровье −10').waitFor()
    report.timeout = await page.locator('.loss').evaluate((el) => getComputedStyle(el).backgroundColor)
    assert.equal(report.timeout, report.failure)
    await jury('Кабинет преподавателя')
    await label('Здоровье (0–100)').fill('35')
    await click('Сохранить изменения')
    await page.waitForTimeout(900)
    report.vermilion = await page.locator('.gauge i').evaluate((el) => getComputedStyle(el).backgroundColor)
    assert.equal(report.vermilion, 'rgb(217, 83, 56)')
    await jury('Сбросить демо-сценарий')
    assert.equal((await db()).users.length, 4)
  }
  if (report.errors.length) console.log(report.errors)
  await page.close()
}
try {
  for (const theme of ['dark', 'light']) for (const w of [1440, 768, 390]) await run(w, theme)
  for (const list of Object.values(report.collars)) {
    assert.equal(list.flat().length, 6)
    for (const axis of [0, 1]) {
      const offsets = list.flat().map((c) => c[axis])
      assert(Math.max(...offsets) - Math.min(...offsets) <= 0.5 && offsets.every((x) => Math.abs(x) <= 0.5))
    }
  }
  for (const key of ['errors', 'httpErrors', 'external', 'overflow']) assert.deepEqual(report[key], [])
  report.maxCollarSpreadPx = Math.max(
    ...Object.values(report.collars).flatMap((list) =>
      [0, 1].map((axis) => {
        const offsets = list.flat().map((c) => c[axis])
        return Math.max(...offsets) - Math.min(...offsets)
      }),
    ),
  )
  assert(report.maxCollarSpreadPx <= 0.021)
  report.counts = {
    liveThemeSwitches: Object.values(report.screens).flat().length * 2,
    external: report.external.length,
    errors: report.errors.length,
    httpErrors: report.httpErrors.length,
    horizontalOverflow: report.overflow.length,
  }
  await writeFile(dir + 'report.json', JSON.stringify(report, null, 2) + '\n')
  console.log(report.counts, report.maxCollarSpreadPx)
} finally {
  await browser.close()
  await server.close()
}
