import type { JuryDemoState, PlantObservation, Species, Substrate } from './types'

export function start(species: Species, stageId: string): JuryDemoState {
  if (!species.stages.some(stage => stage.stageId === stageId)) throw Error('Неизвестный этап')
  return {
    panelOpen: false,
    observation: {
      speciesId: species.speciesId, contentVersion: species.contentVersion, stageId,
      timeMode: 'virtual', difficultyMode: 'realistic',
      environment: { substrate: 'loam', light: 'partialShade', moisture: 'moist' },
      health: 85, damage: 0, fertilizer: 2, history: []
    }
  }
}

export type Action =
  | { type: 'panel' | 'reset' | 'fertilize' | 'time' | 'difficulty' }
  | { type: 'jump', stageId: string }
  | { type: 'substrate', substrate: Substrate }
  | { type: 'hail', eventId: string, attemptId: string, now: number }
  | { type: 'tick' | 'clear', eventId: string, now: number }
  | { type: 'choose' | 'submit', eventId: string, attemptId: string, now: number, choice?: number }

const bounded = (n: number) => Math.min(100, Math.max(0, n))

function settle(p: PlantObservation, outcome: PlantObservation['history'][number]['outcome']): PlantObservation {
  const { event, attempt, ...rest } = p
  if (!event || !attempt || p.history.some(h => h.event.id === event.id || h.attempt.id === attempt.id)) return p
  const penalty = p.difficultyMode === 'realistic' ? 20 : 5
  const health = bounded(p.health - (outcome === 'expired' || outcome === 'missed' ? penalty : 0))
  return {
    ...rest, health, damage: p.damage + p.health - health, fertilizer: p.fertilizer + Number(outcome === 'protected'),
    history: [...p.history, { event, attempt, outcome, healthDelta: health - p.health }]
  }
}

function transition(p: PlantObservation, a: Action, content: Species): PlantObservation {
  const { event, attempt } = p
  if (a.type === 'hail') {
    if (event || p.history.some(h => h.event.id === a.eventId || h.attempt.id === a.attemptId)) return p
    const deadline = a.now + (p.timeMode === 'virtual' ? 180_000 : 86_400_000)
    return {
      ...p, event: { id: a.eventId, kind: 'hail', stageId: p.stageId, deadline },
      attempt: { id: a.attemptId, eventId: a.eventId, choice: null }
    }
  }
  if ('eventId' in a) {
    if (!event || !attempt || event.id !== a.eventId) return p
    if (a.now >= event.deadline) return settle(p, 'expired')
    if (a.type === 'clear') return settle(p, 'cleared')
    if (!('attemptId' in a) || attempt.id !== a.attemptId) return p
    const question = content.stages.find(s => s.stageId === event.stageId)!.hail
    if (a.type === 'choose') {
      return a.choice !== undefined && question.choices[a.choice]
        ? { ...p, attempt: { ...attempt, choice: a.choice } } : p
    }
    if (attempt.choice === null) return p
    return settle(p, attempt.choice === question.correct ? 'protected' : 'missed')
  }
  switch (a.type) {
    case 'jump': return !event && content.stages.some(s => s.stageId === a.stageId)
      ? { ...p, stageId: a.stageId } : p
    case 'time': return { ...p, timeMode: p.timeMode === 'virtual' ? 'real' : 'virtual' }
    case 'difficulty': return event ? p : { ...p, difficultyMode: p.difficultyMode === 'forgiving' ? 'realistic' : 'forgiving' }
    case 'substrate': return { ...p, environment: { ...p.environment, substrate: a.substrate } }
    case 'fertilize': return event || p.health >= 100 || p.fertilizer <= 0 ? p
      : { ...p, health: bounded(p.health + 15), damage: Math.max(0, p.damage - 15), fertilizer: p.fertilizer - 1 }
    default: return p
  }
}

export function simulation(content: Species, initialStageId: string) {
  return (state: JuryDemoState, action: Action): JuryDemoState => {
    if (action.type === 'reset') return start(content, initialStageId)
    if (action.type === 'panel') return { ...state, panelOpen: !state.panelOpen }
    const observation = transition(state.observation, action, content)
    return observation === state.observation ? state : { ...state, observation }
  }
}
