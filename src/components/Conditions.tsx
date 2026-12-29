import { conditions } from '../domain/conditions'
import { cost, responseMs, threats, type Lesson, type Settings } from '../domain/platform'

export function Conditions({
  settings,
  speciesId,
  lesson,
}: {
  settings: Settings
  speciesId: string
  lesson: Lesson
}) {
  const site = { ...settings, speciesId }
  const c = conditions(site)
  const time = responseMs(site)
  const reactionTime =
    settings.timeMode === 'real'
      ? (time / 3600000).toLocaleString('ru') + ' ч'
      : (time / 1000).toLocaleString('ru') + ' с'
  return (
    <section className="conditions">
      <div>
        <strong>Влияние условий</strong>
        <span>{c.tier}</span>
      </div>
      <dl>
        <div>
          <dt>На реакцию</dt>
          <dd>{reactionTime}</dd>
        </div>
        <div>
          <dt>Ошибка / срок</dt>
          <dd>−{cost(site, lesson)} ОЗ</dd>
        </div>
        <div>
          <dt>Удобрение</dt>
          <dd>+{c.recovery} ОЗ</dd>
        </div>
      </dl>
      <p>
        Основной риск · <b>{threats[c.primary]}</b>
        {c.primary !== c.secondary && <> · Также {threats[c.secondary].toLowerCase()}</>}
      </p>
    </section>
  )
}
