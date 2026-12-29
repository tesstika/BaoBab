// Run after npm run build. Serve the LAN origin entirely from the local preview.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { demoPreview as preview } from './demo-preview.mjs'

const origin = 'http://192.168.1.70:4173'
const out = 'tmp/mobile-compat'
await mkdir(out, { recursive: true })
const browser = await chromium.launch()
const server = await preview({ preview: { host: '127.0.0.1', port: 4191 } })
const report = { browser: browser.version(), errors: [], external: [], runs: [] }

async function check(viewport, theme, restriction) {
  const { width, height } = viewport
  const mobile = width === 390
  const page = await browser.newPage({ viewport, hasTouch: mobile, isMobile: mobile })
  page.setDefaultTimeout(10000)
  const run = { width, height, theme, restriction, screens: [] }
  report.runs.push(run)
  page.on('pageerror', (e) => report.errors.push(String(e)))
  page.on('console', (m) => {
    if (m.type() === 'error') report.errors.push(m.text())
  })
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    if (url.origin !== origin) {
      report.external.push(url.href)
      return route.abort()
    }
    const response = await fetch(server.resolvedUrls.local[0] + url.pathname.slice(1))
    if (!response.ok) report.errors.push(url.href + ' ' + response.status)
    await route.fulfill({
      status: response.status,
      contentType: response.headers.get('content-type'),
      body: Buffer.from(await response.arrayBuffer()),
    })
  })
  await page.addInitScript((restriction) => {
    Object.defineProperty(crypto, 'randomUUID', { value: undefined })
    if (!restriction) return
    const deny = () => {
      throw new DOMException('Denied', 'SecurityError')
    }
    if (restriction === 'blocked') {
      Object.defineProperty(window, 'localStorage', { get: deny })
      HTMLCanvasElement.prototype.getContext = deny
    } else {
      Storage.prototype.setItem = () => {
        throw new DOMException('Full', 'QuotaExceededError')
      }
      HTMLCanvasElement.prototype.getContext = () => null
    }
  }, restriction)
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  async function jury(name) {
    await page.locator('header .jury').click()
    await click(name)
  }
  async function screen(name, selector) {
    await page.locator(selector).first().waitFor()
    await page.evaluate(async () => {
      await document.fonts.ready
      await Promise.all([...document.images].map((image) => image.decode()))
    })
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), theme)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, name)
    assert.ok((await page.locator('main').innerText()).trim().length > 40, name)
    await page.waitForTimeout(550)
    await page.screenshot({
      path: [out + '/' + width, theme, restriction, name].filter(Boolean).join('-') + '.png',
    })
    run.screens.push(name)
  }
  await page.goto(origin)
  run.secure = await page.evaluate(() => window.isSecureContext)
  assert.equal(run.secure, false)
  assert.equal(await page.evaluate(() => typeof crypto.randomUUID), 'undefined')
  assert.equal(await page.evaluate(() => typeof crypto.subtle), 'undefined')
  if (theme === 'light') await page.locator('header [aria-label="Светлая"]').click()
  await screen('landing', '.landing h1')
  if (restriction) {
    await page.getByRole('status').filter({ hasText: 'Хранилище' }).waitFor()
    await page.locator('.orbit img').tap()
    await page.locator('.orbit img[src*="spruce-stage1"]').waitFor()
    await jury('Наблюдение: Ель')
    await jury('Град')
    await screen('storm', '.scene.storm')
  } else {
    await page.locator('.pollen[data-particles="3800"]').waitFor()
    const pins = page.locator('.range-preview .map button')
    assert.deepEqual(await pins.allTextContents(), ['01', '02', '03', '04'])
    assert.equal(await page.locator('.range-preview .map [data-lit=true]').count(), 1)
    assert.equal(await page.locator('.stage-rail button').count(), 6)
    if (mobile) {
      assert.equal(await page.locator('.gesture').isVisible(), true)
      const session = await page.context().newCDPSession(page)
      const orbit = page.locator('.orbit')
      await orbit.evaluate((el) => el.scrollIntoView({ block: 'center' }))
      const before = await page.evaluate(() => scrollY)
      const { x, y, width, height } = await orbit.boundingBox()
      const angles = () =>
        page.locator('.pollen').evaluate((el) => el.dataset.rotation.split(',').map(Number))
      const [yaw, pitch] = await angles()
      for (const [i, [dx, dy]] of [
        [0, 0],
        [22, 2],
        [55, 5],
        [68, 16],
        [70, 48],
        [72, 128],
      ].entries()) {
        await session.send('Input.dispatchTouchEvent', {
          type: i === 0 ? 'touchStart' : 'touchMove',
          touchPoints: [{ x: x + width / 3 + dx, y: y + height / 3 + dy }],
        })
        await page.waitForTimeout(24)
      }
      await page.waitForTimeout(160)
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await page.waitForTimeout(300)
      run.drag = await angles()
      assert(Math.abs(run.drag[0] - yaw) > 0.3 && Math.abs(run.drag[1] - pitch) > 0.3)
      assert(run.drag[1] >= -1.17 && run.drag[1] <= 0.39)
      assert.equal(await page.evaluate(() => scrollY), before)
      const tools = page.getByRole('button', { name: 'Наклон модели' })
      assert.equal(await tools.getAttribute('aria-expanded'), 'false')
      await tools.tap()
      await page.getByLabel('Сбросить наклон').tap()
      await tools.tap()
      await page.waitForTimeout(350)
      assert.deepEqual(await angles(), [0, -0.22])
      for (let i = 0; i <= 8; i++) {
        await session.send('Input.dispatchTouchEvent', {
          type: i === 0 ? 'touchStart' : 'touchMove',
          touchPoints: [{ x: x + width / 2, y: y + height / 2 - i * 18 }],
        })
      }
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await page.waitForFunction((y) => scrollY > y + 50, before)
      run.scrollDelta = (await page.evaluate(() => scrollY)) - before
      assert.equal(await orbit.getAttribute('data-stage'), '6')
    } else {
      assert.equal(await page.locator('.tilt').isVisible(), false)
      assert.equal(await page.locator('.gesture').isVisible(), false)
    }
    await jury('Каталог и карта')
    await screen('catalog', '.catalog .entry')
    const plates = new Set()
    for (const i of [0, 2, 3, 1]) {
      await page.locator('.entry').nth(i).click()
      await page.locator('.painting img').first().waitFor({ state: 'attached' })
      const images = await page.locator('.painting img').evaluateAll(async (images) => {
        await Promise.all(images.map((image) => image.decode()))
        return images.map((image) => image.src)
      })
      for (const image of images) plates.add(image)
      if (i !== 1) await click('Каталог')
    }
    run.plates = plates.size
    assert.equal(run.plates, 18)
    await screen('card', '.setup .vitrine')
    await click('Начать наблюдение')
    await screen('baobab', '.watch [data-species="baobab"]')
    await jury('Наблюдение: Ель')
    await screen('spruce', '.watch [data-species="picea-abies"]')
    await click('Увеличить иллюстрацию')
    await screen('inspector', '.inspector[open] .study-image img')
    await click('Закрыть инспектор')
    await jury('Кабинет преподавателя')
    await screen('teacher', '.teacher .vitals')
    await click('Редактор списка растений')
    await screen('editor', '.teacher .workbook')
    await click('+ Добавить растение')
    await page.getByText('Новый вид', { exact: true }).first().waitFor()
    if (mobile && theme === 'dark') {
      await click('Выйти')
      await click('Начать работу')
      await click('Регистрация студента')
      await page.getByLabel('Имя и фамилия').fill('Новый студент')
      await page.locator('[name=consent]').check()
      for (const action of ['Зарегистрироваться', 'Войти']) {
        if (action === 'Войти') {
          await click('Выйти')
          await click('Начать работу')
        }
        await page.getByLabel('Электронная почта').fill('user@example.test')
        await page.getByLabel('Пароль').fill('plant-demo')
        await click(action)
        await page.locator('.catalog .entry').first().waitFor()
      }
      run.passwordRoundTrip = true
    }
  }
  console.log(run)
  await page.close()
}

try {
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 1440, height: 900 },
  ]) {
    for (const theme of ['dark', 'light']) await check(viewport, theme)
  }
  for (const restriction of ['blocked', 'quota'])
    await check({ width: 390, height: 844 }, 'light', restriction)
  assert.deepEqual(report.errors, [])
  assert.deepEqual(report.external, [])
} finally {
  await browser.close()
  await server.close()
  await writeFile(out + '/report.json', JSON.stringify(report, null, 2))
}
