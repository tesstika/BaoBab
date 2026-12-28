import { useEffect, useRef, useState } from 'react'
import { animate } from 'animejs'
import { useReduced } from './motion'

export type View = { k: number; x: number; y: number }
const home = { k: 1, x: 0, y: 0 }
const limit = (v: number, b: number) => Math.max(-b, Math.min(v, b))
// Coordinates are fractions of the viewport, independent of pixel density.
export function useCamera(max: number, wheelNeedsCtrl: boolean) {
  const viewport = useRef<HTMLDivElement>(null)
  const [view, set] = useState(home)
  const pos = useRef({ ...home }),
    goal = useRef(home),
    animation = useRef<ReturnType<typeof animate> | null>(null)
  const drag = useRef({ id: -1, x: 0, y: 0, vx: 0, vy: 0, time: 0 })
  const off = useReduced()
  function move(next: View, instant = false) {
    const k = Math.max(1, Math.min(max, next.k))
    const bound = (k - 1) * 0.5
    const to = { k, x: limit(next.x, bound), y: limit(next.y, bound) }
    goal.current = to
    animation.current?.cancel()
    if (off || instant) {
      Object.assign(pos.current, to)
      set(to)
      return
    }
    animation.current = animate(pos.current, {
      ...to,
      ease: 'outCubic',
      duration: 490,
      onUpdate: () => set({ ...pos.current }),
      onComplete: () => set(to),
    })
  }
  function zoom(k: number, x = 0, y = 0) {
    const cur = goal.current
    const scale = Math.min(max, Math.max(1, k)) / cur.k
    move({ k, x: x + (cur.x - x) * scale, y: y + (cur.y - y) * scale })
  }
  useEffect(() => {
    const el = viewport.current
    if (!el) return
    const wheel = (e: WheelEvent) => {
      if (wheelNeedsCtrl && !e.ctrlKey) return
      e.preventDefault()
      const box = el.getBoundingClientRect()
      zoom(
        goal.current.k * Math.exp(-e.deltaY * 0.002),
        (e.clientX - box.left) / box.width - 0.5,
        (e.clientY - box.top) / box.height - 0.5,
      )
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => {
      el.removeEventListener('wheel', wheel)
      animation.current?.cancel()
    }
  }, [off, wheelNeedsCtrl, max])
  function release(e: React.PointerEvent) {
    const d = drag.current
    if (d.id !== e.pointerId) return
    d.id = -1
    const drift = off || e.type === 'pointercancel' ? 0 : Math.max(0, 100 - (e.timeStamp - d.time))
    move({ ...pos.current, x: pos.current.x + d.vx * drift, y: pos.current.y + d.vy * drift })
  }
  const bind = {
    ref: viewport,
    'data-scale': view.k,
    'data-x': view.x,
    'data-y': view.y,
    style: { touchAction: view.k > 1 ? 'none' : 'pan-y', cursor: view.k > 1 ? 'grab' : 'auto' },
    onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
      if (!e.isPrimary || e.button !== 0 || pos.current.k <= 1 || (e.target as Element).closest('button'))
        return
      animation.current?.cancel()
      e.currentTarget.setPointerCapture(e.pointerId)
      drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, vx: 0, vy: 0, time: e.timeStamp }
    },
    onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
      const d = drag.current
      if (d.id !== e.pointerId) return
      const dx = (e.clientX - d.x) / e.currentTarget.clientWidth,
        dy = (e.clientY - d.y) / e.currentTarget.clientHeight
      const dt = Math.max(12, e.timeStamp - d.time)
      move({ ...pos.current, x: pos.current.x + dx, y: pos.current.y + dy }, true)
      Object.assign(d, { x: e.clientX, y: e.clientY, vx: dx / dt, vy: dy / dt, time: e.timeStamp })
    },
    onPointerUp: release,
    onPointerCancel: release,
    onLostPointerCapture: release,
    onKeyDown(e: React.KeyboardEvent) {
      const keys: Record<string, number[]> = {
        ArrowLeft: [1, 0],
        ArrowRight: [-1, 0],
        ArrowUp: [0, 1],
        ArrowDown: [0, -1],
      }
      const step = keys[e.key]
      if (!step || view.k <= 1) return
      e.preventDefault()
      move({ ...view, x: view.x + 0.12 * step[0], y: view.y + 0.12 * step[1] })
    },
  }
  return {
    view,
    move,
    zoom,
    bind,
    home: () => move(home),
    transform: 'translate(' + view.x * 100 + '%,' + view.y * 100 + '%) scale(' + view.k + ')',
  }
}
