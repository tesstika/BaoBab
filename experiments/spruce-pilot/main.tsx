import { createRoot } from 'react-dom/client'
import { useEffect, useReducer, useState, type Dispatch } from 'react'
import { spruce } from '../../src/content'
import { createId } from '../../src/domain/id'
import { simulation, start, type Action } from '../../src/domain/simulation'
import type { JuryDemoState, PlantObservation, Stage, Substrate } from '../../src/domain/types'
import { Icon } from './Icon'
import { PlantRendererAdapter } from './PlantRendererAdapter'
import './style.css'

const key = 'pilot:v2:' + spruce.speciesId + ':' + spruce.contentVersion
const initialStage = 'sapling'
const reduce = simulation(spruce, initialStage)
const stages = spruce.stages
const soils = { loam: 'Таёжный суглинок', peat: 'Торфяная смесь', mineral: 'Минеральный субстрат' }

function restore(): JuryDemoState {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null') as JuryDemoState | null
    const p = saved?.observation
    if (saved && p && p.contentVersion === spruce.contentVersion && p.speciesId === spruce.speciesId
      && stages.slice(3).some(s => s.stageId === p.stageId) && p.environment.substrate in soils
      && Array.isArray(p.history) && (!p.event || (p.attempt?.eventId === p.event.id && Number.isFinite(p.event.deadline)))) {
      return p.event ? reduce(saved, { type: 'tick', eventId: p.event.id, now: Date.now() }) : saved
    }
  } catch { /* Start locally when storage is disabled or unreadable. */ }
  return start(spruce, initialStage)
}

function Folio({ stage }: { stage: Stage }) {
  const [teacher, showTeacher] = useState(false)
  return <article className="folio">
    <div className="tabs">
      <button aria-pressed={!teacher} onClick={() => showTeacher(false)}><Icon name="book" />Теория</button>
      <button aria-expanded={teacher} onClick={() => showTeacher(!teacher)}><Icon name="folder" />Материалы преподавателя</button>
    </div>
    <div className="study">
      <div className="eyebrow">Этап 0{stages.indexOf(stage) + 1} / 06</div>
      <h2>{stage.title}</h2>
      {teacher ? <><h3>Задание для наблюдения</h3><p>{stage.teacher}</p></>
        : stage.theory.map(p => <p key={p}>{p}</p>)}
      <aside><Icon name="eye" />{stage.focus}</aside>
    </div>
  </article>
}

type Controls = { p: PlantObservation, dispatch: Dispatch<Action> }

function Hail({ p, dispatch, stage }: Controls & { stage: Stage }) {
  const event = p.event!
  const attempt = p.attempt!
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const tick = () => {
      const now = Date.now()
      setNow(now)
      if (now >= event.deadline) dispatch({ type: 'tick', now, eventId: event.id })
    }
    const timer = setInterval(tick, 500)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [event, dispatch])
  const seconds = Math.max(0, Math.ceil((event.deadline - now) / 1000))
  const ids = { eventId: event.id, attemptId: attempt.id }
  const pad = (n: number) => String(n).padStart(2, '0')
  return <form className="game" onSubmit={e => {
    e.preventDefault()
    dispatch({ ...ids, type: 'submit', now: Date.now() })
  }}>
    <div className="alert">
      <strong><Icon name="hail" />Событие: Град</strong>
      <time role="timer">{seconds >= 3600 && pad(Math.floor(seconds / 3600)) + ':'}{pad(Math.floor(seconds / 60) % 60)}:{pad(seconds % 60)}</time>
      <a href="#answers">К заданию ↓</a>
    </div>
    <fieldset id="answers" tabIndex={-1}>
      <legend>{stage.hail.prompt}</legend>
      {stage.hail.choices.map((choice, i) => <label key={choice}>
        <input type="radio" name="answer" checked={attempt.choice === i}
          onChange={() => dispatch({ type: 'choose', ...ids, choice: i, now: Date.now() })} />
        {choice}
      </label>)}
      <button className="primary" disabled={attempt.choice === null}>Проверить ответ <Icon name="arrow" /></button>
    </fieldset>
  </form>
}

