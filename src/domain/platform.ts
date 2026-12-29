import { conditions } from './conditions'
import type { TimeMode, DifficultyMode, EventKind, AdverseEvent, VersionedContent } from './types'
import { createId } from './id'

export const threats = {
  hail: 'Град',
  drought: 'Засуха',
  overwatering: 'Переувлажнение',
  pests: 'Вредители',
  disease: 'Болезнь',
  rot: 'Гниль',
  cultural_felling: 'Риск вырубки',
}
export const engines = {
  quiz: 'Тест',
  matching: 'Соответствие',
  grouping: 'Группировка',
  sequence: 'Последовательность',
  crossword: 'Кроссворд',
}
export type Engine = keyof typeof engines
export interface Game {
  type: Engine
  prompt: string
  items: string[]
  options: string[]
  answers: string[]
  explanation: string
}
export interface Lesson {
  stageId: string
  title: string
  theory: string
  focus: string
  image?: string
  imageName?: string
  kind: EventKind
  game: Game
  reward: number
  penalty: number
}
export interface Material {
  title: string
  type: string
  body: string
  stageId: string
}
export interface Plant extends VersionedContent {
  name: string
  latin: string
  description: string
  region: string
  lat: number
  lon: number
  habitats: string[]
  soil: string
  stages: Lesson[]
  materials: Material[]
}
export interface Settings {
  timeMode: TimeMode
  difficultyMode: DifficultyMode
  habitat: number
  soil: number
}
export interface RecordBook extends VersionedContent, Settings {
  id: string
  owner: string
  stages: Lesson[]
  stageId: string
  viewedStageId?: string
  unlocked: string[]
  progressVersion?: 2
  autoEvents?: number
  done: string[]
  health: number
  fertilizer: number
  due: number
  event?: AdverseEvent
  drafts: Record<string, string[]>
  notice: string
  history: { stageId: string; outcome: string; at: number }[]
}
export { soils } from './conditions'
export function observe(p: Plant, owner: string, settings: Settings, id = createId()): RecordBook {
  const stageId = p.stages[0].stageId
  return {
    id,
    owner,
    speciesId: p.speciesId,
    contentVersion: p.contentVersion,
    stages: p.stages,
    stageId,
    unlocked: [stageId],
    progressVersion: 2,
    done: [],
    health: 100,
    fertilizer: 0,
    drafts: {},
    history: [],
    notice: '',
    ...settings,
    due: Date.now() + interval(settings),
  }
}
export function lessons(p: Plant, r: RecordBook) {
  return r.stages.map((old) => p.stages.find((s) => s.stageId === old.stageId) ?? old)
}
export const materials = (p: Plant, id: string) => p.materials.filter((m) => !m.stageId || m.stageId === id)
const interval = (r: Settings) => (r.timeMode === 'real' ? 86400000 : 90000)
export function responseMs(r: Settings) {
  return Math.round((interval(r) * conditions(r).time) / 100)
}
export function trigger(r: RecordBook, kind: EventKind, now = Date.now()): RecordBook {
  if (r.done.includes(r.stageId)) return r
  return {
    ...r,
    notice: '',
    event: { stageId: r.stageId, kind, id: createId(), deadline: now + responseMs(r) },
  }
}
// Older saves and demo jumps could unlock every previous stage without recording completion.
function completedThrough(r: RecordBook, index: number) {
  return Array.from(
    new Set([...(r.done ?? []), ...r.stages.slice(0, Math.max(0, index)).map((s) => s.stageId)]),
  )
}
export function migrateProgress(r: RecordBook): RecordBook {
  if (r.progressVersion === 2) return r
  const done = completedThrough(
    r,
    r.stages.findIndex((s) => s.stageId === r.stageId),
  )
  return { ...r, progressVersion: 2, done, event: done.includes(r.stageId) ? undefined : r.event }
}
export function jump(r: RecordBook, id: string): RecordBook {
  const i = r.stages.findIndex((s) => s.stageId === id)
  if (i < 0) return r
  return {
    ...r,
    stageId: id,
    viewedStageId: undefined,
    done: completedThrough(r, i),
    event: undefined,
    due: Date.now() + interval(r),
    notice: '',
    unlocked: Array.from(new Set([...r.unlocked, ...r.stages.slice(0, i + 1).map((s) => s.stageId)])),
  }
}
// The task keeps its own deadline while a student inspects another plate.
// A teacher can revoke access to the preview in another tab.
export function viewedStage(r: RecordBook) {
  return r.viewedStageId && r.unlocked.includes(r.viewedStageId) ? r.viewedStageId : r.stageId
}
export function visit(r: RecordBook, id: string): RecordBook {
  if (!r.unlocked.includes(id)) return r
  if (id === r.stageId) return { ...r, viewedStageId: undefined }
  if (r.event || r.done.includes(id)) return { ...r, viewedStageId: id }
  return { ...r, stageId: id, viewedStageId: undefined, due: Date.now() + interval(r), notice: '' }
}
export function evaluate(game: Game, values: string[]) {
  return (
    game.answers.length === values.length &&
    game.answers.every((v, i) => v.trim().toUpperCase() === values[i]?.trim().toUpperCase())
  )
}
export const cost = (r: Settings, s: Lesson) => Math.max(0, s.penalty + conditions(r).damage)
export function finish(
  r: RecordBook,
  s: Lesson,
  outcome: 'success' | 'failed' | 'expired',
  now = Date.now(),
  advance = true,
): RecordBook {
  if (r.stageId !== s.stageId || r.done.includes(s.stageId)) return r
  if (r.event && now >= r.event.deadline) outcome = 'expired'
  const ok = outcome === 'success',
    first = ok && advance && (!r.event || r.event.kind === s.kind)
  const next = r.stages[r.stages.findIndex((t) => t.stageId === s.stageId) + 1]
  const gained = first ? s.reward : 0,
    lost = ok ? 0 : Math.min(r.health, cost(r, s))
  return {
    ...r,
    event: undefined,
    due: now + interval(r),
    health: r.health - lost,
    fertilizer: r.fertilizer + gained,
    unlocked:
      first && next && !r.unlocked.includes(next.stageId) ? [...r.unlocked, next.stageId] : r.unlocked,
    done: first ? [...r.done, s.stageId] : r.done,
    history: [...r.history, { stageId: r.stageId, outcome, at: now }],
    notice: ok
      ? first
        ? 'Этап пройден. Удобрения +' + gained
        : 'Угроза устранена.'
      : (outcome === 'expired' ? 'Время истекло. ' : 'Попробуйте ещё раз. ') + 'Здоровье −' + lost,
  }
}
export function tick(r: RecordBook, s: Lesson, now: number) {
  if (s.stageId !== r.stageId) return r
  if (r.event) return now >= r.event.deadline ? finish(r, s, 'expired', now) : r
  if (now < r.due || r.done.includes(s.stageId)) return r
  // A repeatable four-event rotation keeps the lesson and both environmental risks in play.
  const { primary, secondary } = conditions(r)
  const sequence = [primary, secondary, primary, s.kind]
  const count = r.autoEvents ?? 0
  return { ...trigger(r, sequence[count % sequence.length], now), autoEvents: count + 1 }
}
export function feed(r: RecordBook) {
  if (!r.fertilizer || r.health >= 100 || r.event) return r
  return {
    ...r,
    health: Math.min(100, r.health + conditions(r).recovery),
    fertilizer: r.fertilizer - 1,
    notice: 'Удобрение внесено. Растение восстанавливается.',
  }
}
