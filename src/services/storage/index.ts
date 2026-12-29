import { plants } from '../../content/catalog'
import { jump, migrateProgress, observe, type Plant, type RecordBook } from '../../domain/platform'
export interface User {
  id: string
  name: string
  email: string
  group: string
  role: 'student' | 'teacher'
  hash?: string
}
export interface Database {
  schema: 1
  users: User[]
  session?: string
  plants: Plant[]
  books: RecordBook[]
}
export const groups = ['БИО-101', 'БИО-102']
export const demos: User[] = ['Анна Иванова', 'Павел Смирнов', 'Мария Волкова', 'Елена Соколова'].map(
  (name, i) => {
    const id = ['anna', 'pavel', 'maria', 'teacher'][i]
    return {
      id,
      name,
      email: id + '@baobab.edu',
      group: i === 3 ? '' : groups[Number(i === 2)],
      role: i === 3 ? 'teacher' : 'student',
    }
  },
)
export function seed(): Database {
  const books = demos.slice(0, 3).map(({ id }, i) => {
    const book = observe(
      plants[0],
      id,
      { timeMode: 'virtual', difficultyMode: 'forgiving', habitat: 0, soil: 0 },
      id + '-spruce',
    )
    return { ...jump(book, plants[0].stages[3 - i].stageId), health: 85, fertilizer: 2, due: 0 }
  })
  return structuredClone({ schema: 1, users: demos, plants, books })
}
export function guard(path: string, user?: User) {
  if (path === '/' || path === '/auth') return path
  if (!user) return '/auth'
  if (path.startsWith('/teacher') && user.role !== 'teacher') return '/catalog'
  return path
}
export async function passwordHash(id: string, password: string) {
  const bytes = new TextEncoder()
  const salt = bytes.encode(id),
    input = bytes.encode(password),
    iterations = 600000
  try {
    const subtle = globalThis.crypto?.subtle
    if (subtle) {
      const key = await subtle.importKey('raw', input, 'PBKDF2', false, ['deriveBits'])
      const bits = await subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256)
      return new Uint8Array(bits).join('.')
    }
  } catch {
    // Some privacy settings expose Web Crypto but deny the operation.
  }
  const [{ pbkdf2Async }, { sha256 }] = await Promise.all([
    import('@noble/hashes/pbkdf2.js'),
    import('@noble/hashes/sha2.js'),
  ])
  return (await pbkdf2Async(sha256, input, salt, { c: iterations, dkLen: 32 })).join('.')
}
export interface PlatformRepository {
  load(): Database
  save(db: Database): void
  reset(): Database
}
export class LocalRepository implements PlatformRepository {
  readonly key = 'baobab:platform:v1'
  private snapshot: string | null = null
  temporary = false
  constructor(private storage?: Pick<Storage, 'getItem' | 'setItem'>) {}
  load() {
    if (!this.temporary) {
      try {
        this.snapshot = (this.storage ?? globalThis.localStorage).getItem(this.key)
      } catch {
        this.temporary = true
      }
    }
    const raw = this.snapshot
    if (!raw) return this.reset()
    const db = JSON.parse(raw)
    if (db.schema !== 1) throw Error('Неизвестный формат архива')
    const books = (db as Database).books
    if (books.some((b) => b.progressVersion !== 2)) {
      db.books = books.map(migrateProgress)
      this.save(db)
    }
    return db as Database
  }
  // Tabs share records, but a teacher signing in must not switch the student in another tab.
  loadInTab() {
    let session: string | null = null
    try {
      session = globalThis.sessionStorage?.getItem(this.key) ?? null
    } catch {
      /* Storage is optional. */
    }
    return session === null ? this.load() : this.loadForSession(session)
  }
  loadForSession(session?: string) {
    const latest = this.load()
    return { ...latest, session: latest.users.some((u) => u.id === session) ? session : undefined }
  }
  commit(current: Database, patch: Partial<Database>) {
    const latest = this.loadForSession(current.session)
    if ('session' in patch) latest.session = patch.session
    // Merge only changed records. A role switch must never write an old copy of the books.
    function merge<T>(stored: T[], before: T[], after: T[], key: (item: T) => string) {
      const original = new Map(before.map((item) => [key(item), item]))
      const edits = new Map(
        after.filter((item) => item !== original.get(key(item))).map((item) => [key(item), item]),
      )
      const existing = new Set(stored.map(key))
      const added = after.filter((item) => !existing.has(key(item)) && !original.has(key(item)))
      return { added, updated: stored.map((item) => edits.get(key(item)) ?? item) }
    }
    if (patch.books) {
      const { added, updated } = merge(latest.books, current.books, patch.books, (b) => b.id)
      latest.books = [...added, ...updated]
    }
    if (patch.plants) {
      const { added, updated } = merge(latest.plants, current.plants, patch.plants, (p) => p.speciesId)
      latest.plants = [...updated, ...added]
    }
    if (patch.users) {
      const { added, updated } = merge(latest.users, current.users, patch.users, (u) => u.id)
      latest.users = [...updated, ...added]
    }
    this.save(latest)
    return latest
  }
  save(db: Database) {
    this.snapshot = JSON.stringify(db)
    try {
      if (db.session) globalThis.sessionStorage?.setItem(this.key, db.session)
      else globalThis.sessionStorage?.removeItem(this.key)
    } catch {
      /* Keep the in-memory session. */
    }
    // Never rehydrate stale disk state over changes made after a denied write.
    if (this.temporary) return
    try {
      const storage = this.storage ?? globalThis.localStorage
      storage.setItem(this.key, this.snapshot)
    } catch {
      this.temporary = true
    }
  }
  reset() {
    const db = seed()
    this.save(db)
    return db
  }
}
export type App = {
  online: boolean
  siteDemo: boolean
  authenticate: (register: boolean, fields: object) => Promise<void>
  db: Database
  user: User
  go: (path: string) => void
  save: (
    update: Partial<Database>,
    path?: string,
    action?: import('./apiRepository').Action,
  ) => Promise<boolean>
  update: (book: RecordBook, action?: import('./apiRepository').Action) => Promise<boolean>
}
