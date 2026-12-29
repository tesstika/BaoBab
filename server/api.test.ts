import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import type { Server } from 'node:http'
import { createHash } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { config } from './config'
import { createApp } from './app'
import { initialize, type DB } from './db'

it('configures PostgreSQL using URL or separate fields', () => {
  const env = {
    DB_CLIENT: 'postgres',
    DATABASE_URL: 'postgres://host/db',
    DB_HOST: 'db',
    DB_PORT: '5433',
    DB_USER: 'u',
    DB_PASSWORD: 'p',
    DB_NAME: 'school',
    DB_SSL: 'true',
  }
  expect(config(env).postgres).toEqual({
    max: 5,
    idleTimeoutMillis: 30000,
    connectionString: env.DATABASE_URL,
  })
  expect(config({ ...env, DATABASE_URL: '' }).postgres).toMatchObject({
    host: 'db',
    port: 5433,
    user: 'u',
    password: 'p',
    database: 'school',
    ssl: true,
  })
  expect(() => config({ NODE_ENV: 'production' })).toThrow('JWT_SECRET')
  expect(() => config({ DB_CLIENT: 'mysql' })).toThrow()
})
it('shows jury controls only with explicit SITE_DEMO=true, independently of demo data', () => {
  expect(config({}).siteDemo).toBe(false)
  expect(config({ SITE_DEMO: 'false', SEED_DEMO: 'true' }).siteDemo).toBe(false)
  expect(config({ SITE_DEMO: 'true', SEED_DEMO: 'false' }).siteDemo).toBe(true)
})
it('parses exact CORS origins', () => {
  expect(config({ CORS_ORIGINS: ' https://one.test, ,https://two.test ' }).origins).toEqual([
    'https://one.test',
    'https://two.test',
  ])
})
it('keeps catalog edits and demo accounts across repeated initialization', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'baobab-seed-'))
  const c = config({ SQLITE_PATH: join(dir, 'seed.sqlite') })
  try {
    const first = await initialize(c)
    try {
      const [row] = await first.query('SELECT body FROM plants WHERE id=?', 'coffee')
      await first.query(
        'UPDATE plants SET body=? WHERE id=?',
        JSON.stringify({ ...JSON.parse(row.body), name: 'Edited' }),
        'coffee',
      )
    } finally {
      await first.close()
    }
    const second = await initialize(c)
    try {
      expect(await second.query('SELECT id FROM users')).toHaveLength(4)
      expect(await second.query('SELECT id FROM observations')).toHaveLength(3)
      expect(await second.query('SELECT id FROM plants')).toHaveLength(4)
      expect(
        JSON.parse((await second.query('SELECT body FROM plants WHERE id=?', 'coffee'))[0].body).name,
      ).toBe('Edited')
    } finally {
      await second.close()
    }
  } finally {
    await rm(dir, { recursive: true })
  }
})
describe('SQLite HTTP API', () => {
  let dir: string, base: string, db: DB, server: Server
  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'baobab-http-'))
    const c = config({
      SEED_DEMO: 'false',
      SQLITE_PATH: join(dir, 'test.sqlite'),
      UPLOAD_DIR: join(dir, 'files'),
      MAX_UPLOAD_MB: '1',
      TEACHER_INVITE_CODE: 'staff',
      SERVE_STATIC: 'false',
    })
    const created = await createApp(c)
    db = created.db
    server = created.app.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const address = server.address()
    if (!address || typeof address === 'string') throw Error()
    base = 'http://127.0.0.1:' + address.port + '/api/'
  })
  afterAll(async () => {
    server.close()
    await once(server, 'close')
    await db.close()
    await rm(dir, { recursive: true })
  })
  function http(
    path: string,
    cookie = '',
    body?: unknown,
    method = body ? 'POST' : 'GET',
    headers: Record<string, string> = {},
  ) {
    const form = body instanceof FormData
    return fetch(base + path, {
      method,
      headers: { cookie, ...(body && !form ? { 'content-type': 'application/json' } : {}), ...headers },
      body: form ? body : JSON.stringify(body),
    })
  }
  const fields = { name: 'Тест', role: 'student', password: '123456', consentAccepted: true }
  const cookie = (r: Response) => r.headers.get('set-cookie')!.split(';')[0]
  async function register(login: string, role = 'student') {
    const r = await http('auth/register', '', { ...fields, login, role, inviteCode: 'staff' })
    expect(r.status).toBe(201)
    return cookie(r)
  }
  it('initializes SQLite and enforces CORS', async () => {
    expect((await db.query('PRAGMA journal_mode'))[0].journal_mode).toBe('wal')
    expect(await (await http('health')).json()).toEqual({
      ok: true,
      status: 'ready',
      db: 'sqlite',
      siteDemo: false,
    })
    const get = (origin: string) => http('health', '', undefined, 'GET', { origin })
    const r = await get('http://localhost:5173')
    expect(r.headers.get('access-control-allow-credentials')).toBe('true')
    expect((await get('http://localhost:51730')).status).toBe(403)
    expect((await (await http('catalog')).json()).plants).toHaveLength(4)
  })
  it('checks consent, invitation, bcrypt, JWT, logout and login', async () => {
    const data = { ...fields, email: 'test@school.test' }
    expect((await http('auth/register', '', { ...data, consentAccepted: false })).status).toBe(400)
    expect((await http('auth/register', '', { ...data, role: 'teacher' })).status).toBe(403)
    const r = await http('auth/register', '', data)
    expect(r.status).toBe(201)
    expect(r.headers.get('set-cookie')).toMatch(/baobab_token=.*HttpOnly.*SameSite=Lax/)
    expect(r.headers.get('set-cookie')).not.toContain('Secure')
    const c = cookie(r)
    const { user } = await r.json()
    expect(Object.keys(user).sort()).toEqual(['email', 'group', 'id', 'name', 'role'])
    const [{ password_hash }] = await db.query('SELECT password_hash FROM users WHERE id=?', user.id)
    expect(bcrypt.getRounds(password_hash)).toBe(10)
    expect(await bcrypt.compare(data.password, password_hash)).toBe(true)
    expect(await (await http('auth/me', c)).json()).toEqual({ user })
    const logout = await http('auth/logout', c, {})
    expect(cookie(logout)).toBe('baobab_token=')
    expect((await http('auth/me', cookie(logout))).status).toBe(401)
    expect((await http('auth/login', '', { ...data, password: 'incorrect' })).status).toBe(401)
    const login = await http('auth/login', '', data, 'POST', { 'x-forwarded-proto': 'https' })
    expect(login.status).toBe(200)
    expect(login.headers.get('set-cookie')).toContain('Secure')
  })
  it('stores one copy per digest and streams exact bytes, rejects unsafe files and paths', async () => {
    const c = await register('files')
    function send(name: string, type: string, bytes: Buffer, cookie = c) {
      const form = new FormData()
      form.set('file', new Blob([new Uint8Array(bytes)], { type }), name)
      return http('files', cookie, form)
    }
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lS8AAAAASUVORK5CYII=',
      'base64',
    )
    const pdf = Buffer.from('%PDF-1.4\n%%EOF')
    for (const [name, type, data] of [
      ['рисунок.png', 'image/png', png],
      ['notes.pdf', 'application/pdf', pdf],
    ] as const) {
      const hash = createHash('sha256').update(data).digest('hex')
      for (let i = 0; i < 2; i++) {
        const r = await send(name, type, data)
        expect(r.status).toBe(201)
        expect(await r.json()).toEqual({
          hash,
          url: '/api/files/' + hash,
          mimeType: type,
          originalName: name,
          size: data.length,
        })
      }
      const r = await http('files/' + hash)
      expect(r.headers.get('content-type')).toBe(type)
      expect(r.headers.get('x-content-type-options')).toBe('nosniff')
      expect(Buffer.from(await r.arrayBuffer())).toEqual(data)
    }
    expect(await readdir(join(dir, 'files'))).toHaveLength(2)
    expect(await db.query('SELECT hash FROM files')).toHaveLength(2)
    const t = await send('notes.md', 'text/markdown', Buffer.from('# Notes'))
    expect(t.status).toBe(201)
    const notes = await http('files/' + (await t.json()).hash)
    expect(notes.headers.get('content-type')).toBe('text/markdown')
    expect((await send('unsafe.html', 'text/html', Buffer.from('<html>'))).status).toBe(415)
    expect((await send('unsafe.svg', 'image/svg+xml', Buffer.from('<svg/>'))).status).toBe(415)
    expect(
      (await send('limit.png', 'image/png', Buffer.concat([png, Buffer.alloc(1024 ** 2 - png.length)])))
        .status,
    ).toBe(201)
    expect((await send('x.png', 'image/png', png, '')).status).toBe(401)
    for (const name of ['x.html', 'x.svg', 'x.js', 'x.exe'])
      expect((await send(name, 'image/png', png)).status).toBe(415)
    expect((await send('x.png', 'image/png', pdf)).status).toBe(415)
    expect((await send('x.png', 'image/png', Buffer.alloc(1024 ** 2 + 1))).status).toBe(413)
    expect((await http('files/..%2ftest.sqlite')).status).toBe(404)
  })
  it('includes Ivan and all his observations in the teacher roster after registration', async () => {
    const email = 'ivan.ivas@mail.ru',
      name = 'Иван Иваныч',
      group = 'БИО-102'
    const result = await http('auth/register', '', { ...fields, email, name, group })
    const { user } = await result.json(),
      student = cookie(result)
    const teacher = await register('ivan-teacher', 'teacher')
    const roster = async () => (await http('teacher/students', teacher)).json()
    const first = await roster()
    expect(first.students.find((s: { id: string }) => s.id === user.id)).toEqual({
      id: user.id,
      name,
      group,
      email,
      role: 'student',
    })
    expect((await http('teacher/changes', student)).status).toBe(403)
    const { observation } = await (await http('observations', student, { speciesId: 'picea-abies' })).json()
    const own = async () =>
      (await roster()).observations.filter((b: { owner: string }) => b.owner === user.id)
    expect(await own()).toEqual([observation])
    const path = 'observations/' + observation.id
    await http(path, student, { action: 'submit', stageId: 'seed', answers: ['0'] }, 'PATCH')
    expect((await own())[0].health).toBeLessThan(100)
    await http('teacher/' + path, teacher, { health: 88, stageId: 'shoot', event: { kind: 'hail' } }, 'PATCH')
    expect((await own())[0]).toMatchObject({ stageId: 'shoot', health: 88, event: { kind: 'hail' } })
    await http('observations', student, { speciesId: 'coffee' })
    expect(await own()).toHaveLength(2)
  })
  it('enforces roles, ownership and monotonic stage rewards', async () => {
    const a = await register('alice'),
      b = await register('bob'),
      t = await register('prof', 'teacher')
    const patch = (path: string, c: string, body: unknown) => http(path, c, body, 'PATCH')
    const { observation: o } = await (
      await http('observations', a, { speciesId: 'picea-abies', fertilizer: 999 })
    ).json()
    expect(o.fertilizer).toBe(0)
    const path = 'observations/' + o.id
    expect((await http('teacher/students', a)).status).toBe(403)
    expect((await http('catalog/plants', a, {})).status).toBe(403)
    expect((await patch('teacher/' + path, a, {})).status).toBe(403)
    expect((await patch(path, b, {})).status).toBe(403)
    expect((await (await http('observations', b)).json()).observations).toHaveLength(0)
    expect((await patch(path, a, { fertilizer: 100, done: [] })).status).toBe(400)
    const submit = () => patch(path, a, { action: 'submit', answers: ['1'], stageId: 'seed' })
    await Promise.all([submit(), submit()])
    const { observation } = await (await submit()).json()
    expect(observation.fertilizer).toBe(1)
    expect(observation.done).toEqual(['seed'])
    expect(observation.history).toHaveLength(1)
    const r = await patch('teacher/' + path, t, {
      health: 67,
      stageId: 'germination',
      event: { kind: 'hail' },
    })
    expect((await r.json()).observation).toMatchObject({ health: 67, event: { kind: 'hail' }, fertilizer: 1 })
    const p = (await (await http('catalog')).json()).plants[0]
    p.speciesId = 'custom'
    expect((await http('catalog/plants', t, p)).status).toBe(201)
    p.stages[0].image = 'https://invalid.test/x.png'
    expect((await http('catalog/plants/custom', t, p, 'PUT')).status).toBe(400)
  })
})
