import { animate } from 'animejs'

// One canvas per mounted storm. Static rendering uses the same particles at rest.
function hail(canvas: HTMLCanvasElement, moving: boolean, kind: string) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return () => {}
  const context = ctx
  const particles = Array.from({ length: moving ? 132 : 52 }, (_, i) => ({
    x: Math.random(),
    y: Math.random(),
    depth: 0.45 + Math.random() * 0.55,
    streak: moving && i % 3 !== 0,
  }))
  let width = 0,
    height = 0,
    frame = 0,
    last = 0
  function draw(now: number) {
    const dt = last ? Math.min(50, now - last) : 0
    last = now
    context.clearRect(0, 0, width, height)
    for (const p of particles) {
      const step = p.depth * dt * (['hail', 'overwatering'].includes(kind) ? 0.64 : 0.012)
      p.x = (p.x + 1 - (step * 0.32) / width) % 1
      p.y = (p.y + step / height) % 1
      const x = p.x * width,
        y = p.y * height
      context.beginPath()
      if (kind !== 'hail') {
        const wet = kind === 'overwatering',
          root = kind === 'rot',
          pests = kind === 'pests'
        const px = wet ? x : width * (0.32 + p.x * 0.36)
        const py = root ? height * (0.64 + p.y * 0.23) : wet ? y : height * (0.15 + p.y * 0.45)
        if (kind === 'cultural_felling') {
          context.fillStyle = '#ffbe6270'
          context.fillRect(px, height * 0.58, 9, 2)
        } else {
          context.ellipse(px, py, 3 * p.depth, (wet ? 14 : 5) * p.depth, wet ? 0.22 : 0, 0, Math.PI * 2)
          context.fillStyle = wet ? '#bcdffb99' : pests ? '#241909' : root ? '#3a1a0b99' : '#d19738ad'
          context.fill()
        }
        continue
      }
      if (p.streak) {
        const length = 28 * p.depth
        context.moveTo(x, y)
        context.lineTo(x + length * 0.32, y - length)
        context.strokeStyle = 'rgba(230,247,255,.62)'
        context.lineWidth = p.depth * 1.15
        context.stroke()
        continue
      }
      const r = (moving ? 4.5 : 5.5) * p.depth
      context.moveTo(x - r, y)
      context.lineTo(x - 0.3 * r, y - r)
      context.lineTo(x + 0.85 * r, y - 0.55 * r)
      context.lineTo(x + 0.65 * r, y + 0.5 * r)
      context.lineTo(x - 0.3 * r, y + r)
      context.closePath()
      context.fillStyle = '#c6e4f2'
      context.fill()
      context.beginPath()
      context.moveTo(x - r, y)
      context.lineTo(x - 0.3 * r, y - r)
      context.lineTo(x + 0.85 * r, y - 0.55 * r)
      context.lineTo(x, y + 0.2 * r)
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

export function mountWeather(crown: HTMLElement, canvas: HTMLCanvasElement | null, kind = 'hail') {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  let dispose = () => {}
  function update() {
    dispose()
    if (document.hidden) return
    const moving = !reduce.matches
    const stop = canvas && hail(canvas, moving, kind)
    const amplitude = canvas ? 2 : 0.65
    const sway =
      moving &&
      animate(crown, {
        skewX: [-amplitude, amplitude],
        scaleY: [1, 1.004],
        duration: canvas ? 1300 : 3900,
        alternate: true,
        loop: true,
        ease: 'inOutSine',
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
