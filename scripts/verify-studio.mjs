import assert from 'node:assert/strict'

const sizes = [1440, 768, 390]
async function layout(page, width) {
  await page.setViewportSize({ width, height: width === 390 ? 844 : 1050 })
  await page.evaluate(async () => {
    await document.fonts.ready
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
  })
  assert(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <= innerWidth &&
        [...document.querySelectorAll('.student-email, .roster button, .mast')].every(
          (e) => e.scrollWidth <= e.clientWidth + 1,
        ),
    ),
    'Overflow at ' + width,
  )
}
const click = (p, name) => p.getByRole('button', { name, exact: true }).first().click()
const field = (p, name, value) => p.locator('[name=' + name + ']').fill(value)
const choose = async (p, el, value) => {
  await el.click()
  await p.locator('[role=option][data-value="' + value + '"]').click()
}

export async function verifyHidden(page, url, out) {
  await page.goto(url)
  await page.getByText('Начать работу', { exact: true }).waitFor()
  for (const width of sizes) {
    await layout(page, width)
    assert.equal(await page.locator('header .jury,dialog.drawer,.hero-actions .outline-action').count(), 0)
    assert.equal(await page.getByText(/Режим жюри|Открыть демо|Офлайн-демо/).count(), 0)
    if (width === 1440 && out)
      await page.screenshot({ path: out + 'header-no-demo.png', animations: 'disabled' })
  }
}

export async function verifyStudio(browser, url, online, out, errors) {
  const settings = { viewport: { width: 1440, height: 1050 }, reducedMotion: 'reduce' }
  const context = await browser.newContext(settings)
  const s = await context.newPage()
  // Live cookies belong to separate browsers. Offline tabs share one local archive.
  const t = online ? await browser.newPage(settings) : await s.context().newPage()
  for (const page of [s, t]) {
    page.setDefaultTimeout(6500)
    page.on('pageerror', (err) => errors.push(String(err)))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    page.on('dialog', async (d) => {
      errors.push(d.message())
      await d.dismiss()
    })
    page.on('request', (req) => {
      if (/^https?:/.test(req.url()) && new URL(req.url()).origin !== url) errors.push(req.url())
    })
  }
  const email = 'ivan.ivas@mail.ru',
    name = 'Иван Иваныч'
  await s.goto(url + '/auth')
  await click(s, online ? 'Регистрация' : 'Регистрация студента')
  await field(s, 'name', name)
  await choose(s, s.getByRole('combobox', { name: 'Группа' }), 'БИО-102')
  await field(s, 'email', email)
  await field(s, 'password', 'secret123')
  await s.locator('[name=consent]').check()
  await click(s, 'Зарегистрироваться')
  await s.waitForURL(url + '/catalog')
  await t.goto(url + '/auth')
  await field(t, 'email', 'teacher@baobab.edu')
  await field(t, 'password', 'baobab')
  await t.locator('form .primary').click()
  await click(t, 'БИО-102')
  const ivan = t.getByRole('button', { name: /Иван Иваныч/ })
  await ivan.click()
  assert.match(await ivan.innerText(), /Видов · 0/)
  assert.equal(await ivan.locator('.student-email').textContent(), email)
  await s.locator('.entry').first().click()
  await click(s, 'Начать наблюдение')
  await s.waitForURL('**/watch/*')
  const id = new URL(s.url()).pathname.split('/').at(-1)
  await ivan.getByText(/Видов · 1/).waitFor()
  const selector = t.getByRole('combobox', { name: 'Активное растение' })
  await t.locator('.process h2').getByText('Ель обыкновенная', { exact: true }).waitFor()
  assert.equal(await selector.getAttribute('value'), id)
  await s.getByText('Сухая плотная почва', { exact: true }).click()
  await click(s, 'Проверить ответ')
  await t.waitForFunction(() => document.querySelector('input[type=number]')?.value === '90')
  await s.getByText('Влага и доступ воздуха', { exact: true }).click()
  await click(s, 'Проверить ответ')
  await click(s, 'Следующий этап')
  for (const [i, v] of [2, 0, 1].entries()) await choose(s, s.locator('.pair [role=combobox]').nth(i), v)
  await click(s, 'Проверить ответ')
  await click(s, 'Следующий этап')
  await ivan.getByText(/Видов · 1.*Этап 03/).waitFor()
  await t.locator('[role=combobox][value=shoot]').waitFor()
  await t.evaluate(() => window.scrollTo(0, 0))
  for (const width of sizes) {
    await layout(t, width)
    if (online && width === 1440)
      await t.screenshot({ path: out + 'teacher-new-student-email.png', animations: 'disabled' })
  }
  await layout(t, 1440)
  await t.getByRole('spinbutton').fill('87')
  await choose(t, t.getByRole('combobox', { name: 'Активное событие' }), 'hail')
  await click(t, 'Сохранить изменения')
  await t.getByText('Изменения сохранены').waitFor()
  await click(s, 'Каталог')
  await s.locator('.entry').nth(1).click()
  await click(s, 'Начать наблюдение')
  await ivan.getByText(/Видов · 2/).waitFor()
  await choose(t, selector, id)
  assert.equal(await t.getByRole('spinbutton').inputValue(), '87')
  assert.equal(await t.getByRole('combobox', { name: 'Активное событие' }).getAttribute('value'), 'hail')
  await t.reload()
  await click(t, 'БИО-102')
  await ivan.click()
  await choose(t, selector, id)
  assert.equal(await t.getByRole('spinbutton').inputValue(), '87')
  assert.equal(await t.getByRole('combobox', { name: 'Активное событие' }).getAttribute('value'), 'hail')
  if (!online) {
    await s.locator('header .jury').click()
    await click(s, 'Кабинет преподавателя')
    await click(s, 'БИО-102')
    await s.getByRole('button', { name: /Иван Иваныч.*Видов · 2/ }).click()
    await choose(s, s.getByRole('combobox', { name: 'Активное растение' }), id)
    assert.equal(await s.getByRole('spinbutton').inputValue(), '87')
  }
  await t.close()
  await context.close()
  console.log(
    online ? 'Live' : 'Offline',
    'Ivan: zero to two plants, stage 3, damage, teacher edits and responsive layout passed',
  )
}
