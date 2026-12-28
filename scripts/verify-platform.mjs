import { chromium } from 'playwright'
import { preview } from 'vite'
import { readFile, mkdir, readdir, stat, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
const dir = 'verification/m3/'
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
  collars: {},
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
async function run(width) {
  const page = await browser.newPage({
    viewport: { width, height: width === 390 ? 844 : 960 },
    hasTouch: width < 1000,
    reducedMotion: width === 768 ? 'reduce' : 'no-preference',
    deviceScaleFactor: width === 768 ? 3 : 1,
  })
  page.setDefaultTimeout(4500)
  page.on('pageerror', (e) => report.errors.push(String(e)))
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
    await click('Режим жюри')
    await click(name)
  }
  const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('baobab:platform:v1')))
  const check = async (name, shot) => {
    console.log(width, name)
    await page.mouse.move(0, 0)
    await page.evaluate(async () => {
      window.scrollTo(0, 0)
      await document.fonts.ready
      await Promise.all([...document.images].filter((i) => i.loading !== 'lazy').map((i) => i.decode()))
    })
    await page.waitForTimeout(425)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    if (overflow > 0) report.overflow.push({ width, name, overflow })
    report.screens[width].push(name)
    if (shot) await page.screenshot({ path: dir + 'm3-' + shot + '-' + width + '.png', fullPage: true })
  }
  report.screens[width] = []
  report.collars[width] = []
  const desktop = width === 1440,
    mobile = width === 390
  await page.goto(url)
  await check('landing', desktop && '01-landing')
  await click('Войти или зарегистрироваться')
  await check('auth')
  await page.getByRole('button', { name: /Анна Иванова/ }).click()
  await check('catalog', desktop ? '02-catalog-map' : mobile ? '07-catalog-mobile' : null)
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
  await check('plant', desktop && '03-plant-card')
  await click('Начать наблюдение')
  await check('seed', desktop && '09-stage1-seed')
  await collar(1)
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
          return (luminance(paper) + 0.05) / (luminance(ink) + 0.05)
        }),
      )
    })
    report.timelineContrast[width] = contrast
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
  await jury('Град')
  await check('hail', desktop ? '04-watch-hail' : mobile ? '08-watch-mobile' : null)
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
      [...el.children].map((img) => {
        const [x, y] = getComputedStyle(img).transformOrigin.split(' ').map(parseFloat)
        return [
          parseFloat(getComputedStyle(img).left) + x - el.clientWidth * 0.5,
          parseFloat(getComputedStyle(img).top) + y - el.clientHeight * 0.62,
        ]
      }),
    )
    report.collars[width][stage - 1] = coords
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
  await jury('Град')
  await page.getByText('Натянуть сетку на опорах над кроной').click()
  await page.reload()
  assert(await page.locator('input[type=radio]').nth(1).isChecked())
  await click('Проверить ответ')
  await click('Применить удобрение')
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
  await check('matching', desktop && '05-minigame-matching')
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
  await check('teacher', desktop && '06-teacher-cabinet')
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
  if (desktop) {
    await click('Войти или зарегистрироваться')
    await click('Регистрация студента')
    await label('Имя и фамилия').fill('Новый студент')
    await label('Электронная почта').fill('user@example.test')
    await label('Пароль').fill('plant-demo')
    await click('Зарегистрироваться')
    await page.waitForURL(url + 'catalog')
    await click('Выйти')
    await click('Войти или зарегистрироваться')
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
    await jury('Сбросить демо-сценарий')
    assert.equal((await db()).users.length, 4)
  }
  await page.close()
}
try {
  for (const w of [1440, 768, 390]) await run(w)
  for (const list of Object.values(report.collars)) {
    assert.equal(list.flat().length, 12)
    for (const axis of [0, 1]) {
      const offsets = list.flat().map((c) => c[axis])
      assert(Math.max(...offsets) - Math.min(...offsets) <= 1 && offsets.every((x) => Math.abs(x) <= 1))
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
  report.counts = {
    external: report.external.length,
    errors: report.errors.length,
    horizontalOverflow: report.overflow.length,
  }
  await writeFile(dir + 'report.json', JSON.stringify(report, null, 2) + '\n')
  console.log(report)
} finally {
  await browser.close()
  await server.close()
}
