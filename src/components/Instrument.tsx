import { useEffect, useRef, useState } from 'react'
import { animate, createTimeline, stagger, svg } from 'animejs'
import { asset } from '../assets/speciesAssets'
import { bounce, trace, useReduced } from './motion'
import { mountWeather } from './weather'

const divisions = Array.from({ length: 180 }, (_, i) => (
  <path
    key={i}
    d={'M300 29v' + (i % 15 === 0 ? 17 : i % 5 === 0 ? 10 : 4)}
    strokeWidth={i % 5 === 0 ? 1.6 : 1}
    transform={'rotate(' + i * 2 + ' 300 300)'}
  />
))
const degrees = Array.from({ length: 12 }, (_, i) => (
  <text key={i} x="300" y="21" transform={'rotate(' + 30 * i + ' 300 300)'}>
    {i * 30}°
  </text>
))
const marks = ['#4ca873', '#d9a441', '#6ca8a6', '#c47b42']
const captions = [
  'Крылатое семя',
  'Первые всходы',
  'Молодой росток',
  'Развитие саженца',
  'Молодая ель',
  'Взрослое дерево',
]
export function Instrument({
  stage = 6,
  story = false,
  image,
  latin = 'Picea abies',
  origin = '58°56′N',
  turn = 0,
}: {
  stage?: number
  story?: boolean
  image?: string
  latin?: string
  origin?: string
  turn?: number
}) {
  const ref = useRef<HTMLDivElement>(null),
    weather = useRef<HTMLCanvasElement>(null)
  const off = useReduced(),
    [visible, set] = useState(false)
  const hail = story && stage === 5
  useEffect(() => {
    const watch = new IntersectionObserver(([entry]) => set(entry.isIntersecting))
    watch.observe(ref.current!)
    return () => watch.disconnect()
  }, [])
  useEffect(() => {
    if (off || !visible) return
    const el = ref.current!
    const arcs = svg.createDrawable(Array.from(el.querySelectorAll<SVGPathElement>('.sectors path')))
    const timeline = createTimeline()
      .add(arcs, { draw: ['0 0', '0 1'], duration: 1250, ease: 'outExpo', delay: stagger(100) }, 0)
      .add(el.querySelector('.lens')!, { scale: [0.85, 1], ease: bounce }, 0)
    const spin = animate(el.querySelector('.sectors')!, {
      rotate: '1turn',
      duration: 79000,
      loop: true,
      ease: 'linear',
    })
    const reverse = animate(el.querySelector('.pointers')!, {
      rotate: '-1turn',
      duration: 52000,
      loop: true,
      ease: 'linear',
    })
    return () => {
      timeline.revert()
      spin.revert()
      reverse.revert()
    }
  }, [visible, off])
  useEffect(() => {
    if (!story || off) return
    const el = ref.current!
    const a = animate(el.querySelector('.study-plate')!, {
      scale: [0.84, 1],
      opacity: [0.5, 1],
      duration: 610,
      ease: 'outQuart',
    })
    const stop = trace(el, '.guide path')
    return () => {
      a.revert()
      stop?.()
    }
  }, [story, stage, off])
  const [raining, rain] = useState(false)
  useEffect(() => {
    if (off || hail) {
      rain(hail)
      return
    }
    const timer = setTimeout(() => rain(false), 725)
    return () => clearTimeout(timer)
  }, [hail, off])
  useEffect(() => {
    if (visible && raining) return mountWeather(weather.current!, 'hail')
  }, [visible, raining, off])
  return (
    <div ref={ref} className={'instrument ' + (hail ? 'squall' : '')} data-stage={stage}>
      <div className="orbit">
        <svg className="dial" aria-hidden="true" viewBox="0 0 600 600" fill="none">
          <circle cx="300" cy="300" r="272" stroke="#90c29f" opacity=".3" />
          <circle cx="300" cy="300" r="250" stroke="#c7d7ac" strokeDasharray="1 4" />
          <circle cx="300" cy="300" r="229" stroke="#ebcc91" opacity=".6" />
          <g className="graduations" style={{ transform: 'rotate(' + turn + 'deg)' }}>
            <g stroke="#93bb99">{divisions}</g>
            <g fill="#c7d7ac" fontSize="10" textAnchor="middle">
              {degrees}
            </g>
          </g>
          <g className="sectors">
            {marks.map((color, i) => (
              <path
                key={color}
                d="M300 59 A241 241 0 0 1 524 211"
                stroke={color}
                strokeWidth={i % 2 ? 3 : 6}
                transform={'rotate(' + (i * 90 + 6) + ' 300 300)'}
              />
            ))}
          </g>
          <g className="pointers">
            {marks.map((c, i) => (
              <g key={c} transform={'rotate(' + (i * 90 + 40) + ' 300 300)'}>
                <circle cx="300" cy="28" r="6" fill="#121c16" stroke={c} />
                <circle cx="300" cy="28" r="3" fill={c} />
                <path d="M296 49h8l-4 7z" fill={c} />
              </g>
            ))}
          </g>
          {story && (
            <circle
              className="completion"
              cx="300"
              cy="300"
              r="275"
              stroke="#82dda1"
              strokeWidth="2"
              pathLength="6"
              strokeDasharray={stage + ' 6'}
              transform="rotate(-90 300 300)"
            />
          )}
        </svg>
      </div>
      <div className="eye">
        <div className="lens">
          <img
            key={stage}
            className="study-plate"
            src={image ?? asset('picea-abies', stage)}
            alt={story ? captions[stage - 1] : latin}
          />
          {story && stage === 1 && (
            <div className="seed-detail">
              <img
                src={asset('picea-abies', 1)}
                style={{ transform: 'translate(-48.45%, -65.25%)' }}
                alt=""
              />
            </div>
          )}
          {story && (
            <svg className="guide" viewBox="0 0 400 400" fill="none" aria-hidden="true">
              <path
                stroke="#b37c3a"
                d={
                  [
                    'M194 252V166',
                    'M194 234L251 190H368',
                    'M262 140L293 113H356',
                    'M215 295L297 250H365',
                    'M240 132L282 105H355',
                    'M209 64L277 98H350',
                  ][stage - 1]
                }
              />
              {stage > 1 && (
                <text
                  x={stage === 2 ? 367 : stage === 4 ? 364 : 350}
                  y={[0, 184, 107, 244, 99, 92][stage - 1]}
                  textAnchor="end"
                >
                  {['', 'Проросток', 'Хвоя', 'Корни', 'Побеги', 'Шишки'][stage - 1]}
                </text>
              )}
            </svg>
          )}
          {story && <canvas ref={weather} />}
        </div>
      </div>
      <div className="instrument-caption">
        {story ? (
          <>
            <b>0{stage} / 06</b>
            {captions[stage - 1]}
          </>
        ) : (
          <>
            <b>{origin}</b>
            {latin}
          </>
        )}
      </div>
    </div>
  )
}

