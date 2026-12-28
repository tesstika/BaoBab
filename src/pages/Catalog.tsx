import { Health } from '../components/Health'
import { Specimen } from '../components/Specimen'
import { useEffect, useState } from 'react'
import { WorldMap } from '../components/Map'
import { Icon } from '../components/Icon'
import { asset } from '../assets/speciesAssets'
import {
  responseMs,
  lessons,
  observe,
  soils,
  threats,
  tick,
  type Plant,
  type RecordBook,
  type Settings,
} from '../domain/platform'
import type { App } from '../services/storage'
export const count = (n: number) => n + (n === 1 ? ' этап' : n < 5 ? ' этапа' : ' этапов')
export function Catalog({ db, go }: App) {
  const [active, focus] = useState(0)
  const open = (p: Plant) => go('/plant/' + p.speciesId)
  return (
    <>
      <div className="heading">
        <span className="eyebrow">Ботаническая география</span>
        <h1>Каталог растений</h1>
      </div>
      <div className="catalog">
        <section>
          <h2>Список растений</h2>
          {db.plants.map((p, i) => (
            <button
              className="entry"
              data-lit={active === i}
              onPointerEnter={() => focus(i)}
              onFocus={() => focus(i)}
              key={p.speciesId}
              onClick={() => open(p)}
            >
              <b>{String(i + 1).padStart(2, '0')}</b>
              <div className="mount">
                <img alt="" src={p.stages.at(-1)?.image ?? asset(p.speciesId, p.stages.length)} />
              </div>
              <span>
                {p.name}
                <small>
                  {p.latin} <span className="stage-count">· {count(p.stages.length)}</span>
                </small>
              </span>
              <Icon name="arrow" />
            </button>
          ))}
        </section>
        <section className="cartography">
          <h2>Интерактивная карта мира</h2>
          <WorldMap plants={db.plants} open={open} active={active} />
          <div className="row key">
            <span>Ареал происхождения</span>
            <span>Культивирование</span>
          </div>
          <div className="places">
            {db.plants.map((p, i) => (
              <button
                key={p.speciesId}
                onFocus={() => focus(i)}
                onPointerEnter={() => focus(i)}
                onClick={() => open(p)}
              >
                <b>{String(i + 1).padStart(2, '0')}</b>
                {p.region}
              </button>
            ))}
          </div>
        </section>
      </div>
    </>
  )
}
function Switch({
  title,
  options,
  value,
  change,
}: {
  title: string
  options: string[]
  value: number
  change: (i: number) => void
}) {
  return (
    <div>
      <strong>{title}</strong>
      <div className="switch">
        {options.map((s, i) => (
          <button key={s} onClick={() => change(i)} aria-pressed={i === value}>
            {s}
          </button>
        ))}
      </div>
    </div>
  )
}
export function Card({ db, plant: p, user, save }: App & { plant: Plant }) {
  const [cfg, set] = useState<Settings>({
    timeMode: 'virtual',
    difficultyMode: 'forgiving',
    habitat: 0,
    soil: 0,
  })
  function start() {
    const b = observe(p, user.id, cfg)
    save({ books: [b, ...db.books] }, '/watch/' + b.id)
  }
  return (
    <>
      <div className="heading">
        <h1>{p.name}</h1>
        <div className="latin">
          {p.latin} · {count(p.stages.length)}
        </div>
      </div>
      <div className="spread setup">
        <section>
          <div
            className="profile"
            style={{ '--tint': cfg.habitat * 15 - cfg.soil * 12 + 'deg' } as React.CSSProperties}
          >
            <Specimen
              latin={p.latin}
              origin={Math.abs(p.lat) + '°' + (p.lat < 0 ? 'S' : 'N')}
              image={
                p.stages[Math.min(4, p.stages.length) - 1].image ??
                asset(p.speciesId, Math.min(4, p.stages.length))
              }
            />
            <div>
              <h2>{p.region}</h2>
              <p>{p.description}</p>
              <WorldMap plants={[p]} />
            </div>
          </div>
          <ol className="outline">
            {p.stages.map((s) => (
              <li key={s.stageId}>{s.title}</li>
            ))}
          </ol>
        </section>
        <section className="folio study stack">
          <h2>Условия выращивания</h2>
          <Switch
            title="Режим времени"
            options={['Виртуальное время', 'Реальное время']}
            value={Number(cfg.timeMode === 'real')}
            change={(i) => set({ ...cfg, timeMode: i ? 'real' : 'virtual' })}
          />
          <Switch
            title="Сложность ухода"
            options={['Игровой', 'Реалистичный']}
            value={Number(cfg.difficultyMode === 'realistic')}
            change={(i) => set({ ...cfg, difficultyMode: i ? 'realistic' : 'forgiving' })}
          />
          <small className="hint">
            {cfg.difficultyMode === 'realistic'
              ? 'Требовательный уход. Условия влияют на время реакции, штрафы выше.'
              : 'Щадящий уход. Доступны подсказки, штрафы ниже.'}
          </small>
          <label>
            Место посадки и условия среды
            <select value={cfg.habitat} onChange={(e) => set({ ...cfg, habitat: +e.target.value })}>
              {p.habitats.map((h, i) => (
                <option key={h} value={i}>
                  {h}
                </option>
              ))}
            </select>
          </label>
          <label>
            Субстрат / корневая среда
            <select value={cfg.soil} onChange={(e) => set({ ...cfg, soil: +e.target.value })}>
              {soils(p).map((h, i) => (
                <option key={h} value={i}>
                  {h}
                </option>
              ))}
            </select>
          </label>
          <aside>
            <Icon name="care" />
            <div>
              {
                [
                  'Близко к природным условиям вида.',
                  'В питомнике следите за светом и влажностью.',
                  'В тени рост может замедлиться.',
                ][cfg.habitat]
              }{' '}
              {
                [
                  'Сохраняйте доступ воздуха к корням.',
                  'Торф задерживает воду. Избегайте перелива.',
                  'Перлит улучшает аэрацию. Следите за пересыханием.',
                  'Опытная среда. Контролируйте питание и аэрацию раствора.',
                ][cfg.soil]
              }{' '}
              На реакцию отводится {responseTime(cfg)}.
            </div>
          </aside>
          <button className="primary" onClick={start}>
            Начать наблюдение <Icon name="arrow" />
          </button>
        </section>
      </div>
    </>
  )
}
function responseTime(s: Settings) {
  return s.timeMode === 'real'
    ? (responseMs(s) / 3600000).toLocaleString('ru') + ' ч'
    : responseMs(s) / 1000 + ' с'
}
export function Tags({ p, b }: { p: Plant; b: RecordBook }) {
  return (
    <div className="tags">
      {[
        b.timeMode === 'real' ? 'Реальное время' : 'Виртуальное время',
        b.difficultyMode === 'realistic' ? 'Реалистичный' : 'Игровой',
        p.habitats[b.habitat],
        soils(p)[b.soil],
      ].map((t) => (
        <small key={t}>{t}</small>
      ))}
    </div>
  )
}
export function MyPlants({ db, user, go, save }: App) {
  const books = db.books.filter((b) => b.owner === user.id)
  useEffect(() => {
    function refresh() {
      const updated = db.books.map((b) =>
        b.owner !== user.id || !b.event
          ? b
          : tick(
              b,
              lessons(
                db.plants.find((p) => p.speciesId === b.speciesId)!,
                b,
              ).find((s) => s.stageId === b.stageId)!,
              Date.now(),
            ),
      )
      if (updated.some((b, i) => b !== db.books[i])) save({ books: updated })
    }
    refresh()
    const timer = setInterval(refresh, 1000)
    return () => clearInterval(timer)
  }, [db])
  return (
    <>
      <div className="heading">
        <div className="eyebrow">{user.name}</div>
        <h1>Мои растения</h1>
      </div>
      {!books.length && <p>Пока нет наблюдений. Выберите первое растение в каталоге.</p>}
      <div className="collection">
        {books.map((b) => {
          const p = db.plants.find((p) => p.speciesId === b.speciesId)!,
            n = b.stages.findIndex((s) => s.stageId === b.stageId) + 1
          return (
            <article className="folio study" key={b.id}>
              <div className="mount">
                <img alt="" src={lessons(p, b)[n - 1].image ?? asset(b.speciesId, n)} />
              </div>
              <div className="eyebrow">
                Этап {n} из {b.stages.length} {b.event && ' · ' + threats[b.event.kind]}
              </div>
              <h2>{p.name}</h2>
              <Health b={b} />
              <Tags p={p} b={b} />
              <button className="primary" onClick={() => go('/watch/' + b.id)}>
                Продолжить наблюдение
              </button>
            </article>
          )
        })}
      </div>
      <button className="jury" onClick={() => go('/catalog')}>
        Открыть каталог растений
      </button>
    </>
  )
}
