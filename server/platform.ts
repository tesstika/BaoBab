import type { Router } from 'express'
import { games } from '../src/content/catalog'
import {
  engines,
  threats,
  observe,
  evaluate,
  feed,
  finish,
  jump,
  lessons,
  soils,
  tick,
  trigger,
  visit,
  type Plant,
  type RecordBook,
} from '../src/domain/platform'
import type { User } from '../src/services/storage'
import { userFields, type DB } from './db'
import { authenticated, teacher, check, nonempty } from './http'

function id(value: unknown) {
  return nonempty(value, 100) && /^[a-zA-Z0-9_-]+$/.test(value) && !(value in Object.prototype)
}
function points(n: number) {
  return Number.isInteger(n) && n >= 0 && n <= 100
}
function strings(a: string[]) {
  return Array.isArray(a) && a.every((s) => nonempty(s))
}
async function validate(p: Plant, db: DB) {
  check(id(p?.speciesId) && strings([p.name, p.latin, p.region, p.description, p.soil, p.contentVersion]))
  check(Number.isFinite(p.lat) && Math.abs(p.lat) <= 90 && Number.isFinite(p.lon) && Math.abs(p.lon) <= 180)
  check(
    strings(p.habitats) &&
      p.habitats.length === 3 &&
      Array.isArray(p.stages) &&
      p.stages.length &&
      p.stages.length <= 32 &&
      Array.isArray(p.materials),
  )
  const ids = new Set<string>()
  async function attachment(url: string, image: boolean) {
    check(nonempty(url) && /^\/api\/files\/[a-f0-9]{64}$/.test(url))
    const [row] = await db.query('SELECT mime_type FROM files WHERE hash=?', url.slice('/api/files/'.length))
    check(row && (!image || row.mime_type.startsWith('image/')))
  }
  for (const s of p.stages) {
    check(
      id(s?.stageId) &&
        !ids.has(s.stageId) &&
        strings([s.title, s.theory, s.focus, s.kind]) &&
        Object.hasOwn(threats, s.kind) &&
        points(s.reward) &&
        points(s.penalty),
    )
    ids.add(s.stageId)
    if (s.image !== undefined) await attachment(s.image, true)
    check(s.imageName === undefined || nonempty(s.imageName))
    const g = s.game
    check(
      nonempty(g?.prompt) &&
        nonempty(g.type) &&
        Object.hasOwn(engines, g.type) &&
        typeof g.explanation === 'string' &&
        strings(g.items) &&
        strings(g.options) &&
        strings(g.answers) &&
        g.answers.length > 0,
    )
    check(g.answers.length === (g.type === 'quiz' ? 1 : g.items.length))
    if (g.type === 'crossword') check(g.answers.length === 3)
    else
      check(
        g.answers.every(
          (v) => /^\d+$/.test(v) && Number(v) < (g.type === 'sequence' ? g.items : g.options).length,
        ),
      )
  }
  for (const m of p.materials) {
    check(
      nonempty(m?.title) &&
        nonempty(m.type) &&
        nonempty(m.body) &&
        (!m.stageId || ids.has(m.stageId)) &&
        typeof m.stageId === 'string',
    )
    check(!m.body.startsWith('data:'))
    if (m.body.startsWith('/api/')) await attachment(m.body, m.type === 'Иллюстрация / схема')
  }
}

