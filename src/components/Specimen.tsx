import { useEffect, useRef, useState } from 'react'
import { animate, spring } from 'animejs'
import { asset } from '../assets/speciesAssets'
import { useReduced, bounce } from './motion'
import { mountOrbit } from './orbit'

export function Specimen({ image, latin, origin }: { image: string; latin: string; origin: string }) {
  return (
    <span className="sheet">
      <img src={image} alt={latin} draggable={false} />
      <span className="imprint">
        <i>{latin}</i>
        <span>{origin}</span>
      </span>
    </span>
  )
}

const stages = [
  'Посадка семени',
  'Прорастание семени',
  'Молодой росток',
  'Развитие саженца',
  'Молодое дерево',
  'Взрослое дерево',
]
export function BotanicalOrbit({ theme }: { theme: string }) {
  const [stage, set] = useState(6)
  const button = useRef<HTMLButtonElement>(null)
  const off = useReduced()
  const pulse = useRef(0)
  const rotation = useRef({ x: -0.22, y: 0 })
  const drag = useRef({ id: -1, x: 0, y: 0, time: 0, vx: 0, vy: 0, travel: 0 })
  const inertia = useRef<ReturnType<typeof animate> | null>(null)
  useEffect(() => {
    const stop = mountOrbit(button.current!.querySelector('canvas')!, rotation.current, pulse, off)
    return () => {
      stop()
      inertia.current?.cancel()
    }
  }, [theme, off])
  useEffect(() => {
    if (off) return
    const growth = animate(button.current!.querySelector('img')!, {
      scale: [0.85, 1],
      opacity: [0.12, 1],
      ease: bounce,
    })
    return () => {
      growth.revert()
    }
  }, [stage, off])
  function choose(n: number) {
    set(n)
    pulse.current = performance.now()
  }
  function finish(e: React.PointerEvent<HTMLButtonElement>) {
    const d = drag.current
    if (d.id !== e.pointerId) return
    d.id = -1
    const el = e.currentTarget
    el.removeAttribute('data-drag')
    el.style.removeProperty('--tilt-x')
    el.style.removeProperty('--tilt-y')
    if (off || d.travel < 5 || e.type === 'pointercancel') return
    const r = rotation.current
    const drift = Math.max(0, 1 - (e.timeStamp - d.time) / 120) * 155
    inertia.current = animate(r, {
      x: r.x + d.vx * drift,
      y: r.y + d.vy * drift,
      ease: spring({ stiffness: 58, damping: 13 }),
    })
  }
  return (
    <div className="showcase">
      <button
        ref={button}
        className="orbit"
        aria-label="Следующая стадия роста ели"
        data-stage={stage}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return
          inertia.current?.cancel()
          e.currentTarget.setPointerCapture(e.pointerId)
          e.currentTarget.dataset.drag = ''
          drag.current = {
            id: e.pointerId,
            x: e.clientX,
            y: e.clientY,
            time: e.timeStamp,
            vx: 0,
            vy: 0,
            travel: 0,
          }
        }}
        onPointerMove={(e) => {
          if (!e.isPrimary) return
          const el = e.currentTarget,
            d = drag.current
          if (d.id === e.pointerId) {
            const dx = e.clientX - d.x,
              dy = e.clientY - d.y,
              dt = Math.max(8, e.timeStamp - d.time)
            d.travel += Math.hypot(dx, dy)
            if (!off) {
              const factor = 5 / el.clientWidth
              rotation.current.y += dx * factor
              rotation.current.x -= dy * factor
              d.vx = Math.max(-0.012, Math.min(0.012, (-dy * factor) / dt))
              d.vy = Math.max(-0.012, Math.min(0.012, (dx * factor) / dt))
            }
            d.x = e.clientX
            d.y = e.clientY
            d.time = e.timeStamp
          }
          if (off) return
          const box = el.getBoundingClientRect()
          const tilt = (u: number) => Math.max(-10, Math.min(10, 20 * (u - 0.5))) + 'deg'
          el.style.setProperty('--tilt-y', tilt((e.clientX - box.left) / box.width))
          el.style.setProperty('--tilt-x', tilt((box.bottom - e.clientY) / box.height))
        }}
        onPointerUp={finish}
        onPointerCancel={finish}
        onLostPointerCapture={finish}
        onPointerLeave={(e) => {
          e.currentTarget.style.removeProperty('--tilt-x')
          e.currentTarget.style.removeProperty('--tilt-y')
        }}
        onClick={(e) => {
          if (e.detail === 0 || drag.current.travel < 5) choose((stage % 6) + 1)
        }}
      >
        <canvas className="pollen" aria-hidden="true" />
        <Specimen image={asset('picea-abies', stage)} latin="Picea abies" origin={'FIG. 0' + stage} />
      </button>
      <div className="stage-rail" role="group" aria-label="Стадии роста">
        {stages.map((s, i) => (
          <button
            key={s}
            onClick={() => choose(i + 1)}
            title={s}
            aria-label={'0' + (i + 1) + ' · ' + s}
            aria-pressed={i + 1 === stage}
          >
            0{i + 1}
          </button>
        ))}
      </div>
      <div className="gesture" aria-live="polite">
        <span className="sr-only">{stages[stage - 1]}</span>Потяните, чтобы вращать · Нажмите, чтобы вырастить
        · 01–06
      </div>
    </div>
  )
}
