import { animate } from 'animejs'

// One canvas per mounted storm. Static rendering uses the same particles at rest.
function hail(canvas: HTMLCanvasElement, moving: boolean) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return () => {}
  const context = ctx
  const particles = Array.from({ length: moving ? 132 : 52 }, (_, i) => ({
    x: Math.random(), y: Math.random(), depth: 0.45 + Math.random() * 0.55,
    streak: moving && i % 3 !== 0
  }))
  let width = 0, height = 0, frame = 0, last = 0
  function draw(now: number) {
    const dt = last ? Math.min(50, now - last) : 0
    last = now
    context.clearRect(0, 0, width, height)
    for (const p of particles) {
      const step = p.depth * dt * .64
      p.x = (p.x + 1 - step * .32 / width) % 1
      p.y = (p.y + step / height) % 1
      const x = p.x * width, y = p.y * height
      context.beginPath()
      if (p.streak) {
        const length = 28 * p.depth
        context.moveTo(x, y)
        context.lineTo(x + length * .32, y - length)
        context.strokeStyle = 'rgba(230,247,255,.62)'
        context.lineWidth = p.depth * 1.15
        context.stroke()
        continue
      }
      const r = (moving ? 4.5 : 5.5) * p.depth
      context.moveTo(x - r, y)
      context.lineTo(x - .3*r, y - r)
      context.lineTo(x + .85*r, y - .55*r)
      context.lineTo(x + .65*r, y + .5*r)
      context.lineTo(x - .3*r, y + r)
      context.closePath()
      context.fillStyle = '#c6e4f2'
      context.fill()
      context.beginPath()
      context.moveTo(x - r, y)
      context.lineTo(x - .3*r, y - r)
      context.lineTo(x + .85*r, y - .55*r)
      context.lineTo(x, y + .2*r)
      context.fillStyle = '#faffff'
      context.fill()
    }
    if (moving) frame = requestAnimationFrame(draw)
  }
  const resize = new ResizeObserver(() => {
    cancelAnimationFrame(frame)
    width = Math.max(1, canvas.clientWidth)
    height = Math.max(1, canvas.clientHeight)
    const scale = Math.min(2, window.devicePixelRatio)
    canvas.width = Math.floor(width * scale)
    canvas.height = Math.floor(height * scale)
    ctx.setTransform(scale, 0, 0, scale, 0, 0)
    draw(performance.now())
  })
  resize.observe(canvas)
  return () => {
    resize.disconnect()
    cancelAnimationFrame(frame)
    canvas.width = canvas.height = 0
  }
}

export function mountWeather(crown: HTMLElement, canvas: HTMLCanvasElement | null) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  let dispose = () => {}
  function update() {
    dispose()
    if (document.hidden) return
    const moving = !reduce.matches
    const stop = canvas && hail(canvas, moving)
    const amplitude = canvas ? 2 : 0.65
    const sway = moving && animate(crown, {
      skewX: [-amplitude, amplitude], scaleY: [1, 1.004],
      duration: canvas ? 1300 : 3900, alternate: true, loop: true, ease: 'inOutSine'
    })
    dispose = () => {
      if (sway) sway.revert()
      stop?.()
    }
  }
  update()
  document.addEventListener('visibilitychange', update)
  reduce.addEventListener('change', update)
  return () => {
    document.removeEventListener('visibilitychange', update)
    reduce.removeEventListener('change', update)
    dispose()
  }
}
