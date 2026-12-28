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
    : Array.from(root.querySelectorAll<HTMLElement>('[data-reveal]'), (anchor) => {
        const animation = animate(Array.from(anchor.children), {
          autoplay: false,
          opacity: [0.04, 1],
          translateY: [42, 0],
          duration: 800,
          delay: stagger(96),
          ease: 'outQuad',
        })
        return { anchor, animation, previous: -1 }
      })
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
    const positions = tracks.map(({ anchor }) => anchor.getBoundingClientRect().top)
    opening?.seek(exit * opening.duration)
    tracks.forEach((t, i) => {
      const progress = Math.min(1, Math.max(0, (height - positions[i]) / (height * 0.29)))
      if (t.previous !== progress) {
        t.animation.seek(progress * t.animation.duration)
        t.previous = progress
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
    tracks.forEach((t) => t.animation.revert())
  }
}
