// Run after npm run build. Each viewport gets its own seeded, offline browser context.
import { chromium } from 'playwright'
import { preview } from 'vite'
import { mkdir, readdir, stat, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
const soil = Number(process.env.BAOBAB_SOIL ?? 0)
assert(Number.isInteger(soil) && soil >= 0 && soil < 6)
const dir = soil ? 'tmp/soil-check-' + soil + '/' : 'verification/species-stages/'
await mkdir(dir, { recursive: true })
const ids = ['picea-abies', 'baobab', 'sequoia', 'coffee']
const browser = await chromium.launch()
const server = await preview({ preview: { host: '127.0.0.1', port: 4188 } })
const url = server.resolvedUrls.local[0]
const report = {
  commit: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  chromium: browser.version(),
  external: [],
  errors: [],
  httpErrors: [],
  overflow: [],
  calloutOverlaps: [],
  rootTargets: {},
  gallerySubtitleSpreadPx: {},
  maxButtonRadiusPx: 0,
  visibleNativeRadios: 0,
  reducedMotionFrames: 0,
  maxCanvasDpr: 0,
  viewports: {},
  collarSpreadPx: {},
  cardCollarSpreadPx: {},
  seedOverlays: {},
  inspector: {},
  previews: {},
  sway: {},
  trunkMethod:
    'At neutral wind compare every RGB channel of the 10 x 6 CSS pixel strip across the stem joint with the identical uncut plate. Exclude annotations and weather particles.',
  trunk: {},
  captures: [],
  bytes: {},
  files: {},
  totalBytes: 0,
}
for (const f of (await readdir('dist', { recursive: true })).sort()) {
  const s = await stat('dist/' + f)
  if (!s.isFile()) continue
  const type = f.endsWith('.woff2')
    ? 'fonts'
    : /\.(jpg|webp)$/.test(f)
      ? 'images'
      : f.endsWith('.txt')
        ? 'licenses'
        : f.split('.').pop()
  report.files[f.replaceAll('\\', '/')] = s.size
  report.bytes[type] = (report.bytes[type] ?? 0) + s.size
  report.totalBytes += s.size
}
const images = Object.keys(report.files).filter((f) => /\.(jpg|webp)$/.test(f))
assert.equal(images.length, 18)
const sources = (id) =>
  images
    .filter((f) => f.startsWith('assets/' + (id === 'picea-abies' ? 'spruce' : id) + '-'))
    .sort((a, b) => a.replace('-plate-', '-stage4-').localeCompare(b.replace('-plate-', '-stage4-')))
    .map((f) => url + f)
assert.match(sources('sequoia')[3], /sequoia-stage4-/)
async function prepare(page, theme) {
  await page.goto(url)
  await page.evaluate(
    ({ theme, soil }) => {
      localStorage.setItem('baobab:theme', theme)
      const key = 'baobab:platform:v1',
        db = JSON.parse(localStorage.getItem(key))
      db.session = 'anna'
      const template = db.books.find((b) => b.owner === 'anna')
      for (const p of db.plants) {
        db.books.push({
          ...template,
          id: p.speciesId,
          speciesId: p.speciesId,
          stages: p.stages,
          stageId: p.stages[0].stageId,
          unlocked: p.stages.map((s) => s.stageId),
          done: [],
          health: 100,
          soil,
          due: Date.now() + 3600000,
        })
      }
      localStorage.setItem(key, JSON.stringify(db))
    },
    { theme, soil },
  )
}
async function context(width, theme, moving = false) {
  const page = await browser.newPage({
    viewport: { width, height: width === 390 ? 844 : width === 768 ? 1024 : 900 },
    reducedMotion: moving ? 'no-preference' : 'reduce',
    deviceScaleFactor: width === 768 ? 3 : 1,
    hasTouch: width < 1000,
  })
  page.setDefaultTimeout(5000)
  page.on('pageerror', (e) => report.errors.push(String(e)))
  page.on('console', (m) => {
    if (m.type() === 'error') report.errors.push(m.text())
  })
  page.on('response', (r) => {
    if (r.status() >= 400) report.httpErrors.push(r.url())
  })
  await page.route('**/*', (r) => {
    if (r.request().url().startsWith(url)) return r.continue()
    report.external.push(r.request().url())
    return r.abort()
  })
  await page.addInitScript(() => {
    window.appFrames = 0
    const request = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (cb) =>
      request((t) => {
        window.appFrames++
        cb(t)
      })
  })
  await prepare(page, theme)
  return page
}

const activate = (page, selector, i = 0) =>
  page
    .locator(selector)
    .nth(i)
    .evaluate((e) => e.click())
async function ready(page) {
  await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.all([...document.images].map((img) => img.decode()))
  })
}
async function capture(page, name) {
  await ready(page)
  await page.screenshot({ path: dir + name + '.png' })
  report.captures.push(name + '.png')
}
async function check(page, key, screen) {
  await ready(page)
  const m = await page.evaluate(() => ({
    theme: document.documentElement.dataset.theme,
    overflow: document.documentElement.scrollWidth - innerWidth,
    frames: window.appFrames,
    radios: [...document.querySelectorAll('input[type=radio]')].filter(
      (e) => e.offsetWidth && getComputedStyle(e).appearance !== 'none',
    ).length,
    radius: Math.max(
      ...Array.from(document.querySelectorAll('button'), (e) => parseFloat(getComputedStyle(e).borderRadius)),
    ),
  }))
  assert(key.startsWith(m.theme))
  if (m.overflow > 0) report.overflow.push({ key, screen, px: m.overflow })
  report.maxButtonRadiusPx = Math.max(report.maxButtonRadiusPx, m.radius)
  report.visibleNativeRadios += m.radios
  report.reducedMotionFrames = Math.max(report.reducedMotionFrames, m.frames)
}
// Native pixels at the exposed root forks, measured in the approved plates.
const forks = {
  'baobab-stage2': [315, 823],
  'baobab-stage4': [536, 887],
  'sequoia-stage3': [391, 803],
  'sequoia-stage4': [446, 896],
  'coffee-stage3': [324, 806],
  'coffee-stage4': [403, 905],
}
function rootTarget(scene) {
  const image = scene.querySelector('.roots')
  const rect = image.getBoundingClientRect()
  const leader = scene.querySelector('.organ:last-child .leader')
  const dot = getComputedStyle(leader, '::after')
  const line = leader.getBoundingClientRect()
  const x = line.left + parseFloat(dot.left) + parseFloat(dot.width) / 2
  const y = line.bottom - parseFloat(dot.bottom) - parseFloat(dot.height) / 2
  const u = Math.floor(((x - rect.left) * image.naturalWidth) / rect.width)
  const v = Math.floor(((y - rect.top) * image.naturalHeight) / rect.height)
  const ctx = document.createElement('canvas').getContext('2d')
  ctx.drawImage(image, u, v, 1, 1, 0, 0, 1, 1)
  return { pixel: [u, v], rgb: Array.from(ctx.getImageData(0, 0, 1, 1).data).slice(0, 3) }
}
// Use the static image's CSS registration point. Intersect the actual text
// rectangles with ink in the decoded plate, not its surrounding paper.
function measure(scene) {
  const root = scene.querySelector('.roots'),
    crown = scene.querySelector('.crown')
  const plate = scene.querySelector('.plate').getBoundingClientRect()
  const box = root.getBoundingClientRect()
  const [x, y] = getComputedStyle(root).transformOrigin.split(' ').map(parseFloat)
  const labels = [...scene.querySelectorAll('.leader > span')].filter((l) => l.offsetWidth)
  const overlaps = []
  const badge = scene.querySelector('.weather').getBoundingClientRect()
  for (const el of scene.querySelectorAll('.leader > span,.pin,.zoom')) {
    if (!el.offsetWidth) continue
    const r = el.getBoundingClientRect()
    if (r.left < badge.right && r.right > badge.left && r.top < badge.bottom && r.bottom > badge.top)
      overlaps.push(el.textContent + ' / atmosphere')
  }
  const rects = []
  for (const label of labels) {
    const r = label.getBoundingClientRect()
    if (rects.some((b) => r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top))
      overlaps.push(label.textContent + ' / label')
    rects.push(r)
    const c = document.createElement('canvas'),
      ctx = c.getContext('2d')
    c.width = Math.ceil(r.width)
    c.height = Math.ceil(r.height)
    for (const image of [root, crown].filter(Boolean)) {
      const b = image.getBoundingClientRect()
      ctx.drawImage(image, b.left - r.left, b.top - r.top, b.width, b.height)
    }
    const pixels = ctx.getImageData(0, 0, c.width, c.height).data
    if (pixels.some((v, i) => i % 4 === 1 && v < 200 && pixels[i + 2] > 128))
      overlaps.push(label.textContent + ' / ink')
  }
  return {
    source: root.src,
    collarY: box.top + y,
    offsetY: box.top + y - plate.top - plate.height * 0.62,
    offsetX: box.left + x - plate.left - plate.width * 0.5,
    mask: crown ? getComputedStyle(crown).clipPath : null,
    overlaps,
    labels: labels.length,
    pins: [...scene.querySelectorAll('.pin')].filter((p) => p.offsetWidth).length,
  }
}
async function state(page, kind) {
  await page.evaluate((kind) => {
    const key = 'baobab:platform:v1',
      db = JSON.parse(localStorage.getItem(key))
    const b = db.books.find((b) => b.id === location.pathname.split('/').pop())
    b.health = kind === 'damage' ? 75 : 100
    b.event =
      kind === 'hail' ? { kind, id: 'fixture', stageId: b.stageId, deadline: Date.now() + 90000 } : undefined
    localStorage.setItem(key, JSON.stringify(db))
    dispatchEvent(new StorageEvent('storage', { key }))
  }, kind)
  await page
    .locator(
      kind === 'hail'
        ? '.scene.storm'
        : kind === 'damage'
          ? '.scene.damage:not(.storm)'
          : '.scene:not(.storm,.damage)',
    )
    .waitFor()
}
async function seam(page) {
  const hide = await page.addStyleTag({ content: '.scene canvas,.annotations{visibility:hidden}' })
  const sample = await page.locator('.plate').evaluate((e) => {
    const b = e.getBoundingClientRect(),
      [root, crown] = e.querySelectorAll('img')
    return {
      x: Math.round(b.left + b.width * 0.5),
      y: Math.round(b.top + (b.height * Number(e.dataset.joint)) / 100),
      filter: getComputedStyle(e).filter,
      wind: getComputedStyle(crown).transform,
      layers: [root, crown].map((img) => getComputedStyle(img).filter),
    }
  })
  assert.equal(sample.wind, 'none')
  assert.equal(sample.layers[0], sample.layers[1])
  const shot = async () =>
    (await page.screenshot({ clip: { x: sample.x - 5, y: sample.y - 3, width: 10, height: 6 } })).toString(
      'base64',
    )
  const actual = await shot()
  const whole = await page.addStyleTag({
    content: '.plate .roots{clip-path:none!important}.plate .crown{visibility:hidden!important}',
  })
  const baseline = await shot()
  for (const style of [whole, hide]) await style.evaluate((e) => e.remove())
  const delta = await page.evaluate(
    async (shots) => {
      const pixels = await Promise.all(
        shots.map(async (data) => {
          const img = new Image()
          img.src = 'data:image/png;base64,' + data
          await img.decode()
          const ctx = document.createElement('canvas').getContext('2d')
          ctx.drawImage(img, 0, 0)
          return ctx.getImageData(0, 0, 10, 6).data
        }),
      )
      return [0, 1, 2].map((channel) =>
        Math.max(...Array.from(pixels[0], (v, i) => (i % 4 === channel ? Math.abs(v - pixels[1][i]) : 0))),
      )
    },
    [actual, baseline],
  )
  return { filter: sample.filter, deltaRGB: delta }
}

