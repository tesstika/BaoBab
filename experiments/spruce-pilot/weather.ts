import { animate } from 'animejs'

// One canvas per mounted storm. Static rendering uses the same particles at rest.
function hail(canvas: HTMLCanvasElement, moving: boolean) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return () => {}
  const context = ctx
  const particles = Array.from({ length: 95 }, () => ({
    x: Math.random(), y: Math.random(), depth: 0.4 + Math.random() * 0.6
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
      context.moveTo(x, y)
      context.lineTo(x + p.depth * 5, y - p.depth * 15)
      context.strokeStyle = 'rgba(255,255,255,.55)'
      context.lineWidth = p.depth * 2
      context.stroke()
      context.beginPath()
      context.arc(x, y, p.depth * 3.5, 0, Math.PI * 2)
      context.fillStyle = '#fff'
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
