import type { Database, User } from './index'
import type { Plant, RecordBook } from '../../domain/platform'

export async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const form = body instanceof FormData
  const response = await fetch('/api/' + path, {
    method,
    credentials: 'include',
    headers: body && !form ? { 'Content-Type': 'application/json' } : {},
    body: form ? body : JSON.stringify(body),
  })
  const data = await response.json()
  if (!response.ok) throw Error(data.error || 'Ошибка сервера.')
  return data
}
export type Action =
  | { action: 'submit'; answers: string[]; stageId: string }
  | { action: 'visit'; target: string }
  | { action: 'feed' | 'tick' | 'draft' }

declare const __SITE_DEMO__: boolean
export async function connect(jury: boolean) {
  const offline = { db: null, siteDemo: __SITE_DEMO__ }
  let response: Response, health
  try {
    response = await fetch('/api/health', { credentials: 'include', signal: AbortSignal.timeout(3000) })
    health = await response.json()
    if (!response.ok || !health?.ok) return offline
  } catch {
    return offline
  }
  const siteDemo = health.siteDemo === true
  if (jury && siteDemo) return { db: null, siteDemo }
  const session = response.headers.get('X-BaoBab-Session') === '1'
  return { siteDemo, db: await load(session ? (await request<{ user: User }>('auth/me')).user : undefined) }
}
export async function authenticate(register: boolean, fields: object) {
  return load((await request<{ user: User }>(register ? 'auth/register' : 'auth/login', 'POST', fields)).user)
}
async function load(user?: User): Promise<Database> {
  const { plants } = await request<{ plants: Plant[] }>('catalog')
  const db: Database = { schema: 1, plants, users: user ? [user] : [], session: user?.id, books: [] }
  if (user) {
    db.books = (await request<{ observations: RecordBook[] }>('observations')).observations
    if (user.role === 'teacher') return withStudents(db, await roster())
  }
  return db
}
export type Roster = { students: User[]; observations: RecordBook[] }
export function roster() {
  return request<Roster>('teacher/students')
}
export function withStudents(db: Database, { students, observations }: Roster): Database {
  return {
    ...db,
    users: [...db.users.filter((u) => u.id === db.session), ...students],
    books: [...db.books.filter((b) => b.owner === db.session), ...observations],
  }
}

export async function persist(db: Database, patch: Partial<Database>, action?: Action): Promise<Database> {
  if ('session' in patch) {
    await request('auth/logout', 'POST')
    return { ...db, session: undefined, books: [], users: [] }
  }
  for (const p of patch.plants ?? []) {
    const prev = db.plants.find((v) => v.speciesId === p.speciesId)
    if (prev === p) continue
    await request('catalog/plants' + (prev ? '/' + p.speciesId : ''), prev ? 'PUT' : 'POST', p)
  }
  if (!patch.books) return { ...db, ...patch }
  const books = patch.books.slice()
  const existing = new Map(db.books.map((book) => [book.id, book]))
  for (const [i, b] of books.entries()) {
    const prev = existing.get(b.id)
    if (prev === b) continue
    const admin = b.owner !== db.session
    const { id, speciesId, timeMode, difficultyMode, habitat, soil, health, stageId, unlocked, event } = b
    const body = !prev
      ? { id, speciesId, timeMode, difficultyMode, habitat, soil }
      : admin
        ? { health, stageId, unlocked, event: event ?? null }
        : (action ?? { action: 'tick' })
    const path = (admin ? 'teacher/' : '') + 'observations' + (prev ? '/' + id : '')
    books[i] = (await request<{ observation: RecordBook }>(path, prev ? 'PATCH' : 'POST', body)).observation
  }
  return { ...db, ...patch, books }
}
