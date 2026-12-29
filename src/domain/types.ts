export interface VersionedContent {
  contentVersion: string
  speciesId: string
}

export interface Question {
  prompt: string
  choices: string[]
  correct: number
  explanation: string
}

export interface Stage {
  stageId: string
  title: string
  short: string
  theory: string[]
  focus: string
  teacher: string
  hail: Question
}

export interface Species extends VersionedContent {
  name: string
  latin: string
  stages: Stage[]
}

export type TimeMode = 'real' | 'virtual'
export type DifficultyMode = 'forgiving' | 'realistic'
export type Substrate = 'loam' | 'peat' | 'mineral'
export interface Environment {
  substrate: Substrate
  light: 'sun' | 'partialShade'
  moisture: 'dry' | 'moist' | 'waterlogged'
}

export type EventKind = 'hail' | 'overwatering' | 'pests' | 'disease' | 'rot' | 'cultural_felling' | 'drought'
export interface AdverseEvent {
  id: string
  kind: EventKind
  stageId: string
  deadline: number
}

export interface MiniGameAttempt {
  id: string
  eventId: string
  choice: number | null
}

export interface PlantObservation extends VersionedContent {
  stageId: string
  timeMode: TimeMode
  difficultyMode: DifficultyMode
  environment: Environment
  health: number
  damage: number
  fertilizer: number
  event?: AdverseEvent
  attempt?: MiniGameAttempt
  history: {
    event: AdverseEvent
    attempt: MiniGameAttempt
    outcome: 'protected' | 'missed' | 'expired' | 'cleared'
    healthDelta: number
  }[]
}

export interface JuryDemoState {
  panelOpen: boolean
  observation: PlantObservation
}
