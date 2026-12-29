import { useEffect, useRef, useState } from 'react'
import { animate, spring } from 'animejs'

import { useReduced } from './motion'
import { mountOrbit } from './orbit'
import { asset } from '../assets/speciesAssets'

const clampPitch = (x: number) => Math.max(-1.16, Math.min(0.38, x))
const stages = [
  'Посадка семени',
  'Прорастание семени',
  'Молодой росток',
  'Развитие саженца',
  'Молодое дерево',
  'Взрослое дерево',
]
export function HeroParticleSpruce() {
  const [stage, set] = useState(6)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [fallback, setFallback] = useState(false)
  const [toolsOpen, showTools] = useState(false)
  const tools = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!toolsOpen) return
    function dismiss(e: PointerEvent) {
      if (!tools.current?.contains(e.target as Node)) showTools(false)
    }
    document.addEventListener('pointerdown', dismiss, true)
    return () => document.removeEventListener('pointerdown', dismiss, true)
  }, [toolsOpen])
  const off = useReduced()
  const sculpture = useRef<ReturnType<typeof mountOrbit>>(null)
  const rotation = useRef({ x: -0.22, y: 0 })
  const drag = useRef({ id: -1, x: 0, y: 0, time: 0, vx: 0, vy: 0, travel: 0 })
  const inertia = useRef<ReturnType<typeof animate> | null>(null)
  useEffect(() => {
    if (!canvas.current) return
    const engine = mountOrbit(canvas.current, rotation.current, off, stage)
    sculpture.current = engine
    if (!engine) {
      setFallback(true)
      return
    }
    return () => {
      engine.stop()
      inertia.current?.cancel()
    }
  }, [off])
  function choose(n: number) {
    set(n)
    sculpture.current?.morph(n)
  }
  function tilt(delta: number) {
    inertia.current?.cancel()
    const r = rotation.current
    const to = delta ? { x: clampPitch(r.x + delta), y: r.y } : { x: -0.22, y: 0 }
    if (off) {
      Object.assign(r, to)
      sculpture.current?.morph(stage)
    } else inertia.current = animate(r, { ...to, duration: 280, ease: 'outCubic' })
  }
  function finish(e: React.PointerEvent<HTMLButtonElement>) {
    const d = drag.current
    if (d.id !== e.pointerId) return
    d.id = -1
    const el = e.currentTarget
    el.removeAttribute('data-drag')
    if (off || d.travel < 5 || e.type === 'pointercancel') return
    const r = rotation.current
    const drift = Math.max(0, 1 - (e.timeStamp - d.time) / 120) * 155
    inertia.current = animate(r, {
      x: clampPitch(r.x + d.vx * drift),
      y: r.y + d.vy * drift,
      ease: spring({ stiffness: 58, damping: 16 }),
    })
  }
  return (
    <div className="showcase">
      <button
        className="orbit"
        aria-label="Следующая стадия роста ели"
        data-stage={stage}
        onPointerDown={(e) => {
          if (fallback || !e.isPrimary || e.button !== 0) return
          inertia.current?.cancel()
          if (e.pointerType !== 'touch') {
            e.currentTarget.setPointerCapture(e.pointerId)
            e.currentTarget.dataset.drag = ''
          }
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
            if (e.pointerType === 'touch' && !el.hasAttribute('data-drag')) {
              if (Math.abs(dx) < 6 || Math.abs(dx) <= Math.abs(dy)) return
              el.setPointerCapture(e.pointerId)
              el.dataset.drag = ''
            }
            d.travel += Math.hypot(dx, dy)
            if (!off) {
              const factor = 5 / el.clientWidth
              rotation.current.y += dx * factor
              const pitch = factor * (e.pointerType === 'touch' ? 1.35 : 1)
              rotation.current.x = clampPitch(rotation.current.x - dy * pitch)
              d.vx = Math.max(-0.012, Math.min(0.012, (-dy * pitch) / dt))
              d.vy = Math.max(-0.012, Math.min(0.012, (dx * factor) / dt))
            }
            d.x = e.clientX
            d.y = e.clientY
            d.time = e.timeStamp
          }
        }}
        onPointerUp={finish}
        onPointerCancel={finish}
        onLostPointerCapture={finish}
        onClick={(e) => {
          if (e.detail === 0 || drag.current.travel < 5) choose((stage % 6) + 1)
        }}
      >
        {fallback ? (
          <img alt="" draggable={false} src={asset('picea-abies', stage)} />
        ) : (
          <canvas ref={canvas} className="pollen" aria-hidden="true" />
        )}
      </button>
      {!fallback && (
        <div
          className="tilt"
          ref={tools}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              showTools(false)
              tools.current?.querySelector('button')?.focus()
            }
          }}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) showTools(false)
          }}
        >
          <button
            type="button"
            aria-label="Наклон модели"
            aria-expanded={toolsOpen}
            aria-controls="tilt-controls"
            onClick={() => showTools(!toolsOpen)}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <path d="M21 19H4L19 4M13 19a9 9 0 0 0-2.6-6.4" />
            </svg>
          </button>
          <div id="tilt-controls" role="group" aria-label="Управление наклоном" inert={!toolsOpen}>
            <button aria-label="Наклонить вверх" onClick={() => tilt(0.32)}>
              ↑
            </button>
            <button aria-label="Сбросить наклон" onClick={() => tilt(0)}>
              ↺
            </button>
            <button aria-label="Наклонить вниз" onClick={() => tilt(-0.32)}>
              ↓
            </button>
          </div>
        </div>
      )}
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
      <span className="sr-only" aria-live="polite">
        {stages[stage - 1]}
      </span>
      <div className="gesture">
        {!fallback && 'Тяните для вращения · '}Нажмите для роста · <b>01–06</b>
      </div>
    </div>
  )
}
