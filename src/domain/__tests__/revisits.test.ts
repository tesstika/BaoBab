import { expect, it } from 'vitest'
import { plants } from '../../content/catalog'
import { seed, LocalRepository } from '../../services/storage'
import { conditions, soils } from '../conditions'
import { cost, feed, finish, jump, observe, responseMs, tick, trigger, visit, viewedStage } from '../platform'

it('lets every seeded student browse unlocked plates during the immediate threat and return to the same task', () => {
  for (const book of seed().books) {
    const stage = book.stages.find((s) => s.stageId === book.stageId)!
    const active = tick(book, stage, 1000)
    expect(active.event?.stageId).toBe(stage.stageId)
    if (book.owner === 'anna') expect(book.unlocked).toEqual(['seed', 'germination', 'shoot', 'sapling'])
    let b = active
    for (const id of book.unlocked) {
      b = visit(b, id)
      expect(viewedStage(b)).toBe(id)
      expect(b.stageId).toBe(stage.stageId)
      expect(b.event).toEqual(active.event)
      expect(b.fertilizer).toBe(2)
      if (id !== b.stageId) {
        expect(b.done).toContain(id)
        const preview = b.stages.find((s) => s.stageId === id)!
        expect(finish(b, preview, 'success', 1500)).toBe(b)
        expect(tick(b, preview, Infinity)).toBe(b)
      }
    }
    expect(b).toEqual(active)
    const preview = visit(b, book.unlocked[0])
    const expired = tick(preview, stage, active.event!.deadline)
    expect(expired.health).toBe(active.health - cost(active, stage))
    expect(expired.history.at(-1)?.stageId).toBe(stage.stageId)
    expect(expired.event).toBeUndefined()
    expect(viewedStage(expired)).toBe(book.unlocked[0])
    expect(viewedStage({ ...preview, unlocked: [stage.stageId] })).toBe(stage.stageId)
  }
})

it('keeps new observations on the live task through revisits, reload and a teacher jump', () => {
  const p = plants[1]
  const seedling = observe(p, 'anna', {
    habitat: 0,
    soil: 3,
    difficultyMode: 'forgiving',
    timeMode: 'virtual',
  })
  const earned = finish(seedling, p.stages[0], 'success')
  const active = visit(earned, p.stages[1].stageId)
  const preview = visit(active, p.stages[0].stageId)
  expect(preview.due).toBe(active.due)
  expect(viewedStage(preview)).toBe(p.stages[0].stageId)
  const back = visit(JSON.parse(JSON.stringify(preview)), active.stageId)
  expect(back).toEqual(active)
  expect(viewedStage(jump(preview, p.stages[2].stageId))).toBe(p.stages[2].stageId)
})

it('migrates historical stages once, preserving rewards, later completions and teacher locks', () => {
  const db = seed(),
    b = db.books[0]
  delete b.progressVersion
  b.done = ['tree']
  b.unlocked = ['seed', 'shoot', 'sapling', 'tree']
  let raw = JSON.stringify(db)
  const repo = new LocalRepository({
    getItem: () => raw,
    setItem: (_, s) => {
      raw = s
    },
  })
  const restored = repo.load().books[0]
  expect(restored.done).toEqual(['tree', 'seed', 'germination', 'shoot'])
  expect(restored.fertilizer).toBe(b.fertilizer)
  expect(visit(restored, 'germination')).toBe(restored)
  expect(JSON.parse(raw).books[0].progressVersion).toBe(2)
  expect(repo.load().books[0]).toEqual(restored)
})
it('never pays for a replay, including a forced event or an old book with no done field', () => {
  const db = seed()
  Reflect.deleteProperty(db.books[0], 'done')
  Reflect.deleteProperty(db.books[0], 'progressVersion')
  const book = new LocalRepository({ getItem: () => JSON.stringify(db), setItem: () => {} }).load().books[0]
  const s = book.stages[1]
  const replay = visit(book, s.stageId)
  expect(viewedStage(replay)).toBe(s.stageId)
  expect(trigger(replay, s.kind).event?.stageId).toBe(book.stageId)
  const completed = jump(replay, s.stageId)
  expect(trigger(completed, s.kind)).toBe(completed)
  expect(tick(replay, s, Infinity)).toBe(replay)
  for (const kind of [undefined, s.kind]) {
    const r = {
      ...completed,
      event: kind ? { kind, id: 'forced', stageId: s.stageId, deadline: 500 } : undefined,
    }
    expect(finish(r, s, 'success', 1)).toBe(r)
    expect(finish(r, s, 'success', 1).fertilizer).toBe(book.fertilizer)
  }
})
it('records exactly one reward per observation and stage, even after jumping away and back', () => {
  const b = seed().books[0],
    s = b.stages[3]
  const once = finish(b, s, 'success')
  expect(once.fertilizer).toBe(b.fertilizer + s.reward)
  const back = visit(visit(once, b.stages[4].stageId), s.stageId)
  expect(finish(back, s, 'success')).toBe(back)
  expect(finish(jump(back, s.stageId), s, 'success').fertilizer).toBe(once.fertilizer)
  expect(jump(b, b.stages[5].stageId).done).toEqual(b.stages.slice(0, 5).map((v) => v.stageId))
})
it('applies the same displayed deadlines, damage and recovery to all 72 growing combinations', () => {
  for (const p of plants) {
    const specs = new Set()
    for (let habitat = 0; habitat < 3; habitat++)
      for (let soil = 0; soil < soils(p).length; soil++) {
        const b = observe(p, 'anna', { habitat, soil, difficultyMode: 'forgiving', timeMode: 'virtual' })
        const c = conditions(b),
          s = p.stages[0]
        specs.add([c.time, c.damage, c.recovery].join('/'))
        const active = tick(b, s, b.due)
        expect(active.event?.kind).toBe(c.primary)
        expect(active.event?.deadline).toBe(b.due + responseMs(b))
        expect(responseMs({ ...b, timeMode: 'real' })).toBe(c.time * 864000)
        const hp = 100 - cost(b, s)
        expect(tick(active, s, active.event!.deadline).health).toBe(hp)
        expect(finish(active, s, 'failed', b.due + 1).health).toBe(hp)
        expect(feed({ ...b, health: 25, fertilizer: 1 }).health).toBe(25 + c.recovery)
      }
    expect(specs.size).toBe(18)
  }
})
it('biases risks by species and medium while preserving the original lesson', () => {
  const b = seed().books[0]
  expect(conditions(b).primary).toBe('hail')
  expect(conditions({ ...b, speciesId: 'baobab' }).primary).toBe('drought')
  expect(conditions({ ...b, habitat: 1 }).primary).toBe('pests')
  expect(conditions({ ...b, soil: 1 }).primary).toBe('rot')
  const start = { ...b, habitat: 2, soil: 3 }
  const stage = b.stages[3]
  expect(conditions(start).tier).toBe('рискованно')
  const active = tick(start, stage, 5)
  expect(active.event?.kind).toBe('drought')
  const settled = finish(active, stage, 'success', 6)
  expect(settled.fertilizer).toBe(b.fertilizer)
  expect(settled.done).toEqual(b.done)
  expect(tick(settled, stage, settled.due).event?.kind).toBe('disease')
})
