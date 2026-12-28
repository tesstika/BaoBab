// Seed the canopy once with a spiral of florets and undulating latitude rows.
const spores = Array.from({ length: 2200 }, (_, i) => {
  const ring = i >= 1300
  const t = ring ? ((i % 100) * Math.PI) / 50 : i * 2.39996323
  const h = ring
    ? (Math.floor((i - 1300) / 100) - 4) * 0.194 + 0.045 * Math.sin(t * 3)
    : 1 - (2 * (i + 0.5)) / 1300
  const radius = Math.sqrt(1 - h * h) * (ring ? 1.02 : 0.94 + 0.11 * Math.sin(i * 53))
  return {
    x: Math.cos(t) * radius,
    y: h,
    z: Math.sin(t) * radius,
    size: ring ? 1 : 0.65 + (i % 7) * 0.15,
    moss: ring ? i < 1700 : i % 3 === 0,
  }
})

export function mountOrbit(
  canvas: HTMLCanvasElement,
  r: { x: number; y: number },
  pulse: { current: number },
  off: boolean,
) {
  const ctx = canvas.getContext('2d')!
  const style = getComputedStyle(canvas)
  const gold = style.getPropertyValue('--copper'),
    moss = style.getPropertyValue('--moss')
  let frame = 0,
    visible = false,
    w = 0,
    h = 0,
    last = 0,
    ambient = 0
  function paint(time: number) {
    ctx.clearRect(0, 0, w, h)
    const age = pulse.current ? (time - pulse.current) / 850 : 2
    const yaw = r.y + ambient,
      pitch = r.x + Math.sin(ambient) * 0.12
    const cy = Math.cos(yaw),
      sy = Math.sin(yaw),
      cx = Math.cos(pitch),
      sx = Math.sin(pitch)
    const size = Math.min(w, h) * (0.424 + 0.006 * Math.cos(ambient * 6))
    for (const p of spores) {
      const x = p.x * cy + p.z * sy,
        z = p.z * cy - p.x * sy
      const y = p.y * cx - z * sx,
        depth = z * cx + p.y * sx
      const ripple = age >= 0 && age < 1 ? Math.max(0, 1 - Math.abs(y - 1.3 + age * 2.6) * 4) : 0
      const scale = size * (1 + 0.11 * depth + 0.09 * ripple)
      const radius = p.size * (0.88 + 0.34 * depth + ripple) * Math.min(1, w / 480)
      ctx.globalAlpha = Math.min(1, 0.62 + 0.32 * depth + ripple)
      ctx.fillStyle = p.moss ? moss : gold
      ctx.beginPath()
      ctx.arc(w / 2 + x * scale * 1.1, h / 2 + y * scale, radius, 0, Math.PI * 2)
      ctx.fill()
    }
    const orientation = r.y.toFixed(5) + ',' + r.x.toFixed(5)
    if (canvas.dataset.rotation !== orientation) canvas.dataset.rotation = orientation
  }
  function tick(time: number) {
    ambient += Math.min(40, time - last) * 0.00012
    last = time
    paint(time)
    frame = requestAnimationFrame(tick)
  }
  function resize() {
    w = canvas.clientWidth
    h = canvas.clientHeight
    const dpr = Math.min(devicePixelRatio, 2)
    canvas.width = w * dpr
    canvas.height = h * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    paint(performance.now())
  }
  function sync() {
    cancelAnimationFrame(frame)
    if (!off && visible && !document.hidden) frame = requestAnimationFrame(tick)
  }
  const view = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    sync()
  })
  const bounds = new ResizeObserver(resize)
  bounds.observe(canvas)
  view.observe(canvas)
  document.addEventListener('visibilitychange', sync)
  return () => {
    cancelAnimationFrame(frame)
    bounds.disconnect()
    view.disconnect()
    document.removeEventListener('visibilitychange', sync)
  }
}