async function inspect(page, stage, n, count) {
  await activate(page, '.scene .zoom')
  await page.locator('.inspector[open]').waitFor()
  assert.equal(await page.locator('.organ-list button').count(), count)
  const scale = () => page.locator('.subject').evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).a)
  if (n === 1) {
    await activate(page, '.presets button', 1)
    assert.equal(await scale(), 4)
  }
  for (let i = 0; i < count; i++) {
    await activate(page, '.organ-list button', i)
    assert.equal(await scale(), 2.6)
    assert.equal(await page.locator('.focus-mark').count(), 1)
    assert((await page.locator('.organ-list p').nth(i).textContent()).length > 0)
    if (stage === 'coffee-stage3' && i === 0) await capture(page, 'inspector-coffee-stage3')
  }
  await activate(page, '.zoom-tools button:last-child')
  const b = await page.locator('.inspect-view').boundingBox()
  await page.mouse.move(b.x + b.width * 0.4, b.y + b.height * 0.6)
  const loupe = await page
    .locator('.glass-view')
    .evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).a)
  assert.equal(loupe, 6.5)
  assert(Math.abs((await page.locator('.loupe').evaluate((e) => parseFloat(e.style.left))) - 40) < 1)
  await activate(page, '.inspector-head button')
  await page.locator('.inspector').waitFor({ state: 'detached' })
  await page.mouse.move(0, 0)
  report.inspector[stage] = { focused: count, scale: 2.6, loupe: loupe / 2.6 }
}
async function run(width, theme) {
  const key = theme + '-' + width,
    desktop = width === 1440,
    mobile = width === 390
  const page = await context(width, theme)
  const stats = (report.viewports[key] = {})
  console.log(key)
  await page.goto(url)
  await check(page, key, 'landing')
  const mature = ids.map((id) => sources(id).at(-1))
  const urls = (sel) => page.locator(sel).evaluateAll((els) => els.map((e) => e.src))
  assert.deepEqual(await urls('.gallery img'), mature)
  if (desktop) {
    const tops = await page
      .locator('.gallery button > small')
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top))
    assert.equal(tops.length, 4)
    report.gallerySubtitleSpreadPx[key] = Math.max(...tops) - Math.min(...tops)
    assert(report.gallerySubtitleSpreadPx[key] < 0.05)
  }
  if (desktop && theme === 'light') {
    await page.locator('.biomes').evaluate((e) => e.scrollIntoView({ block: 'center' }))
    await capture(page, 'landing-species-grid')
  }
  await page.goto(url + 'catalog')
  await check(page, key, 'catalog')
  assert.deepEqual(await urls('.entry img'), mature)
  for (const id of ids) {
    const files = sources(id)
    await page.goto(url + 'plant/' + id)
    const tabs = await page.locator('.preview-tabs button').allTextContents()
    assert.deepEqual(
      tabs,
      files.map((_, i) => '0' + (i + 1)),
    )
    const anchors = []
    for (const [i, src] of files.entries()) {
      await activate(page, '.preview-tabs button', i)
      assert.deepEqual(await urls('.painting img[aria-hidden=false]'), [src])
      assert.equal(
        await page.locator('.vitrine-notes strong').textContent(),
        await page.locator('.preview-tabs button').nth(i).getAttribute('title'),
      )
      await check(page, key, 'card-' + id + '-' + (i + 1))
      if (id !== 'picea-abies') {
        anchors.push(
          await page.locator('.painting img[aria-hidden=false]').evaluate((el) => {
            const b = el.getBoundingClientRect()
            const css = getComputedStyle(el)
            const y = parseFloat(css.transformOrigin.split(' ')[1])
            return b.top + (y * b.height) / parseFloat(css.height)
          }),
        )
      }
    }
    if (anchors.length) {
      const spread = Math.max(...anchors) - Math.min(...anchors)
      assert(spread < 0.05, 'Card ' + key + ' ' + id + ' spread ' + spread)
      report.cardCollarSpreadPx[id] = Math.max(report.cardCollarSpreadPx[id] ?? 0, spread)
    }
    report.previews[id] = tabs
    if (desktop && ((id === 'sequoia' && theme === 'light') || (id === 'baobab' && theme === 'dark')))
      await capture(page, 'plant-card-' + id + '-' + theme)
    await page.goto(url + 'watch/' + id)
    assert.deepEqual(await urls('.intro nav img'), files)
    const collars = []
    for (const [i, src] of files.entries()) {
      const n = i + 1,
        stage = id + '-stage' + n
      if (i) await activate(page, '.intro nav button', i)
      await check(page, key, stage)
      const m = await page.locator('.scene').evaluate(measure)
      assert.equal(await page.locator('.plate .cutaway').count(), Number(soil !== 0))
      assert.equal(m.source, src)
      assert(Math.abs(m.offsetX) < 0.5 && Math.abs(m.offsetY) < 0.5)
      collars.push(m.collarY)
      if (m.overlaps.length) report.calloutOverlaps.push({ key, stage, overlaps: m.overlaps })
      const count = await page.locator('.organ').count()
      assert(count >= 2)
      assert.equal(mobile ? m.pins : m.labels, count)
      if (!mobile && forks[stage]) {
        const target = await page.locator('.scene').evaluate(rootTarget)
        assert.deepEqual(target.pixel, forks[stage], key + ' ' + stage)
        report.rootTargets[stage] = target
      }
      if (theme === 'dark' && n < files.length) {
        const border = await page
          .locator('nav [aria-current] + button span')
          .evaluate((e) => getComputedStyle(e).borderTopWidth)
        assert.equal(border, '1px')
      }
      if (n === 1) {
        assert.equal(m.mask, null)
        assert.equal(await page.locator('.seed-detail img').count(), 1)
        report.seedOverlays[id] = await page.locator('.crown').count()
      } else assert(m.mask.startsWith('polygon('))
      if (desktop && id !== 'picea-abies' && theme === (n % 2 ? 'dark' : 'light')) await capture(page, stage)
      if (mobile) {
        const pins = await page
          .locator('.pin')
          .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top))
        assert(pins.every((y, i) => !i || y > pins[i - 1]))
        assert(
          await page
            .locator('.legend')
            .evaluate((el) => [...el.children].every((row) => row.offsetWidth === el.clientWidth)),
        )
        assert(
          await page
            .locator('.caption')
            .evaluate((el) => el.clientHeight <= Math.ceil(parseFloat(getComputedStyle(el).lineHeight))),
        )
        if (theme === 'light' && stage === 'baobab-stage3') {
          const legend = await page.locator('.legend').boundingBox()
          assert(legend.y + legend.height <= 844)
          await capture(page, 'mobile-390-baobab-stage3')
        }
        await activate(page, '.pin')
        assert.equal(await page.locator('.legend button').first().getAttribute('aria-pressed'), 'true')
        await activate(page, '.legend button', 1)
        assert.equal(await page.locator('.pin').nth(1).getAttribute('aria-pressed'), 'true')
      }
      if (desktop && theme === 'light') {
        await inspect(page, stage, n, count)
        // On spruce only stage four uses the same scale for both halves.
        if (i && (id !== 'picea-abies' || n === 4)) {
          const samples = (report.trunk[stage] = {})
          for (const kind of ['day', 'hail', 'damage']) {
            if (kind !== 'day') await state(page, kind)
            samples[kind] = await seam(page)
          }
          await state(page, 'day')
        }
      }
      if (width === 768 && n === 4) {
        await state(page, 'hail')
        await page.waitForTimeout(120)
        const dpr = await page.locator('.scene canvas').evaluate((e) => e.width / e.clientWidth)
        report.maxCanvasDpr = Math.max(report.maxCanvasDpr, dpr)
        assert.equal(dpr, 2)
        await check(page, key, stage + '-hail')
        await state(page, 'day')
      }
    }
    const spread = Math.max(...collars) - Math.min(...collars)
    stats[id] = { collars, spread }
    report.collarSpreadPx[id] = Math.max(report.collarSpreadPx[id] ?? 0, spread)
  }
  await page.evaluate(() => {
    const key = 'baobab:platform:v1',
      db = JSON.parse(localStorage.getItem(key))
    db.session = 'teacher'
    localStorage.setItem(key, JSON.stringify(db))
  })
  await page.goto(url + 'teacher')
  await activate(page, '.tabs.editorial button', 1)
  await check(page, key, 'teacher')
  assert.deepEqual(await urls('.species-roster img'), mature)
  await page.close()
}