export function Atmosphere() {
  const ref = useRef<HTMLCanvasElement>(null)
  const off = useReduced()
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext('2d')
    if (!ctx) return
    const motes = Array.from({ length: 156 }, () => ({
      x: Math.random(),
      y: Math.random(),
      z: Math.random() ** 2,
      phase: Math.random() * 6.28,
    }))
    let frame = 0,
      visible = false,
      w = 0,
      h = 0
    function paint(time: number) {
      ctx!.clearRect(0, 0, w, h)
      for (const m of motes) {
        const z = 0.2 + m.z,
          x = m.x * w + Math.sin(m.phase + time * 0.00024) * 24 * z,
          y = (m.y * h + 2 * h - ((time * 0.009 * z) % h)) % h
        ctx!.fillStyle = m.phase > 3 ? '#ffc36c' : '#88dc9b'
        ctx!.globalAlpha = z * (0.26 + 0.2 * Math.sin(m.phase + time * 0.001))
        ctx!.beginPath()
        ctx!.arc(x, y, 1.9 * z, 0, Math.PI * 2)
        ctx!.fill()
      }
      if (!off && visible && !document.hidden) frame = requestAnimationFrame(paint)
    }
    function restart() {
      cancelAnimationFrame(frame)
      if (visible && !document.hidden) paint(performance.now())
    }
    const layout = new ResizeObserver(() => {
      const scale = Math.min(2, devicePixelRatio)
      w = canvas.clientWidth
      h = canvas.clientHeight
      canvas.width = w * scale
      canvas.height = h * scale
      ctx.setTransform(scale, 0, 0, scale, 0, 0)
      restart()
    })
    const view = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      restart()
    })
    layout.observe(canvas)
    view.observe(canvas)
    document.addEventListener('visibilitychange', restart)
    return () => {
      cancelAnimationFrame(frame)
      layout.disconnect()
      view.disconnect()
      document.removeEventListener('visibilitychange', restart)
    }
  }, [off])
  return <canvas ref={ref} className="pollen" aria-hidden="true" />
}
