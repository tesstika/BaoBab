import { afterEach, expect, it, vi } from 'vitest'

afterEach(() => vi.unstubAllGlobals())

it('imports the catalog, seeds and reloads in memory when HTTP and storage restrictions coincide', async () => {
  vi.stubGlobal('crypto', { randomUUID: undefined, getRandomValues: crypto.getRandomValues.bind(crypto) })
  const deny = () => {
    throw new DOMException('Denied', 'SecurityError')
  }
  vi.stubGlobal('localStorage', { getItem: deny, setItem: deny, removeItem: deny })
  // Import after replacing crypto so this exercises module-level lesson creation.
  const { LocalRepository } = await import('./index')
  const repo = new LocalRepository()
  const db = repo.load()
  expect(db.plants.flatMap((plant) => plant.stages)).toHaveLength(18)
  expect(repo.temporary).toBe(true)
  repo.save({ ...db, session: 'anna' })
  expect(repo.load().session).toBe('anna')
  expect(repo.reset().session).toBeUndefined()
})

it('keeps newer changes in memory when a hydrated store runs out of space', async () => {
  const { LocalRepository, seed } = await import('./index')
  const stored = JSON.stringify({ ...seed(), session: 'anna' })
  const repo = new LocalRepository({
    getItem: () => stored,
    setItem() {
      throw new DOMException('Full', 'QuotaExceededError')
    },
  })
  const db = repo.load()
  expect(db.session).toBe('anna')
  repo.save({ ...db, session: 'teacher' })
  expect(repo.load().session).toBe('teacher')
  expect(repo.temporary).toBe(true)
})

it('keeps new local student books when a teacher switches roles from a stale tab', async () => {
  const { LocalRepository } = await import('./index')
  const { observe, jump, trigger } = await import('../../domain/platform')
  let raw: string | null = null
  const storage = {
    getItem: () => raw,
    setItem: (_: string, s: string) => {
      raw = s
    },
  }
  const repo = new LocalRepository(storage),
    teacher = new LocalRepository(storage)
  const db = repo.load()
  const user = {
    name: 'Иван Иваныч',
    email: 'ivan.ivas@mail.ru',
    group: 'БИО-102',
    id: crypto.randomUUID(),
    role: 'student' as const,
  }
  const signedIn = repo.commit(db, { users: [...db.users, user], session: user.id })
  const before = teacher.load()
  const tree = observe(db.plants[0], user.id, {
    habitat: 0,
    soil: 0,
    difficultyMode: 'forgiving',
    timeMode: 'virtual',
  })
  const planted = repo.commit(signedIn, { books: [tree, ...signedIn.books] })
  const studio = teacher.commit(before, { session: 'teacher' })
  expect(studio.books.filter((b) => b.owner === user.id)).toEqual([tree])
  const updated = { ...trigger(jump(tree, tree.stages[2].stageId), 'hail'), health: 87 }
  repo.commit(planted, { books: [updated, ...signedIn.books] })
  const latest = teacher.loadForSession('teacher')
  expect(latest.session).toBe('teacher')
  expect(latest.books.find((b) => b.owner === user.id)).toEqual(updated)
  expect(latest.users.find((u) => u.id === updated.owner)).toEqual(user)
})
it('preserves the existing password format without SubtleCrypto', async () => {
  const { passwordHash } = await import('./index')
  const native = await passwordHash('demo', 'пароль')
  vi.stubGlobal('crypto', undefined)
  expect(await passwordHash('demo', 'пароль')).toBe(native)
})
