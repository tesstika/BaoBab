import { plants } from '../../content/catalog'
import { jump, observe, type Plant, type RecordBook } from '../../domain/platform'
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
  const key = await crypto.subtle.importKey('raw', bytes.encode(password), 'PBKDF2', false, ['deriveBits'])
  return Array.from(
    new Uint8Array(
      await crypto.subtle.deriveBits(
        { name: 'PBKDF2', hash: 'SHA-256', salt: bytes.encode(id), iterations: 600000 },
        key,
        256,
      ),
    ),
  ).join('.')
}
export interface PlatformRepository {
  load(): Database
  save(db: Database): void
  reset(): Database
}
export class LocalRepository implements PlatformRepository {
  readonly key = 'baobab:platform:v1'
  constructor(private storage: Pick<Storage, 'getItem' | 'setItem'>) {}
  load() {
    const raw = this.storage.getItem(this.key)
    if (!raw) return this.reset()
    const db = JSON.parse(raw)
    if (db.schema !== 1) throw Error('Неизвестный формат архива')
    return db as Database
  }
  save(db: Database) {
    this.storage.setItem(this.key, JSON.stringify(db))
  }
  reset() {
    const db = seed()
    this.save(db)
    return db
  }
}
export type App = {
  db: Database
  user: User
  go: (path: string) => void
  save: (update: Partial<Database>, path?: string) => boolean
  update: (book: RecordBook, path?: string) => boolean
}
