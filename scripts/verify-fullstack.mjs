import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { demoPreview } from './demo-preview.mjs'
import { verifyHidden, verifyStudio } from './verify-studio.mjs'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'

const out = 'tmp/backend-e2e/'
await mkdir(out, { recursive: true })
const temp = await mkdtemp(join(tmpdir(), 'baobab-browser-'))
const free = createServer().listen(0, '127.0.0.1')
await once(free, 'listening')
const port = String(free.address().port)
free.close()
const url = 'http://127.0.0.1:' + port
let server,
  peak = 0,
  browser,
  offline
async function start(siteDemo) {
  server = spawn(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      `
setInterval(()=>process.send(process.memoryUsage.rss()),100).unref()
await import('./build/server.mjs')
`,
    ],
    {
      env: {
        ...process.env,
        PORT: port,
        DB_CLIENT: 'sqlite',
        SQLITE_PATH: join(temp, 'test.sqlite'),
        UPLOAD_DIR: join(temp, 'uploads'),
        SERVE_STATIC: 'true',
        SEED_DEMO: 'true',
        SITE_DEMO: String(siteDemo),
        COOKIE_SECURE: 'auto',
        JWT_SECRET: 'temporary-local-browser-verification-123456',
      },
      stdio: ['ignore', 'pipe', 'inherit', 'ipc'],
    },
  )
  server.on('message', (rss) => (peak = Math.max(peak, rss)))
  await Promise.race([
    once(server.stdout, 'data'),
    once(server, 'exit').then(() => {
      throw Error('Server exited')
    }),
  ])
  assert.equal((await (await fetch(url + '/api/health')).json()).siteDemo, siteDemo)
}
async function stop() {
  if (server?.exitCode === null && server.signalCode === null) {
    server.kill()
    await once(server, 'exit')
  }
}
const errors = []
try {
  await start(true)
  browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' })
  page.setDefaultTimeout(5000)
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('dialog', async (d) => {
    errors.push(d.message())
    await d.dismiss()
  })
  let apiCalls = 0
  page.on('request', (req) => {
    const u = new URL(req.url())
    if (u.protocol.startsWith('http') && u.hostname !== '127.0.0.1') errors.push(req.url())
    if (u.pathname.startsWith('/api/') && u.pathname !== '/api/health') apiCalls++
  })
  const click = (name) => page.getByRole('button', { name, exact: true }).first().click()
  const field = (name, value) => page.locator('[name=' + name + ']').fill(value)
  const check = async () => {
    await page.evaluate(() => document.fonts.ready)
    assert(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          !document.querySelector('select') &&
          [...document.querySelectorAll('button')].every(
            (b) => parseFloat(getComputedStyle(b).borderRadius) <= 2,
          ),
      ),
    )
  }
  async function shot(name) {
    await check()
    await page.screenshot({ path: out + name + '.png', animations: 'disabled' })
  }
  const student = 'student@school.test'
  async function login(email, password) {
    await click('Выйти')
    await page.waitForURL(url + '/')
    await click('Начать работу')
    await field('email', email)
    await field('password', password)
    await page.locator('form .primary').click()
  }
  await page.goto(url + '/auth')
  await click('Регистрация')
  await field('name', 'Ирина Лебедева')
  await field('email', student)
  await field('password', 'secret123')
  await page.locator('[name=consent]').check()
  await shot('register-152fz')
  await click('Зарегистрироваться')
  await page.waitForURL(url + '/catalog')
  assert(
    (await page.context().cookies()).some(
      (c) => c.name === 'baobab_token' && c.httpOnly && c.sameSite === 'Lax',
    ),
  )
  assert(!(await page.evaluate(() => document.cookie)).includes('baobab_token'))
  await page.reload()
  await page.locator('.entry').first().click()
  for (const [name, value] of [
    ['Место посадки и условия среды', 'Ботанический питомник'],
    ['Субстрат / корневая среда', 'Торфяная смесь'],
  ]) {
    await page.getByRole('combobox', { name }).click()
    await page.getByRole('option', { name: value }).click()
  }
  await click('Начать наблюдение')
  await page.getByText('Влага и доступ воздуха', { exact: true }).click()
  await click('Проверить ответ')
  await page.locator('.completed').waitFor()
  await page.reload()
  await click('Потренироваться без награды')
  await click('Проверить ответ')
  await page.getByText('Верно!', { exact: true }).waitFor()
  const [{ habitat, soil, done, fertilizer, history }] = (
    await (await page.request.get(url + '/api/observations')).json()
  ).observations
  assert.deepEqual([habitat, soil, done, fertilizer, history.length], [1, 1, ['seed'], 1, 1])
  const png = await page.locator('.conditions').first().screenshot()
  await login('teacher@baobab.edu', 'baobab')
  await page.getByRole('button', { name: /Ирина Лебедева/ }).click()
  await page.getByRole('spinbutton').fill('87')
  await click('Сохранить изменения')
  await page.getByText('Изменения сохранены').waitFor()
  await click('Редактор списка растений')
  await click('Учебные материалы')
  const uploaded = page.waitForResponse((r) => r.url() === url + '/api/files')
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'Условия прорастания.png', mimeType: 'image/png', buffer: png })
  const file = await (await uploaded).json()
  assert.match(file.url, /^\/api\/files\/[a-f0-9]{64}$/)
  await click('Добавить материал')
  await click('Сохранить изменения')
  await page.getByText('Изменения сохранены').waitFor()
  await page.evaluate(() => window.scrollTo(0, 0))
  await shot('teacher-file-upload')
  await login(student, 'secret123')
  await click('Мои растения')
  await click('Продолжить наблюдение')
  await click('Материалы преподавателя')
  const img = page.locator('img.material')
  await img.waitFor()
  await img.evaluate(async (el) => {
    await el.decode()
    el.scrollIntoView({ block: 'center', behavior: 'instant' })
  })
  assert.equal(await img.getAttribute('src'), file.url)
  const download = await page.request.get(url + file.url)
  assert.equal(download.headers()['content-type'], 'image/png')
  assert.deepEqual(await download.body(), png)
  await shot('student-attachment-view')
  async function jury() {
    await page.locator('header .jury').click()
    await click('Наблюдение: Ель')
    await page.waitForURL('**/watch/anna-spruce')
    await page.locator('nav button[data-index="4"]:disabled').waitFor()
    await check()
  }
  const count = apiCalls
  await jury()
  await page.locator('header .jury').click()
  await click('Добавить удобрение')
  await page.reload()
  await page.locator('nav').waitFor()
  assert.equal(apiCalls, count)
  await page.locator('header .jury').click()
  await click('Выйти из режима жюри')
  await page.waitForURL(url + '/')
  await page.getByRole('button', { name: 'Мои растения', exact: true }).first().waitFor()
  const actual = await (await page.request.get(url + '/api/observations')).json()
  assert.equal(actual.observations[0].fertilizer, 1)
  assert.equal(actual.observations[0].health, 87)
  await click('Выйти')
  await page.locator('header .links button').filter({ hasText: 'Войти' }).waitFor()
  await page.evaluate(() => sessionStorage.setItem('baobab:jury', '1'))
  await stop()
  await start(false)
  await verifyHidden(page, url, out)
  await verifyStudio(browser, url, true, out, errors)
  offline = await preview({ preview: { host: '127.0.0.1', port: 4198 } })
  await verifyHidden(page, offline.resolvedUrls.local[0])
  await offline.close()
  offline = await demoPreview({ preview: { host: '127.0.0.1', port: 4198 } })
  await verifyStudio(browser, new URL(offline.resolvedUrls.local[0]).origin, false, out, errors)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(offline.resolvedUrls.local[0])
  await jury()
  assert.deepEqual(errors, [])
  console.log('Chromium', browser.version(), 'passed. Peak server RSS (MiB):', (peak / 1024 ** 2).toFixed(1))
} finally {
  if (errors.length) console.error(errors)
  await browser?.close()
  await offline?.close()
  await stop()
  await rm(temp, { recursive: true, force: true })
}
