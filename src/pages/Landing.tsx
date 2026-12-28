import { useEffect, useRef, useState } from 'react'
import { animate, createTimeline, stagger, onScroll } from 'animejs'
import { asset } from '../assets/speciesAssets'
import { Icon } from '../components/Icon'
import { Instrument, Atmosphere } from '../components/Instrument'
import { depth, useReduced } from '../components/motion'
import type { App } from '../services/storage'

const acts = [
  [
    'От семени к ростку',
    'Ветер подхватывает крылатое семя. Во влажной почве оно набухает, выпускает первый корешок и поднимает над землёй тонкие семядоли.',
  ],
  [
    'Живая среда и корни',
    'Влага, свет и воздух определяют рост саженца. Выберите место посадки и субстрат, чтобы корни могли дышать и получать питание.',
  ],
  [
    'Испытания природы',
    'Град бьёт по нежным побегам. Успейте решить задачу и защитить верхушечную почку. От вашего решения зависит здоровье дерева.',
  ],
  [
    'Зрелость и цикл жизни',
    'На верхних ветвях взрослой ели созревают шишки. Под каждой чешуёй скрывается начало нового леса.',
  ],
]
export function Landing({ db, user, go, save, showJury }: App & { showJury: () => void }) {
  const root = useRef<HTMLDivElement>(null)
  const [stage, setStage] = useState(1),
    [turn, setTurn] = useState(0)
  const off = useReduced()
  const enter = () => go(user ? '/catalog' : '/auth')
  const demo = () => save({ session: 'anna' }, '/watch/anna-spruce')
  useEffect(() => {
    if (off) return
    const el = root.current!,
      hero = el.querySelector<HTMLElement>('.opening')!,
      story = el.querySelector<HTMLElement>('.journey')!
    const original = depth(hero, true)
    const cards = Array.from(el.querySelectorAll<HTMLElement>('.gallery button'))
    const clear = cards.map((card) => depth(card))
    const reveal = createTimeline()
      .add(
        hero.querySelectorAll('.mask span'),
        { translateY: ['105%', '0%'], duration: 900, delay: stagger(120), ease: 'outExpo' },
        0,
      )
      .add(
        hero.querySelectorAll('.kicker,.opening p,.hero-actions,.scroll-hint'),
        { opacity: [0, 1], translateY: [18, 0], duration: 680, delay: stagger(85) },
        130,
      )
    const band = animate(cards, {
      opacity: [0, 1],
      translateY: [55, 0],
      delay: stagger(90),
      duration: 720,
      ease: 'outExpo',
      autoplay: onScroll({ target: el.querySelector('.gallery')!, enter: 'bottom-=35 top', repeat: false }),
    })
    function read() {
      const rect = story.getBoundingClientRect()
      const small = innerWidth <= 700
      const offset = small ? story.querySelector<HTMLElement>('.pinned')!.offsetHeight : 0
      const progress = Math.min(
        3.999,
        Math.max(0, (((small ? 0.72 : 0.5) * innerHeight - rect.top - offset) / (rect.height - offset)) * 4),
      )
      setStage(progress < 1 ? 1 + Math.floor(progress * 3) : 3 + Math.floor(progress))
      setTurn(Math.round(progress * 90))
    }
    read()
    window.addEventListener('scroll', read, { passive: true })
    window.addEventListener('resize', read)
    return () => {
      original()
      clear.forEach((fn) => fn())
      reveal.revert()
      band.revert()
      window.removeEventListener('scroll', read)
      window.removeEventListener('resize', read)
    }
  }, [off])
  return (
    <div ref={root} className="exhibition">
      <section className="opening">
        <Atmosphere />
        <div className="wrap prologue">
          <div className="titling">
            <div className="kicker">
              <i />
              Интерактивный курс ботаники
            </div>
            <h1>
              <span className="mask">
                <span>Вырасти</span>
              </span>{' '}
              <em className="mask">
                <span>растение</span>
              </em>
            </h1>
            <p>
              Вырастите растение шаг за шагом: изучайте его строение, этапы развития, географию
              распространения, условия роста, способы ухода и защиты, а также узнавайте о практическом и
              культурном значении растений в жизни человека.
            </p>
            <div className="hero-actions">
              <button className="launch" onClick={enter}>
                {user ? 'Открыть каталог' : 'Войти или зарегистрироваться'} <Icon name="arrow" />
              </button>
              <button className="quick" onClick={demo}>
                <Icon name="jury" />
                Демо
              </button>
            </div>
          </div>
          <Instrument />
          <button
            className="scroll-hint"
            onClick={() =>
              root
                .current!.querySelector('.journey')!
                .scrollIntoView({ behavior: off ? 'instant' : 'smooth' })
            }
          >
            <Icon name="down" />
            Прокрутите, чтобы увидеть цикл роста
          </button>
          <div className="folio-id">
            ТАБЛ. 01 <i /> 01 → 06
          </div>
        </div>
      </section>
      <section className="journey">
        <div className="wrap acts">
          <div className="pinned">
            <Instrument story stage={stage} turn={turn} />
          </div>
          {acts.map(([title, text], i) => (
            <article key={title} className="chapter">
              <div className="kicker">
                0{i + 1}
                <i />
                Цикл роста <span className="degree">{String(turn).padStart(3, '0')}°</span>
              </div>
              <h2>{title}</h2>
              <p>{text}</p>
              {off && (
                <div className="static-plates">
                  {(i ? [i + 3] : [1, 2, 3]).map((n) => (
                    <img key={n} src={asset('picea-abies', n)} alt={'Этап ' + n} />
                  ))}
                </div>
              )}
            </article>
          ))}
        </div>
      </section>
      <section className="biomes">
        <div className="wrap">
          <div className="kicker">
            География растений
            <i />
            01 — 04
          </div>
          <h2>
            Четыре биома <em>планеты</em>
          </h2>
          <div className="gallery">
            {db.plants.slice(0, 4).map((p, i) => (
              <button key={p.speciesId} onClick={() => go('/plant/' + p.speciesId)}>
                <div className="index">
                  0{i + 1}
                  <Icon name="arrow" />
                </div>
                <div className="print">
                  <img src={asset(p.speciesId, p.stages.length)} alt="" />
                </div>
                <strong>{p.name}</strong>
                <small>{p.latin}</small>
                <div className="geo">
                  {Math.abs(p.lat)}°{p.lat < 0 ? 'S' : 'N'} · {Math.abs(p.lon)}°{p.lon < 0 ? 'W' : 'E'}
                </div>
                {p.speciesId === 'coffee' && <small>Выращивание · 20°S, 45°W</small>}
              </button>
            ))}
          </div>
        </div>
      </section>
      <section className="finale">
        <div className="kicker">Ботанический атлас</div>
        <h2>
          Начните своё <em>наблюдение</em>
        </h2>
        <div className="hero-actions">
          <button className="launch" onClick={enter}>
            Студентам <Icon name="arrow" />
          </button>
          <button onClick={() => go(user?.role === 'teacher' ? '/teacher' : '/auth')}>Преподавателям</button>
          <button onClick={showJury}>
            <Icon name="jury" />
            Режим жюри для показа
          </button>
        </div>
      </section>
    </div>
  )
}
