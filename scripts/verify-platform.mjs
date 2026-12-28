import { chromium } from 'playwright'
import { preview } from 'vite'
import { readFile, mkdir, readdir, stat, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
const dir = 'verification/m5/'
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
  external: [],
  overflow: [],
  screens: {},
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
  bytes: { js: 0, css: 0, fonts: 0, images: 0, licenses: 0, html: 0 },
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
    assert(report.maxButtonRadiusPx <= 3)
    report.screens[key].push(name)
    if (shot)
      await page.screenshot({
        path: dir + 'm5-' + shot + '-' + width + '.png',
        fullPage: mobile && name === 'hail',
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
  await check(
    'landing',
    desktop ? (dark ? '01-landing-dark' : '06-landing-light') : mobile && dark && '10-landing-mobile',
  )
  await measure('hero', '.pollen')
  const orbit = page.locator('.orbit')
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
    const file = await orbit.locator('img').evaluate(async (el) => {
      await el.decode()
      return el.src.split('/').pop()
    })
    assert(file.includes('spruce-stage' + n))
    sources.push(file)
  }
  report.stages[key] = sources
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
  const frames = (await page.evaluate(() => window.appFrames)) - startFrames
  report.scroll[key] = { samples, frames }
  if (width === 768) {
    assert.equal(frames, 0)
    assert(samples.every(([opacity, y]) => opacity === 1 && y === 0))
  } else {
    for (const i of [0, 1, 3, 4]) {
      const j = i < 2 ? i + 1 : i - 1
      assert(samples[i][0] < samples[j][0] && samples[i][1] > samples[j][1], JSON.stringify(samples))
    }
    assert(Math.abs(samples[0][0] - samples[4][0]) < 0.02)
  }
  if (desktop && dark) {
    await page.locator('.cycle').evaluate((el) => el.scrollIntoView())
    await page.waitForTimeout(600)
    await page.screenshot({ path: dir + 'm5-02-landing-cycle-dark-1440.png' })
    await page.locator('.chapter-index button').nth(2).click()
    await page.locator('.chapter-index button[aria-current]').filter({ hasText: 'Рост' }).waitFor()
    await page.waitForTimeout(600)
    await page.locator('.trial button').nth(1).click()
    await page.getByText('Верно. Сетка смягчит удар градин.').waitFor()
    await page.setViewportSize({ width, height: 1550 })
    await page.locator('.capabilities').evaluate((el) => el.scrollIntoView())
    await page.waitForTimeout(450)
    await page.screenshot({ path: dir + 'm5-03-landing-tiles-dark-1440.png' })
    await page.setViewportSize({ width, height: 960 })
  }
  await page.evaluate(() => window.scrollTo(0, 0))

  await click('Начать работу')
  await check('auth')
  await page.getByRole('button', { name: /Анна Иванова/ }).click()
  if (desktop) await page.locator('.entry').last().focus()
  await check('catalog', desktop && (dark ? '04-catalog-dark' : '07-catalog-light'))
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
  for (const [i, name] of ['spruce-stage6', 'baobab-plate', 'sequoia-plate', 'coffee-plate'].entries()) {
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
  await page.locator('.map button').first().click()

  await click('Реальное время')
  await click('Реалистичный')
  await label('Место посадки и условия среды').selectOption('1')
  await label('Субстрат / корневая среда').selectOption('2')
  await check('plant', false)
  await click('Начать наблюдение')
  await check('seed', false)
  await collar(1)
  assert.equal(await page.locator('.crown').evaluate((e) => getComputedStyle(e).transform), 'none')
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
  await check('daylight', desktop && !dark && '08-watch-light')
  await jury('Град')
  await check('hail', dark && (desktop ? '05-watch-hail-dark' : mobile && '11-watch-mobile'))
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
      await page.screenshot({ path: dir + 'm5-hail-frame-' + suffix + '.png', clip: rect })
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
  await check('grouping')
  await collar(3)
  for (const [i, j] of [0, 1, 0, 1].entries())
    await page.locator('.group').nth(i).getByRole('button').nth(j).click()
  await click('Проверить ответ')
  await jury('2')
  await check('matching', false)
  await collar(2)
  await page.getByText('Здоровье уже 100%').waitFor()
  for (const [i, j] of [2, 0, 1].entries()) await page.locator('.pair select').nth(i).selectOption(String(j))
  await click('Проверить ответ')
  assert.equal((await db()).books[0].done.length, 5)
  await jury('Кабинет преподавателя')
  await label('Здоровье (0–100)').fill('67')
  await label('Текущий этап').selectOption('sapling')
  await page.locator('.check input').nth(1).uncheck()
  await click('Сохранить изменения')
  await check('teacher', desktop && !dark && '09-teacher-light')
  if (desktop) {
    report.amber = await page.locator('.gauge i').evaluate((el) => getComputedStyle(el).backgroundColor)
    assert.equal(report.amber, 'rgb(217, 164, 65)')
  }
  await click('Редактор списка растений')
  await check('editor')
  await label('Куда прикрепить').selectOption('sapling')
  await label('Заголовок материала').fill('Работа в питомнике')
  await label('Содержание или URL').fill('Измерьте длину побега.')
  await click('Добавить материал')
  await click('Сохранить изменения')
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
  for (const key of ['errors', 'external', 'overflow']) assert.deepEqual(report[key], [])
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
    horizontalOverflow: report.overflow.length,
  }
  await writeFile(dir + 'report.json', JSON.stringify(report, null, 2) + '\n')
  console.log(report.counts, report.maxCollarSpreadPx)
} finally {
  await browser.close()
  await server.close()
}
