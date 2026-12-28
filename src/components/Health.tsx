import { useEffect, useRef } from 'react'
import { animate } from 'animejs'
import { Icon } from './Icon'
import type { RecordBook } from '../domain/platform'
import { useReduced } from './motion'
export function Health({ b, instant = false }: { b: RecordBook; instant?: boolean }) {
  const off = useReduced(),
    fill = useRef<HTMLElement>(null),
    numeric = useRef<HTMLElement>(null)
  const value = useRef({ health: b.health })
  useEffect(() => {
    const bar = fill.current!,
      n = numeric.current!,
      v = value.current
    function paint() {
      const health = Math.round(v.health)
      n.textContent = health + ' / 100'
      bar.style.width = v.health + '%'
      n.dataset.level = health >= 70 ? 'healthy' : health >= 40 ? 'amber' : 'low'
      bar.style.backgroundColor = health >= 70 ? '#3D9968' : health >= 40 ? '#D9A441' : '#D95338'
    }
    if (instant || off || v.health === b.health) {
      v.health = b.health
      paint()
      return
    }
    const a = animate(v, { health: b.health, onUpdate: paint, duration: 670, ease: 'outCubic' })
    return () => {
      a.cancel()
    }
  }, [b.health, off, instant])
  return (
    <>
      <div className="health">
        <Icon name="heart" />
        Здоровье <b ref={numeric} />
      </div>
      <div
        className="gauge"
        role="progressbar"
        aria-label="Здоровье"
        aria-valuenow={b.health}
        aria-valuemax={100}
        aria-valuemin={0}
      >
        <i ref={fill} />
      </div>
      <div className="supply">
        <Icon name="bottle" />
        Удобрения · {b.fertilizer}
      </div>
    </>
  )
}
