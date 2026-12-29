import { animate, stagger } from 'animejs'

// Keep the anchor stationary. Only its children move, so reading geometry on
// the return journey gives exactly the same progress as on the way down.
export function scrollMotion(root: HTMLElement, off: boolean, highlight: (index: number) => void) {
  const steps = Array.from(root.querySelectorAll<HTMLElement>('.preview'))
  const intro = off
    ? null
    : animate(root.querySelectorAll('.lead > *,.showcase'), {
        opacity: [0, 1],
        translateY: [22, 0],
        delay: stagger(60),
        duration: 640,
        ease: 'outCubic',
      })
  // Scrub the entire opening group separately from the initial line entrance.
  const lead = root.querySelector<HTMLElement>('.lead')!
  const opening = off
    ? null
    : animate(lead, {
        autoplay: false,
        opacity: [1, 0],
        translateY: [0, -48],
        duration: 1000,
        ease: 'inQuad',
      })
  const tracks = off
    ? []
    : Array.from(root.querySelectorAll<HTMLElement>('[data-reveal]'), (anchor) => ({
        anchor,
        children: Array.from(anchor.children) as HTMLElement[],
        previous: Infinity,
      }))
  let frame = 0,
    current = -1
  function sync() {
    frame = 0
    const height = window.innerHeight
    let active = 0
    steps.forEach((s, i) => {
      if (s.getBoundingClientRect().top <= height * 0.51) active = i
    })
    if (active !== current) {
      current = active
      highlight(active)
    }
    const exit = Math.max(0, Math.min(1, window.scrollY / (height * 0.65)))
    const positions = tracks.map(({ anchor }) => anchor.getBoundingClientRect())
    opening?.seek(exit * opening.duration)
    tracks.forEach(({ children, previous }, i) => {
      const rect = positions[i]
      // Read the nearest edge of a stationary box. The centre of a tall section stays visible.
      const distance = Math.min(height - rect.top, rect.bottom)
      const span = height * 0.28
      const t = Math.max(0, Math.min(1, distance / span))
      const offset = (1 - t * t * (3 - 2 * t)) * (rect.bottom < height - rect.top ? -1 : 1)
      if ((Math.abs(previous - offset) < 0.001 && offset !== 0) || previous === offset) return
      tracks[i].previous = offset
      for (const child of children) {
        child.style.opacity = String(1 - 0.95 * Math.abs(offset))
        child.style.transform = offset === 0 ? '' : 'translateY(' + offset * 32 + 'px)'
      }
    })
  }
  function queue() {
    if (off) sync()
    else if (!frame) frame = requestAnimationFrame(sync)
  }
  const resize = new ResizeObserver(queue)
  resize.observe(root)
  window.addEventListener('scroll', queue, { passive: true })
  window.addEventListener('resize', queue)
  sync()
  return () => {
    resize.disconnect()
    cancelAnimationFrame(frame)
    window.removeEventListener('scroll', queue)
    window.removeEventListener('resize', queue)
    intro?.revert()
    opening?.revert()
    for (const { children } of tracks)
      for (const child of children) {
        child.style.removeProperty('opacity')
        child.style.removeProperty('transform')
      }
  }
}