async function motion() {
  const page = await context(1440, 'dark', true)
  for (const id of ids) {
    await page.goto(url + 'plant/' + id)
    const b = await page.locator('.vitrine').boundingBox()
    await page.mouse.move(b.x + 35, b.y + 38)
    await page.waitForTimeout(220)
    assert.notEqual(await page.locator('.case').evaluate((e) => getComputedStyle(e).transform), 'none')
    await page.mouse.move(0, 0)
    await page.goto(url + 'watch/' + id)
    assert.equal(await page.locator('.crown').count(), 0)
    await page.addStyleTag({ content: '.scene canvas,.annotations{visibility:hidden}' })
    for (const n of id === 'picea-abies' ? [4] : [2, 3, 4]) {
      await activate(page, '.intro nav button', n - 1)
      await state(page, 'hail')
      const matrices = []
      const soil = []
      for (const ms of [950, 350]) {
        await page.waitForTimeout(ms)
        const m = await page
          .locator('.plate')
          .evaluate((e) => [...e.querySelectorAll('img')].map((img) => getComputedStyle(img).transform))
        assert.equal(m[0], 'none')
        matrices.push(m[1])
        // Include the entire soil block, up to 2% above the registered collar.
        const plate = await page.locator('.plate').boundingBox()
        soil.push(
          await page.screenshot({
            clip: {
              x: Math.round(plate.x),
              y: Math.round(plate.y + plate.height * 0.6),
              width: Math.floor(plate.width),
              height: Math.floor(plate.height * 0.31),
            },
          }),
        )
      }
      assert.notEqual(...matrices)
      const identicalSoil = soil[0].equals(soil[1])
      assert(identicalSoil, id + ' stage ' + n + ' moving substrate')
      report.sway[id + '-stage' + n] = { matrices, identicalSoil }
      await state(page, 'day')
    }
  }
  await page.close()
}
try {
  for (const theme of ['light', 'dark']) for (const width of [1440, 768, 390]) await run(width, theme)
  await motion()
  console.log({
    errors: report.errors,
    overlaps: report.calloutOverlaps,
    overflow: report.overflow,
    radius: report.maxButtonRadiusPx,
    frames: report.reducedMotionFrames,
    collars: report.collarSpreadPx,
  })
  assert.equal(report.captures.length, 17)
  for (const list of [
    report.errors,
    report.httpErrors,
    report.external,
    report.overflow,
    report.calloutOverlaps,
  ])
    assert.deepEqual(list, [])
  assert(report.maxButtonRadiusPx <= 2)
  assert.equal(report.visibleNativeRadios, 0)
  assert.equal(report.reducedMotionFrames, 0)
  assert(Object.values(report.collarSpreadPx).every((s) => s <= 0.03))
  for (const [name, states] of Object.entries(report.trunk))
    for (const [state, sample] of Object.entries(states))
      assert.deepEqual(sample.deltaRGB, [0, 0, 0], name + ' ' + state)
  await writeFile(dir + 'report.json', JSON.stringify(report, null, 2) + '\n')
} finally {
  await browser.close()
  await server.close()
}
