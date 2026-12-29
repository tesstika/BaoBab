import { Conditions } from '../components/Conditions'
import { conditions } from '../domain/conditions'
import { animate } from 'animejs'
import { useReduced } from '../components/motion'
import { useEffect, useState, useRef } from 'react'
import { PlantRendererAdapter } from '../components/PlantRendererAdapter'
import { Icon } from '../components/Icon'
import { components } from '../components/minigames'
import { asset } from '../assets/speciesAssets'
import { games } from '../content/catalog'
import {
  cost,
  soils,
  engines,
  evaluate,
  feed,
  finish,
  visit,
  viewedStage,
  lessons,
  materials,
  threats,
  tick,
  type RecordBook,
} from '../domain/platform'
import type { App } from '../services/storage'
import { Health } from '../components/Health'
import { Tags } from './Catalog'

function Countdown({ deadline }: { deadline: number }) {
  const [now, clock] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => clock(Date.now()), 500)
    return () => clearInterval(timer)
  }, [])
  const seconds = Math.max(0, Math.ceil((deadline - now) / 1000))
  const parts = [Math.floor(seconds / 60) % 60, seconds % 60].map((n) => String(n).padStart(2, '0'))
  if (seconds >= 3600) parts.unshift(String(Math.floor(seconds / 3600)))
  return <time>{parts.join(':')}</time>
}