function Care({ p, dispatch }: Controls) {
  return <section className="care" aria-label="Уход за растением">
    <div className="health"><Icon name="heart" />Здоровье растения <b>{p.health} <small>/ 100</small></b></div>
    <progress max={100} value={p.health} aria-label="Здоровье растения" />
    <div className="tools">
      <label>Субстрат
        <select value={p.environment.substrate} onChange={e => dispatch({ type: 'substrate', substrate: e.target.value as Substrate })}>
          {Object.entries(soils).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>
      <div>В запасе: {p.fertilizer}
        <button className="primary" disabled={!!p.event || p.health === 100 || !p.fertilizer} onClick={() => dispatch({ type: 'fertilize' })}>
          <Icon name="bottle" />Применить удобрение
        </button>
      </div>
    </div>
  </section>
}

function App() {
  const [{ panelOpen, observation: p }, dispatch] = useReducer(reduce, undefined, restore)
  const [offlineError, setError] = useState(false)
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify({ panelOpen, observation: p })) }
    catch { setError(true) }
  }, [panelOpen, p])
  const stage = stages.find(s => s.stageId === p.stageId)!
  const number = stages.indexOf(stage) + 1
  const last = p.history.at(-1)
  const storm = !!p.event
  const damaged = p.damage > 0
  const jump = (s: Stage) => dispatch({ type: 'jump', stageId: s.stageId })
  return <>
    <header>
      <div className="wrap mast">
        <div className="brand"><Icon name="atlas" />Ботанический атлас</div>
        <div className="modes">
          <button disabled={storm} onClick={() => dispatch({ type: 'time' })}><Icon name="time" />{p.timeMode === 'virtual' ? 'Виртуальное' : 'Реальное'} время</button>
          <button disabled={storm} onClick={() => dispatch({ type: 'difficulty' })}><Icon name="care" />{p.difficultyMode === 'realistic' ? 'Реалистичный' : 'Щадящий'} уход</button>
        </div>
        <button className="jury" aria-expanded={panelOpen} onClick={() => dispatch({ type: 'panel' })}><Icon name="jury" />Режим жюри<Icon name="down" /></button>
      </div>
      {panelOpen && <div className="wrap presenter">
        {stages.slice(3).map((s, i) => <button key={s.stageId} disabled={storm} aria-pressed={s === stage} onClick={() => jump(s)}>Этап {i + 4}</button>)}
        <button onClick={() => dispatch(p.event ? { type: 'clear', eventId: p.event.id, now: Date.now() }
          : { type: 'hail', eventId: createId(), attemptId: createId(), now: Date.now() })}>
          {storm ? 'Остановить град' : 'Вызвать град'}
        </button>
        <button disabled={storm || !p.fertilizer || p.health === 100} onClick={() => dispatch({ type: 'fertilize' })}>Удобрить</button>
        <button onClick={() => dispatch({ type: 'reset' })}>Сбросить</button>
      </div>}
    </header>
    {offlineError && <p role="alert">Хранилище недоступно. Прогресс сохранится только до перезагрузки.</p>}
    <main className="wrap">
      <div className="intro">
        <div><h1>{spruce.name}</h1><div className="latin" lang="la">{spruce.latin}</div></div>
        <div className="mobile-stage">Этап 0{number} · {stage.short}</div>
        <nav aria-label="Этапы роста">
          {stages.map((s, i) => <button key={s.stageId} disabled={i < 3 || storm}
            aria-current={s === stage ? 'step' : undefined} onClick={() => jump(s)} aria-label={'Этап ' + (i + 1) + '. ' + s.title}>
            <span>{i < 3 ? <Icon name="check" /> : '0' + (i + 1)}</span>
            <small>{s.short}</small>
          </button>)}
        </nav>
      </div>
      <div className="spread">
        <PlantRendererAdapter key={stage.stageId} number={number} title={stage.title} storm={storm} damaged={damaged} substrate={p.environment.substrate} />
        <div className="side">
          {storm && <Hail stage={stage} p={p} dispatch={dispatch} />}
          {!storm && last && last.event.stageId === p.stageId && last.outcome !== 'cleared' &&
            <div className="result" role="status" tabIndex={-1}><strong>{last.outcome === 'protected' ? 'Верно! +1 удобрение'
              : (last.outcome === 'expired' ? 'Время вышло' : 'Ответ неверный') + ' · ' + last.healthDelta + ' к здоровью'}</strong>
              {stage.hail.explanation}</div>}
          {!storm && !damaged && <Folio key={stage.stageId} stage={stage} />}
          <Care p={p} dispatch={dispatch} />
          {(storm || damaged) && <Folio key={stage.stageId} stage={stage} />}
        </div>
      </div>
    </main>
  </>
}

createRoot(document.getElementById('root')!).render(<App />)