type Change = Partial<RecordBook> & { action?: string; answers?: string[]; target?: string }
function studentChange(b: RecordBook, p: Plant, input: Change) {
  const s = lessons(p, b).find((s) => s.stageId === b.stageId)!
  if (input.action === 'tick') return tick(b, s, Date.now())
  if (input.action === 'feed') return feed(b)
  if (input.action === 'visit') {
    check(input.target && b.unlocked.includes(input.target))
    return visit(b, input.target)
  }
  check(input.action === 'submit' && input.stageId === b.stageId)
  if (b.done.includes(b.stageId)) return b
  const extra = b.event && b.event.kind !== s.kind
  const game = extra ? games[b.event!.kind] : s.game
  const answers = input.answers
  check(
    answers &&
      strings(answers) &&
      answers.length === game.answers.length &&
      answers.every((v) => v.length <= 256),
  )
  const drafts = { ...b.drafts, [s.stageId + ':' + JSON.stringify(game)]: answers }
  return finish({ ...b, drafts }, s, evaluate(game, answers) ? 'success' : 'failed', Date.now(), !extra)
}
function teacherChange(b: RecordBook, input: Change) {
  const has = (id: string) => b.stages.some((s) => s.stageId === id)
  const { stageId = b.stageId, health = b.health } = input
  check(has(stageId) && points(health))
  const next = stageId === b.stageId ? { ...b } : jump(b, stageId)
  const { unlocked = next.unlocked } = input
  check(Array.isArray(unlocked) && unlocked.includes(stageId) && unlocked.every(has))
  next.health = health
  next.unlocked = [...new Set(unlocked)]
  if (next.viewedStageId && !unlocked.includes(next.viewedStageId)) delete next.viewedStageId
  if (input.event === null) return { ...next, event: undefined, due: jump(next, stageId).due }
  if (input.event !== undefined) {
    check(
      nonempty(input.event?.kind) && Object.hasOwn(threats, input.event.kind) && !next.done.includes(stageId),
    )
    if (input.event.id !== next.event?.id || input.event.kind !== next.event?.kind)
      return trigger(next, input.event.kind)
  }
  return next
}
export function platform(api: Router, db: DB, changed: () => void) {
  async function plant(id: string) {
    const [row] = await db.query('SELECT body FROM plants WHERE id=?', id)
    check(row, 404)
    return JSON.parse(row.body) as Plant
  }
  api.get('/catalog', async (_, res) => {
    const rows = await db.query('SELECT body FROM plants ORDER BY position,id')
    res.json({ plants: rows.map((r) => JSON.parse(r.body)) })
  })
  api.post('/catalog/plants', teacher, async (req, res) => {
    const p = req.body
    await validate(p, db)
    const rows = await db.query(
      'INSERT INTO plants VALUES(?,(SELECT COUNT(*) FROM plants),?) ON CONFLICT DO NOTHING RETURNING id',
      p.speciesId,
      JSON.stringify(p),
    )
    check(rows.length, 409)
    res.status(201).json({ plant: p })
  })
  api.put('/catalog/plants/:id', teacher, async (req, res) => {
    const p = req.body
    await validate(p, db)
    check(p.speciesId === req.params.id)
    check(
      (await db.query('UPDATE plants SET body=? WHERE id=? RETURNING id', JSON.stringify(p), p.speciesId))
        .length,
      404,
    )
    res.json({ plant: p })
  })
  async function observations(owner?: string) {
    const filter = owner ? 'owner=?' : 'owner IN (SELECT id FROM users WHERE role=?)'
    const rows = await db.query(
      'SELECT body FROM observations WHERE ' + filter + ' ORDER BY created_at DESC,id',
      owner ?? 'student',
    )
    return rows.map((r) => JSON.parse(r.body))
  }
  api.get('/teacher/students', teacher, async (_, res) => {
    const students = await db.query<User>(
      'SELECT ' + userFields + ' FROM users WHERE role=? ORDER BY group_name,name',
      'student',
    )
    res.json({
      students,
      groups: [...new Set(students.map((u) => u.group))],
      observations: await observations(),
    })
  })
  api.get('/observations', authenticated, async (_, res) => {
    res.json({ observations: await observations(res.locals.user.id) })
  })
  api.post('/observations', authenticated, async (req, res) => {
    const {
      speciesId,
      id: bookId,
      timeMode = 'virtual',
      difficultyMode = 'forgiving',
      habitat = 0,
      soil = 0,
    } = req.body ?? {}
    check(id(speciesId) && (bookId === undefined || id(bookId)))
    const p = await plant(speciesId)
    check(
      ['real', 'virtual'].includes(timeMode) &&
        ['realistic', 'forgiving'].includes(difficultyMode) &&
        Number.isInteger(habitat) &&
        p.habitats[habitat] &&
        Number.isInteger(soil) &&
        soils(p)[soil],
    )
    const b = observe(p, res.locals.user.id, { timeMode, difficultyMode, habitat, soil }, bookId)
    check(
      (
        await db.query(
          'INSERT INTO observations(id,owner,body) VALUES(?,?,?) ON CONFLICT DO NOTHING RETURNING id',
          b.id,
          b.owner,
          JSON.stringify(b),
        )
      ).length,
      409,
    )
    if (res.locals.user.role === 'student') changed()
    res.status(201).json({ observation: b })
  })
  for (const admin of [false, true]) {
    api.patch(
      admin ? '/teacher/observations/:id' : '/observations/:id',
      admin ? teacher : authenticated,
      async (req, res) => {
        const [row] = await db.query<{ body: string; owner: string; revision: number }>(
          'SELECT body,owner,revision FROM observations WHERE id=?',
          String(req.params.id),
        )
        check(row, 404)
        if (admin)
          check(
            (await db.query('SELECT id FROM users WHERE id=? AND role=?', row.owner, 'student')).length,
            403,
          )
        else check(row.owner === res.locals.user.id, 403)
        check(req.body && typeof req.body === 'object')
        const b: RecordBook = JSON.parse(row.body)
        const next = admin ? teacherChange(b, req.body) : studentChange(b, await plant(b.speciesId), req.body)
        // Compare-and-swap also protects concurrent PostgreSQL requests across processes.
        if (next !== b)
          check(
            (
              await db.query(
                'UPDATE observations SET body=?, revision=revision+1 WHERE id=? AND revision=? RETURNING id',
                JSON.stringify(next),
                b.id,
                row.revision,
              )
            ).length,
            409,
            'Наблюдение изменилось. Обновите страницу.',
          )
        if (next !== b && (admin || res.locals.user.role === 'student')) changed()
        res.json({ observation: next })
      },
    )
  }
}
