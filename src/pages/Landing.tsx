import { seed } from '../services/storage'
import { Choice, numbered } from '../components/Choice'
import { useEffect, useRef, useState } from 'react'
import { asset } from '../assets/speciesAssets'
import { Icon } from '../components/Icon'
import { Brand, ThemeSwitch, type ThemeProps } from '../components/Brand'
import { HeroParticleSpruce } from '../components/HeroParticleSpruce'
import { WorldMap } from '../components/Map'
import { useReduced } from '../components/motion'
import { scrollMotion } from '../components/scrollMotion'
import { hail } from '../components/weather'
import { games } from '../content/catalog'
import { soils, type Plant } from '../domain/platform'
import type { App } from '../services/storage'

const steps = [
  'Выбор вида и биома',
  'Условия среды и субстрат',
  'Рост, события и мини-игры',
  'Контроль преподавателя',
]
const tiles = [
  ['6 стадий роста ели', 'От крылатого семени до дерева с шишками'],
  ['Карта ареалов мира', 'Природные ареалы и места выращивания'],
  ['5 форматов мини-игр', 'Тест · Соответствие · Группировка · Порядок · Кроссворд'],
  ['7 угроз природы', 'Град · Засуха · Переувлажнение · Вредители · Болезнь · Гниль · Вырубка'],
  ['2 × 2 независимых режима', 'Виртуальное или реальное время × игровой или реалистичный уход'],
  ['Кабинет преподавателя', 'Прогресс групп и материалы для каждого этапа'],
]
function RangePreview({ plants }: { plants: Plant[] }) {
  const [active, select] = useState(0)
  return (
    <div className="range-preview">
      <WorldMap plants={plants} active={active} open={(p) => select(plants.indexOf(p))} />
      <div>
        {plants.map((p, i) => (
          <button key={p.speciesId} aria-pressed={i === active} onClick={() => select(i)}>
            <span className="mount">
              <img alt="" src={asset(p.speciesId, p.stages.length)} />
            </span>
            {p.name.split(' ')[0]}
          </button>
        ))}
      </div>
      <small>{plants[active].region}</small>
    </div>
  )
}
function SettingsPreview({ plant }: { plant: Plant }) {
  return (
    <div className="example-settings">
      {[
        ['Режим времени', 'Виртуальное', 'Реальное'],
        ['Сложность ухода', 'Игровой', 'Реалистичный'],
        ['Место посадки', ...plant.habitats],
        ['Субстрат', ...soils(plant)],
      ].map(([label, ...options]) => (
        <Choice key={label} label={label} options={numbered(options)} />
      ))}
    </div>
  )
}
function HailPreview() {
  const ref = useRef<HTMLCanvasElement>(null)
  const [answer, set] = useState(-1)
  const off = useReduced()
  useEffect(() => {
    const canvas = ref.current!
    let stop = () => {}
    const observer = new IntersectionObserver(([entry]) => {
      stop()
      if (entry.isIntersecting) stop = hail(canvas, !off, 'hail')
    })
    observer.observe(canvas)
    return () => {
      observer.disconnect()
      stop()
    }
  }, [off])
  return (
    <div className="trial">
      <div className="mount sky">
        <img alt="Саженец ели" src={asset('picea-abies', 4)} />
        <canvas ref={ref} />
      </div>
      <div>
        <strong>
          <Icon name="hail" /> Град · Этап 04
        </strong>
        <p>{games.hail.prompt}</p>
        {games.hail.options.map((o, i) => (
          <button key={o} aria-pressed={answer === i} onClick={() => set(i)}>
            {o}
          </button>
        ))}
        <small aria-live="polite">
          {answer < 0
            ? 'Выберите способ защиты'
            : String(answer) === games.hail.answers[0]
              ? 'Верно. Сетка смягчит удар градин.'
              : 'Попробуйте ещё раз'}
        </small>
      </div>
    </div>
  )
}
function TutorPreview({ book }: { book: App['db']['books'][number] }) {
  const i = book.stages.findIndex((s) => s.stageId === book.stageId)
  return (
    <div className="tutor">
      <span className="eyebrow">БИО-101 · Ель обыкновенная</span>
      <h2>Анна Иванова</h2>
      <div className="between">
        Этап {i + 1} из {book.stages.length}
        <span>Здоровье {book.health} / 100</span>
      </div>
      <div className="gauge">
        <i style={{ width: book.health + '%', background: 'var(--moss)' }} />
      </div>
      <div className="attachment">
        <Icon name="folder" /> Материалы преподавателя
      </div>
      <p>Прикрепите конспект, схему или ссылку к растению или к отдельному этапу.</p>
    </div>
  )
}
function Diagram({ i, plants }: { i: number; plants: Plant[] }) {
  if (i === 0)
    return (
      <div className="sequence-strip mount">
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <img key={n} alt="" src={asset('picea-abies', n)} />
        ))}
      </div>
    )
  if (i === 1) return <WorldMap plants={plants} />
  const lines = [
    'M5 8h30v30H5zM11 22l6 6 11-13M48 9h52M48 22h38M48 36h52M116 8h30v30h-30zM126 8v30m10-30v30m-20-10h30m-30-10h30',
    'M9 29a9 9 0 0 1 4-18 12 12 0 0 1 23 0 9 9 0 0 1 4 18M15 27l-5 9m18-9-5 9m17-9-5 9M76 4v36M59 14l34 16M59 30l34-16M124 40V18m0 12q-19 0-19-19 19 0 19 19m2-8q0-17 19-17 0 17-19 17',
    'M4 23a18 18 0 1 0 36 0 18 18 0 1 0-36 0M22 10v13l9 5M58 14l17 17m0-17L58 31M96 11h50m-50 24h50M106 4v14m29 10v14',
    'M6 38V23h10v15zM24 38V12h10v26zM42 38V6h10v32zM75 5h20l9 9v25H75zM83 19h12m-12 8h12m21-4h30m-15-15v30',
  ]
  return (
    <svg viewBox="0 0 152 46" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d={lines[i - 2]} />
    </svg>
  )
}
export function Landing({
  db,
  user,
  go,
  save,
  showJury,
  siteDemo,
  theme,
}: App & { showJury: () => void; theme: ThemeProps }) {
  const root = useRef<HTMLDivElement>(null)
  const [current, highlight] = useState(0)
  const off = useReduced()
  useEffect(() => scrollMotion(root.current!, off, highlight), [off])
  const enter = () => go(user ? '/catalog' : '/auth')
  const plants = db.plants.slice(0, 4)
  const book = db.books.find((b) => b.id === 'anna-spruce') ?? seed().books[0]
  const previews = [
    <RangePreview plants={plants} />,
    <SettingsPreview plant={plants[0]} />,
    <HailPreview />,
    <TutorPreview book={book} />,
  ]
  return (
    <div ref={root}>
      <section className="opening">
        <div className="wrap prologue">
          <div className="lead">
            <div className="eyebrow">BaoBab · Учебно-интерактивная платформа</div>
            <h1>
              Вырасти <em>растение</em>
            </h1>
            <p>Выберите биом, посадите семя и защитите росток. Узнайте, как среда меняет жизнь дерева.</p>
            <div className="hero-actions">
              <button className="primary" onClick={enter}>
                Начать работу <Icon name="arrow" />
              </button>
              {siteDemo && (
                <button
                  className="outline-action"
                  onClick={() => save({ session: 'anna' }, '/watch/anna-spruce')}
                >
                  <Icon name="jury" /> Открыть демо
                </button>
              )}
            </div>
            <div className="metrics">
              <span>4 вида</span>
              <span>6 стадий ели</span>
              <span>5 мини-игр</span>
              {siteDemo && <span>Офлайн-демо</span>}
            </div>
          </div>
          <HeroParticleSpruce />
        </div>
      </section>
      <section className="cycle wrap">
        <div className="guide">
          <div data-reveal="">
            <div className="eyebrow">Как устроен цикл обучения</div>
            <h2>От семени до взрослого дерева</h2>
            <p>Наблюдайте за ростом и решайте задачи по биологии. Преподаватель поможет на каждом этапе.</p>
          </div>
          <div className="chapter-index">
            {steps.map((s, i) => (
              <button
                key={s}
                onClick={() =>
                  root
                    .current!.querySelectorAll('.preview')
                    [i].scrollIntoView({ block: 'center', behavior: off ? 'instant' : 'smooth' })
                }
                aria-current={current === i ? 'step' : undefined}
              >
                <b>0{i + 1}</b>
                {s}
                <Icon name="arrow" />
              </button>
            ))}
          </div>
          <button className="primary" onClick={enter}>
            Выбрать растение <Icon name="arrow" />
          </button>
        </div>
        <div className="chapters">
          {steps.map((s, i) => (
            <div className="preview" key={s} data-reveal="">
              <article>
                <h3>
                  <span>0{i + 1}</span>
                  {s}
                </h3>
                {previews[i]}
              </article>
            </div>
          ))}
        </div>
      </section>
      <section className="capabilities">
        <div className="wrap">
          <div className="section-title" data-reveal="">
            <div>
              <div className="eyebrow">Возможности BaoBab</div>
              <h2>Что внутри платформы</h2>
            </div>
            <p>
              Изучайте растения в своём темпе, дома или в аудитории. Все материалы доступны без интернета.
            </p>
          </div>
          <div className="tile-grid">
            {tiles.map(([title, text], i) => (
              <div key={title} data-reveal="">
                <article>
                  <div className="diagram" aria-hidden="true">
                    <Diagram i={i} plants={plants} />
                  </div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </article>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="biomes wrap">
        <div data-reveal="">
          <div className="eyebrow">Ботанический атлас</div>
          <h2>Четыре вида коллекции</h2>
        </div>
        <div className="gallery">
          {plants.map((p, i) => (
            <div key={p.speciesId} data-reveal="">
              <button onClick={() => go('/plant/' + p.speciesId)}>
                <span className="between">
                  0{i + 1}
                  <small>
                    {Math.abs(p.lat)}°{p.lat < 0 ? 'S' : 'N'} · {Math.abs(p.lon)}°{p.lon < 0 ? 'W' : 'E'}
                  </small>
                </span>
                <span className="mount" data-species={p.speciesId}>
                  <img src={p.stages.at(-1)?.image ?? asset(p.speciesId, p.stages.length)} alt="" />
                </span>
                <strong>{p.name}</strong>
                <small>{p.latin}</small>
                <span className="outline-action">
                  Открыть карточку <Icon name="arrow" />
                </span>
              </button>
            </div>
          ))}
        </div>
      </section>
      <footer>
        <div className="wrap">
          <Brand home={() => window.scrollTo({ top: 0, behavior: off ? 'instant' : 'smooth' })} />
          <div className="foot-links">
            <button onClick={() => go('/catalog')}>Каталог</button>
            <button onClick={() => go('/my-plants')}>Мои растения</button>
            <button onClick={() => go('/auth')}>Вход</button>
            <button onClick={() => go(user?.role === 'teacher' ? '/teacher' : '/auth')}>
              Кабинет преподавателя
            </button>
            {siteDemo && <button onClick={showJury}>Режим жюри</button>}
          </div>
          <ThemeSwitch {...theme} />
        </div>
      </footer>
    </div>
  )
}
