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

it('preserves the existing password format without SubtleCrypto', async () => {
  const { passwordHash } = await import('./index')
  const native = await passwordHash('demo', 'пароль')
  vi.stubGlobal('crypto', undefined)
  expect(await passwordHash('demo', 'пароль')).toBe(native)
})
