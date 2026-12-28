import { useEffect, useState } from 'react'
import { animate, spring, stagger, svg } from 'animejs'

export const reduced = matchMedia('(prefers-reduced-motion: reduce)')
export function useReduced() {
  const [off, set] = useState(reduced.matches)
  useEffect(() => {
    const sync = () => set(reduced.matches)
    reduced.addEventListener('change', sync)
    return () => reduced.removeEventListener('change', sync)
  }, [])
  return off
}
export const bounce = spring({ stiffness: 180, damping: 21 })
export function trace(root: Element, selector: string) {
  const paths = Array.from(root.querySelectorAll<SVGPathElement>(selector))
  if (!paths.length || reduced.matches) return
  const animation = animate(svg.createDrawable(paths), {
    draw: ['0 0', '0 1'],
    duration: 800,
    delay: stagger(80),
    ease: 'outCubic',
  })
  return () => {
    animation.revert()
  }
}
export function depth(el: HTMLElement, scroll = false) {
  const coarse = matchMedia('(pointer:coarse)')
  let x = 0,
    y = 0
  function paint() {
    const drift =
      scroll && !coarse.matches && !reduced.matches
        ? Math.max(-80, Math.min(80, el.getBoundingClientRect().top * -0.16))
        : 0
    el.style.setProperty('--dx', x + 'px')
    el.style.setProperty('--dy', y + drift + 'px')
    el.style.setProperty('--rx', -y * 0.13 + 'deg')
    el.style.setProperty('--ry', x * 0.13 + 'deg')
  }
  function move(e: PointerEvent) {
    if (coarse.matches || reduced.matches) return
    const r = el.getBoundingClientRect()
    x = 40 * ((e.clientX - r.left) / r.width - 0.5)
    y = 40 * ((e.clientY - r.top) / r.height - 0.5)
    paint()
  }
  function leave() {
    x = y = 0
    paint()
  }
  el.addEventListener('pointermove', move)
  el.addEventListener('pointerleave', leave)
  if (scroll && !coarse.matches) window.addEventListener('scroll', paint, { passive: true })
  return () => {
    for (const key of ['--dx', '--dy', '--rx', '--ry']) el.style.removeProperty(key)
    el.removeEventListener('pointermove', move)
    el.removeEventListener('pointerleave', leave)
    window.removeEventListener('scroll', paint)
  }
}

// The same sliding underline follows route links and each local tab strip.
export function followActive(strip: HTMLElement) {
  function sync() {
    const item = strip.querySelector<HTMLElement>('[aria-current],[aria-pressed=true]')
    strip.style.setProperty('--line-left', (item?.offsetLeft ?? 0) + 'px')
    strip.style.setProperty('--line-width', (item?.offsetWidth ?? 0) + 'px')
  }
  const changes = new MutationObserver(sync)
  changes.observe(strip, {
    subtree: true,
    attributes: true,
    attributeFilter: ['aria-current', 'aria-pressed'],
    childList: true,
  })
  const resize = new ResizeObserver(sync)
  resize.observe(strip)
  sync()
  return () => {
    changes.disconnect()
    resize.disconnect()
  }
}