export function Watch({ db, book: b, update }: App & { book: RecordBook }) {
  const p = db.plants.find((p) => p.speciesId === b.speciesId)!
  const stages = lessons(p, b),
    activeIndex = stages.findIndex((s) => s.stageId === b.stageId),
    index = stages.findIndex((s) => s.stageId === viewedStage(b)),
    s = stages[index]
  const [teacher, set] = useState(false),
    [practice, train] = useState(false),
    [result, respond] = useState(''),
    [wide, expand] = useState(false)
  const panel = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!wide) return
    const target = panel.current
    const button = target?.querySelector('button')
    button?.focus()
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') expand(false)
      if (e.key === 'Tab' && target) {
        const controls = Array.from(target.querySelectorAll<HTMLElement>('button:enabled,input,a,summary'))
        const first = controls[0],
          last = controls.at(-1)!
        if (e.shiftKey && document.activeElement === first) {
          last.focus()
          e.preventDefault()
        }
        if (!e.shiftKey && document.activeElement === last) {
          first.focus()
          e.preventDefault()
        }
      }
    }
    document.addEventListener('keydown', escape)
    return () => document.removeEventListener('keydown', escape)
  }, [wide])
  const preview = index !== activeIndex,
    event = preview ? undefined : b.event,
    done = b.done.includes(s.stageId)
  const extra = event && event.kind !== s.kind
  const game = extra ? games[event.kind] : s.game,
    Game = components[game.type]
  const key = s.stageId + ':' + JSON.stringify(game)
  const values = b.drafts[key] ?? []
  function move(id: string) {
    update(visit(b, id), { action: 'visit', target: id })
    set(false)
    expand(false)
    window.scrollTo(0, 0)
  }
  useEffect(() => {
    train(false)
    respond('')
    expand(false)
  }, [s.stageId])
  useEffect(() => {
    if (b.done.includes(b.stageId)) return
    function advance() {
      const now = Date.now()
      const next = tick(b, stages[activeIndex], now)
      if (next !== b) {
        update(next, { action: 'tick' })
        expand(false)
      }
    }
    advance()
    const timer = setInterval(advance, 500)
    return () => clearInterval(timer)
  }, [b])
  useEffect(() => {
    const nav = document.querySelector('nav')
    const active = nav?.querySelector<HTMLElement>('[aria-current]')
    if (nav && active)
      nav.scrollLeft = active.offsetLeft - nav.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2
  }, [index])
  const off = useReduced()
  const feedback = useRef<HTMLDivElement>(null)
  const failure = b.notice.includes('Здоровье −')
  useEffect(() => {
    if (!feedback.current || off || !failure) return
    const a = animate(feedback.current, { translateX: [-6, 6, -4, 4, 0], duration: 370, ease: 'inOutQuad' })
    return () => {
      a.revert()
    }
  }, [b.notice, b.history.length, off, failure])
  const next = stages[index + 1]
  return (
    <>
      <div className="intro">
        <div>
          <h1>{p.name}</h1>
          <div className="latin">{p.latin}</div>
        </div>
        <nav aria-label="Этапы роста">
          {stages.map((t, i) => {
            const locked = !b.unlocked.includes(t.stageId)
            return (
              <button
                data-index={i + 1}
                key={t.stageId}
                disabled={locked || i === index}
                aria-current={i === index ? 'step' : undefined}
                aria-label={t.title + (locked ? ', закрыто' : '')}
                onClick={() => move(t.stageId)}
              >
                <span>
                  <svg viewBox="0 0 42 42" preserveAspectRatio="none" aria-hidden="true">
                    <rect
                      x="2"
                      y="2"
                      width="38"
                      height="38"
                      pathLength="1"
                      strokeDasharray={i <= index ? '1 1' : '0 1'}
                    />
                  </svg>
                </span>
                <img src={t.image ?? asset(p.speciesId, i + 1)} alt="" />
                <small>{t.title}</small>
              </button>
            )
          })}
        </nav>
        <div className="mobile-stage">
          Этап {index + 1} из {stages.length} · {s.title}
        </div>
      </div>
      <div className="spread">
        <PlantRendererAdapter
          key={s.stageId}
          pulse={preview || failure ? '' : b.notice ? b.notice + b.health + b.history.length : ''}
          id={p.speciesId}
          latin={p.latin}
          number={index + 1}
          title={s.title}
          image={s.image}
          damaged={b.health < 100}
          kind={event?.kind}
          climate={conditions(b)}
          environment={p.habitats[b.habitat]}
          soilName={soils(p)[b.soil]}
        />
        <div className="side">
          {preview && b.event && (
            <button className="alert" onClick={() => move(b.stageId)}>
              <strong>
                К этапу {activeIndex + 1} · {threats[b.event.kind]}
              </strong>
              <Countdown deadline={b.event.deadline} />
            </button>
          )}
          {b.notice && (!preview || failure) && (
            <div
              ref={feedback}
              className={failure ? 'result loss' : 'result'}
              role={failure ? 'alert' : 'status'}
            >
              {b.notice}
            </div>
          )}
          {done && (
            <div className="result completed">
              <strong>Этап пройден · награда уже получена</strong>
              <button
                type="button"
                onClick={() => {
                  train(!practice)
                  respond('')
                }}
              >
                {practice ? 'Закончить тренировку' : 'Потренироваться без награды'}
              </button>
            </div>
          )}
          <Conditions settings={b} speciesId={p.speciesId} lesson={s} />
          {preview && !done ? (
            !b.event && (
              <button className="primary" onClick={() => move(s.stageId)}>
                Перейти к заданию
              </button>
            )
          ) : !done || practice ? (
            <article
              ref={panel}
              role={wide ? 'dialog' : undefined}
              aria-modal={wide || undefined}
              aria-label={game.prompt}
              className={'game ' + (event ? 'urgent ' : '') + (wide ? 'wide' : '')}
            >
              {event && (
                <div className="alert">
                  <strong>
                    <Icon name="hail" />
                    {threats[event.kind]}
                  </strong>
                  <Countdown deadline={event.deadline} />
                </div>
              )}
              <div className="gameTitle">
                <span className="eyebrow">
                  {practice
                    ? 'Тренировка — удобрения не начисляются'
                    : engines[game.type] + ' · Ошибка −' + cost(b, s)}
                </span>
                <button onClick={() => expand(!wide)}>{wide ? 'Свернуть' : 'Развернуть'}</button>
              </div>
              {extra && <p className="extra">Сначала устраните угрозу, затем завершите задание этапа.</p>}
              <fieldset id="task">
                <legend>{game.prompt}</legend>
                <Game
                  key={key}
                  game={game}
                  values={values}
                  change={(v) => {
                    respond('')
                    update(
                      { ...b, notice: practice ? b.notice : '', drafts: { ...b.drafts, [key]: v } },
                      { action: 'draft' },
                    )
                  }}
                />
                {b.difficultyMode === 'forgiving' && (
                  <details>
                    <summary>Подсказка</summary>
                    {game.explanation}
                  </details>
                )}
                <button
                  className="primary"
                  disabled={!game.answers.every((_, i) => !!values[i])}
                  onClick={() => {
                    const ok = evaluate(game, values)
                    if (practice) respond(ok ? 'Верно!' : 'Попробуйте ещё раз.')
                    else
                      update(finish(b, s, ok ? 'success' : 'failed', Date.now(), !extra), {
                        action: 'submit',
                        answers: values,
                        stageId: s.stageId,
                      })
                    expand(false)
                  }}
                >
                  Проверить ответ
                </button>
                {practice && result && <p role="status">{result}</p>}
              </fieldset>
            </article>
          ) : (
            <div className="result">
              {game.explanation}
              {next && b.unlocked.includes(next.stageId) && (
                <button className="primary" onClick={() => move(next.stageId)}>
                  Следующий этап <Icon name="arrow" />
                </button>
              )}
            </div>
          )}
          <section className="care">
            <Health b={b} />
            <button
              className="primary"
              disabled={!!b.event || !b.fertilizer || b.health >= 100}
              onClick={() => update(feed(b), { action: 'feed' })}
            >
              <Icon name="bottle" />
              Применить удобрение
            </button>
            {b.fertilizer > 0 && b.health === 100 && <small className="hint">Здоровье уже 100%</small>}
            <Tags p={p} b={b} />
          </section>
          <article className="folio">
            <div className="tabs">
              <button aria-pressed={!teacher} onClick={() => set(false)}>
                <Icon name="book" />
                Теория
              </button>
              <button aria-pressed={teacher} onClick={() => set(true)}>
                <Icon name="folder" />
                Материалы преподавателя
              </button>
            </div>
            <div className="study">
              <div className="eyebrow">
                Этап {index + 1} из {stages.length}
              </div>
              <h2>{s.title}</h2>
              {teacher ? (
                materials(p, s.stageId).length ? (
                  materials(p, s.stageId).map((m, i) => (
                    <div key={i}>
                      <h3>{m.title}</h3>
                      {/^\/api\/files\/[a-f0-9]{64}$/.test(m.body) ? (
                        <a href={m.body} target="_blank" rel="noopener noreferrer">
                          {m.type === 'Иллюстрация / схема' ? (
                            <img className="material" alt={m.title} src={m.body} />
                          ) : (
                            'Открыть файл ↗'
                          )}
                        </a>
                      ) : m.body.startsWith('data:image/') && m.type === 'Иллюстрация / схема' ? (
                        <img className="material" alt={m.title} src={m.body} />
                      ) : (
                        <p>{m.body}</p>
                      )}
                    </div>
                  ))
                ) : (
                  <p>Материалов пока нет.</p>
                )
              ) : (
                <>
                  <p>{s.theory}</p>
                  <aside>
                    <Icon name="eye" />
                    {s.focus}
                  </aside>
                </>
              )}
            </div>
          </article>
        </div>
      </div>
    </>
  )
}
