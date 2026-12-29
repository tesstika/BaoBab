import { randomUUID } from 'node:crypto'
import type { Router, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import bcrypt from 'bcryptjs'
import { userFields, type DB } from './db'
import type { Config } from './config'
import type { User } from '../src/services/storage'
import { authenticated, check, nonempty } from './http'

const token = 'baobab_token'
export function auth(api: Router, db: DB, c: Config, changed: () => void) {
  const cookie = (req: Request) => ({
    httpOnly: true,
    sameSite: 'lax' as const,
    path: '/',
    secure: c.secure ?? (req.secure || req.get('x-forwarded-proto') === 'https'),
  })
  function login(req: Request, res: Response, user: User, status = 200) {
    const jwtToken = jwt.sign({ role: user.role }, c.secret, { subject: user.id, expiresIn: '7d' })
    res
      .cookie(token, jwtToken, { ...cookie(req), maxAge: 604800000 })
      .status(status)
      .json({ user })
  }
  api.use(async (req, res, next) => {
    res.set('Cache-Control', 'no-store')
    if (!req.cookies[token]) return next()
    let id
    try {
      const claims = jwt.verify(req.cookies[token], c.secret, { algorithms: ['HS256'] })
      if (typeof claims !== 'string') id = claims.sub
    } catch {
      /* Anonymous or expired session */
    }
    if (id) [res.locals.user] = await db.query<User>('SELECT ' + userFields + ' FROM users WHERE id=?', id)
    next()
  })
  api.get('/health', async (_, res) => {
    await db.query('SELECT 1')
    res
      .set('X-BaoBab-Session', res.locals.user ? '1' : '0')
      .json({ ok: true, db: c.client, status: 'ready', siteDemo: c.siteDemo })
  })
  function credentials(req: Request) {
    const { email, login, password } = req.body ?? {}
    const key = email ?? login
    check(
      nonempty(key, 254) && /^(?:[\p{L}\p{N}_.+-]+|[^\s@]+@[^\s@]+\.[^\s@]+)$/u.test(key.trim()),
      400,
      'Проверьте почту или логин.',
    )
    check(
      typeof password === 'string' && Buffer.byteLength(password) <= 72,
      400,
      'Пароль должен занимать до 72 байт.',
    )
    return { email: key.trim().toLowerCase(), password }
  }
  api.post('/auth/register', async (req, res) => {
    const { email, password } = credentials(req)
    const { name, role, group = '', consentAccepted, inviteCode } = req.body
    check(
      nonempty(name, 100) &&
        ['teacher', 'student'].includes(role) &&
        typeof group === 'string' &&
        group.length <= 100 &&
        !group.includes('\0') &&
        [...password].length >= 6 &&
        consentAccepted === true,
    )
    check(role !== 'teacher' || !c.invite || inviteCode === c.invite, 403, 'Неверный код преподавателя.')
    const [user] = await db.query<User>(
      'INSERT INTO users VALUES(?,?,?,?,?,?,?) ON CONFLICT(email) DO NOTHING RETURNING ' + userFields,
      randomUUID(),
      name.trim(),
      email,
      group.trim(),
      role,
      await bcrypt.hash(password, 10),
      new Date().toISOString(),
    )
    check(user, 409, 'Этот адрес уже зарегистрирован.')
    if (user.role === 'student') changed()
    login(req, res, user, 201)
  })
  api.post('/auth/login', async (req, res) => {
    const { email, password } = credentials(req)
    const [row] = await db.query<User & { password_hash: string }>(
      'SELECT ' + userFields + ',password_hash FROM users WHERE email=?',
      email,
    )
    check(row && (await bcrypt.compare(password, row.password_hash)), 401, 'Проверьте почту и пароль.')
    const { password_hash, ...user } = row
    login(req, res, user)
  })
  api.get('/auth/me', authenticated, (_, res) => {
    res.json({ user: res.locals.user })
  })
  api.post('/auth/logout', (req, res) => {
    res.clearCookie(token, cookie(req)).json({ ok: true })
  })
}
