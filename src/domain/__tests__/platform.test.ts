import { expect, it } from 'vitest'
import { games, plants } from '../../content/catalog'
import { LocalRepository, guard, demos, seed } from '../../services/storage'
import { evaluate, feed, finish, jump, lessons, materials, tick, trigger, visit } from '../platform'

function repository() {
  let data = ''
  return new LocalRepository({
    getItem: () => data,
    setItem: (_, s) => {
      data = s
    },
  })
}
it('guards student, teacher and guest routes', () => {
  expect(guard('/teacher', demos[0])).toBe('/catalog')
  expect(guard('/teacher', demos[3])).toBe('/teacher')
  expect(guard('/my-plants')).toBe('/auth')
})
it('round trips the session, a live event and incomplete game and fully resets the scenario', () => {
  const repo = repository(),
    db = repo.load()
  db.session = 'anna'
  db.books[0] = trigger({ ...db.books[0], drafts: { sapling: ['1'] } }, 'hail')
  repo.save(db)
  expect(repo.load()).toEqual(db)
  repo.reset()
  expect(repo.load()).toEqual(seed())
})
it('preserves stage order and pinned content when a teacher revises lessons and adds materials', () => {
  const repo = repository(),
    db = repo.load()
  const p = structuredClone(db.plants[0])
  p.contentVersion = '2'
  p.stages[3].theory = 'Новая теория'
  p.stages.pop()
  p.materials.push({ stageId: 'sapling', title: 'Схема', body: 'Корни', type: 'Конспект / текст' })
  db.plants[0] = p
  db.books[0].health = 57
  repo.save(db)
  const {
    books: [r],
    plants: [updated],
  } = repo.load()
  expect(r.health).toBe(57)
  expect(r.contentVersion).not.toBe(updated.contentVersion)
  expect(lessons(updated, r)).toHaveLength(6)
  expect(lessons(updated, r)[3].theory).toBe('Новая теория')
  expect(materials(updated, r.stageId).at(-1)?.body).toBe('Корни')
  expect(materials(updated, 'tree')).toHaveLength(1)
})
for (const [kind, g] of Object.entries(games))
  it('evaluates ' + g.type + ' for ' + kind, () => {
    expect(evaluate(g, g.answers)).toBe(true)
    expect(evaluate(g, [])).toBe(false)
    expect(
      evaluate(
        g,
        g.answers.map(() => 'x'),
      ),
    ).toBe(false)
  })
it('settles once, unlocks a stage and caps recovery', () => {
  const r = seed().books[0],
    s = plants[0].stages[3]
  const result = finish(r, s, 'success')
  expect(result.unlocked).toContain('tree')
  expect(result.fertilizer).toBe(3)
  expect(finish(result, s, 'success')).toBe(result)
  expect(feed(result).health).toBe(100)
  expect(feed(feed(result)).fertilizer).toBe(2)
  expect(jump(result, 'unknown')).toBe(result)
})
it('distinguishes real and virtual deadlines, scales damage, expires once', () => {
  const r = seed().books[0],
    s = plants[0].stages[3]
  const active = tick(r, s, 1000)
  expect(active.event?.deadline).toBe(91000)
  const expired = tick(active, s, 91000)
  expect(expired.health).toBe(75)
  expect(tick(expired, s, 91000)).toBe(expired)
  const strict = trigger({ ...r, timeMode: 'real', difficultyMode: 'realistic', soil: 2 }, 'rot', 1000)
  expect(strict.event?.deadline).toBe(1000 + 86400000 * 0.8)
  expect(finish(strict, s, 'failed', 1001).health).toBe(68)
})

it('keeps individually locked stages closed on student navigation', () => {
  const r = { ...seed().books[0], unlocked: ['sapling', 'seed'] }
  expect(visit(r, 'shoot')).toBe(r)
  expect(visit(visit(r, 'seed'), 'sapling').unlocked).toEqual(r.unlocked)
})
