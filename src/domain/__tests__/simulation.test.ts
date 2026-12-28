import { describe, expect, it } from 'vitest'
import { spruce, validateSpecies } from '../../content'
import { simulation, start, type Action } from '../simulation'
import type { JuryDemoState } from '../types'

const initial = start(spruce, 'sapling')
const reduce = simulation(spruce, 'sapling')
const ids = { eventId: 'storm', attemptId: 'round', now: 1000 }
const hail = { type: 'hail', ...ids } as const
const submit = { type: 'submit', ...ids } as const
const apply = (state: JuryDemoState, ...actions: Action[]) => actions.reduce(reduce, state)
const storm = reduce(initial, hail)
const chosen = reduce(storm, { type: 'choose', ...ids, choice: 1 })
const deadline = storm.observation.event!.deadline
const reload = (s: JuryDemoState): JuryDemoState => JSON.parse(JSON.stringify(s))

describe('содержание', () => {
  it('публикует шесть этапов', () => expect(spruce.stages).toHaveLength(6))
  it('отклоняет повторы и недоступные ответы', () => {
    const bad = structuredClone(spruce)
    bad.stages[0].hail.correct = 3
    expect(() => validateSpecies(bad)).toThrow()
    expect(() => validateSpecies({ ...spruce, stages: [...spruce.stages, spruce.stages[0]] })).toThrow()
  })
})

describe('дедлайны и независимые режимы', () => {
  it.each([
    [false, false, 180000, 20], [true, false, 86400000, 20],
    [false, true, 180000, 5], [true, true, 86400000, 5]
  ] as const)('реальное время %s, щадящий уход %s', (real, forgiving, duration, penalty) => {
    let state = initial
    if (real) state = reduce(state, { type: 'time' })
    if (forgiving) state = reduce(state, { type: 'difficulty' })
    state = reload(apply(state, hail, { type: 'time' }))
    const end = ids.now + duration
    expect(state.observation.event?.deadline).toBe(end)
    expect(reduce(state, { type: 'tick', ...ids, now: end - 1 })).toBe(state)
    const expired = reduce(state, { ...submit, now: end })
    expect(expired.observation.health).toBe(85 - penalty)
    expect(expired.observation.history[0].outcome).toBe('expired')
    expect(apply(expired, hail, { type: 'tick', ...ids, now: end + 1 })).toBe(expired)
  })
  it('принимает ответ только до дедлайна', () => {
    expect(reduce(chosen, { ...submit, now: deadline }).observation.fertilizer).toBe(2)
    expect(reduce(chosen, { ...submit, now: deadline - 1 }).observation.fertilizer).toBe(3)
  })
})

describe('одна попытка на событие', () => {
  it('сохраняет выбор и исключает повтор выдачи после ручной правки', () => {
    const result = reduce(reload(chosen), submit)
    expect(result.observation.fertilizer).toBe(3)
    const edited = reload(result)
    edited.observation.health = 42
    expect(apply(edited, submit, hail, { ...hail, eventId: 'other' }, { ...hail, attemptId: 'other' })).toBe(edited)
    expect(edited.observation.history).toHaveLength(1)
  })
  it('не списывает баллы дважды', () => {
    const wrong = apply(storm, { type: 'choose', ...ids, choice: 0 }, submit)
    expect(wrong.observation.health).toBe(65)
    const saved = reload(wrong)
    saved.observation.health = 90
    expect(apply(saved, hail, submit)).toBe(saved)
  })
  it('отклоняет пустые, устаревшие и неверные действия', () => {
    expect(apply(storm, submit, { type: 'choose', ...ids, choice: 7 }, { type: 'jump', stageId: 'tree' },
      { type: 'difficulty' }, { type: 'fertilize' }, { ...hail, eventId: 'second' })).toBe(storm)
    expect(apply(chosen, { ...submit, attemptId: 'stale' }, { ...submit, eventId: 'stale' })).toBe(chosen)
  })
})

describe('восстановление и показ', () => {
  it('ограничивает здоровье и расход удобрений', () => {
    const weak = reload(storm)
    weak.observation.health = 1
    const lost = reduce(weak, { type: 'tick', ...ids, now: deadline })
    expect(lost.observation.health).toBe(0)
    const feed = { type: 'fertilize' } as const
    expect(apply(lost, feed, feed, feed).observation).toMatchObject({ health: 30, fertilizer: 0 })
    const healthy = reload(initial)
    healthy.observation.health = 99
    expect(apply(healthy, feed, feed).observation).toMatchObject({ health: 100, fertilizer: 1 })
  })
  it('снимает угрозу без награды и сбрасывает весь сценарий', () => {
    const next = apply(chosen, { type: 'clear', ...ids }, { type: 'panel' }, { type: 'jump', stageId: 'mature' },
      { type: 'substrate', substrate: 'peat' })
    expect(next.observation).toMatchObject({ stageId: 'mature', health: 85, fertilizer: 2 })
    expect(next.observation.event).toBeUndefined()
    expect(apply(next, { ...hail, eventId: 'new', attemptId: 'new' }, { type: 'reset' })).toEqual(initial)
  })
})
