import { context2D } from './canvas'

// The cloud has a fixed topology. Every index has a destination in every
// life stage, including the soil and spores, so mid-flight reversals are safe.
const tau = Math.PI * 2
export const specimenCount = 3280
const colors = [
  '#8A6A4B',
  '#C39865',
  '#625040',
  '#67B87B',
  '#A4D99B',
  '#388460',
  '#EDE4CF',
  '#E5B254',
  '#D97845',
  '#A3AE65',
  '#E5B254',
  '#67B87B',
]
type Point = { x: number; y: number; z: number; size: number; ink: number }
export function sculpture(stage: number) {
  let seed = 73
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const noise = () => random() - 0.5
  const a: Point[] = []
  const ground = [0, -0.17, -0.075, 0.005, 0.12, 0.17, 0.19][stage]
  const half = [0, 0.445, 0.425, 0.39, 0.353, 0.327, 0.31][stage]
  const depth = half * 1.59
  function dot(x: number, y: number, z: number, size: number, ink: number) {
    a.push({ x, y: ground + y, z, size, ink })
  }
  // Cutaway: straight courses around the edges, porous walls, rough moss bed.
  for (let side = 0; side < 4; side++) {
    const cos = Math.cos((side * tau) / 4),
      sin = Math.sin((side * tau) / 4)
    for (let i = 0; i < 188; i++) {
      const u = i < 100 ? (i % 50) / 49 : i < 124 ? 0 : random()
      const v = i < 50 ? 0 : i < 100 ? 1 : i < 124 ? (i - 100) / 24 : random()
      const x = half * (u * 2 - 1),
        z = half * (1 + 0.024 * noise())
      dot(
        x * cos - z * sin,
        v * depth + noise() * 0.009,
        x * sin + z * cos,
        i < 120 ? 1.55 : 1.55 + random() * 1.35,
        i < 50 ? (random() < 0.45 ? 3 : 9) : i < 120 ? 1 : random() < 0.4 ? 2 : 0,
      )
    }
  }
  for (let i = 0; i < 210; i++) {
    dot(
      (random() * 2 - 1) * half,
      noise() * 0.028,
      (random() * 2 - 1) * half,
      1 + random() * 2.2,
      random() < 0.5 ? 9 : 5,
    )
  }
  // Root groups diverge from a central axis with fine secondary rootlets.
  for (let i = 0; i < 418; i++) {
    const group = Math.floor(i / 38),
      index = i % 38
    const fork = stage >= 3 && index >= 28
    const u = stage < 3 ? index / 37 : fork ? 0.38 + (index - 28) * 0.043 : index / 27
    const theta = group * 2.39996 + 0.15 * Math.sin(6 * u + group)
    const spread = stage === 2 ? 0.045 : stage === 3 ? 0.34 : stage === 4 ? 0.65 : stage === 5 ? 0.79 : 0.96
    const radius = half * spread * (group === 0 ? 0.12 : 0.35 + (0.63 * (group % 4)) / 3) * Math.pow(u, 0.7)
    const stagger = fork ? (u - 0.38) * 0.33 : group % 3 === 0 ? 0 : Math.max(0, u - 0.45) * 0.13
    const y =
      depth *
      u *
      (group === 0 ? 0.98 : 0.52 + (0.38 * (group % 5)) / 4) *
      (stage === 2 ? 0.62 : stage === 4 ? 0.81 : 1)
    if (stage === 1 || (stage === 2 && group >= 3) || (stage === 3 && group > 6)) {
      dot((random() * 2 - 1) * half, random() * depth, (random() * 2 - 1) * half, 1.3, 2)
    } else
      dot(
        Math.sin(theta) * radius + Math.sin(9 * u) * 0.022 + stagger * Math.sin(group),
        y,
        Math.cos(theta) * radius + noise() * 0.008 + stagger * Math.cos(group),
        fork ? 1.26 : 2.28 - u * 1.12,
        6,
      )
  }
  const height = [0, 0.14, 0.33, 0.595, 0.77, 0.94, 1.125][stage]
  const tiers = [0, 0, 0, 1, 3, 5, 8][stage]
  // Juvenile stages repurpose spare needles as finer humus and moss grains.
  for (let i = 0; i < 1900; i++) {
    const t = random(),
      theta = random() * tau
    if (i > stage * 240 && stage < 4) {
      const x = (random() * 2 - 1) * half
      if (i % 3 === 0) dot(x, noise() * 0.027, (random() * 2 - 1) * half, 1.4, random() < 0.5 ? 5 : 9)
      else dot(x, random() * depth, (random() * 2 - 1) * half, 1.15, random() < 0.45 ? 0 : 2)
    } else if (stage === 1) {
      const wing = i > 80
      const width = Math.sin(Math.PI * t) * 0.082
      if (wing) dot(t * 0.32, -0.035 - t * 0.21 + width * noise(), width * noise(), 1.7, t < 0.35 ? 8 : 7)
      else dot(0.12 * noise(), -0.045 + 0.07 * noise(), 0.065 * noise(), 2.9, i % 2 ? 7 : 8)
    } else if (stage === 2) {
      const bend = Math.max(0, (t - 0.57) / 0.43) * Math.PI * 1.2
      const stem = Math.min(1, t / 0.57)
      const x = 0.14 * (1 - Math.cos(bend)) - 0.04 * Math.sin(stem * Math.PI)
      dot(
        x + noise() * 0.036,
        -height * stem - 0.121 * Math.sin(bend) + noise() * 0.03,
        noise() * 0.04,
        1.6 + random(),
        t > 0.935 ? 7 : t < 0.19 ? 6 : i % 2 ? 3 : 4,
      )
    } else if (i < 190) {
      const radius = (0.009 + 0.004 * (stage - 3)) * (1.15 - t * 0.96)
      dot(
        radius * Math.cos(theta),
        -height * t,
        radius * Math.sin(theta),
        stage === 3 ? 1.8 : 2.2,
        i % 4 === 0 ? 1 : stage === 3 ? 3 : 7,
      )
    } else if (stage === 3) {
      const angle = ((i % 9) * tau) / 9
      const length = 0.32 * t
      dot(
        Math.cos(angle) * length + noise() * 0.022,
        -height + 0.09 * t - 0.035 * Math.sin(t * Math.PI) + noise() * 0.022,
        Math.sin(angle) * length,
        2,
        i % 2 ? 3 : 4,
      )
    } else if (stage === 6 && i >= 1792) {
      const n = i % 6,
        angle = n * 2.4
      const radius = 0.133 + 0.042 * (n % 3) + Math.sin(theta) * 0.016
      dot(
        radius * Math.cos(angle),
        -height * (0.84 - (n % 3) * 0.116) + t * 0.085,
        radius * Math.sin(angle),
        2.6,
        i % 5 ? 8 : 7,
      )
    } else {
      // Radial boughs droop at the shoulders and lift again at the tips.
      const tier = (i - 190) % tiers
      const level = tier / tiers,
        branch = Math.floor((i - 190) / tiers) % 7
      const angle = (branch * tau) / 7 + tier * 2.39996 + noise() * 0.064
      const u = t ** 0.72
      const length =
        (stage === 4 ? 0.405 : stage === 5 ? 0.47 : 0.548) *
        (1 - level * 0.89) *
        (0.92 + 0.09 * Math.sin(branch * 7 + tier))
      const radius = u * length,
        offset = noise() * 0.085 * (1 - level * 0.68)
      const droop = stage === 4 ? -0.135 * u : (0.16 * u + 0.048 * Math.sin(u * 3.4)) * (1 - level * 0.65)
      const y = -height * (0.26 + level * 0.78) + droop + noise() * 0.023 - 0.058 * Math.pow(random(), 3)
      dot(
        radius * Math.cos(angle) - offset * Math.sin(angle),
        y,
        radius * Math.sin(angle) + offset * Math.cos(angle),
        1.65 + random() * 1.37,
        u > 0.9 ? 4 : i % 5 < 2 ? 5 : 3,
      )
    }
  }
  seed = 167
  for (let i = 0; i < 350; i++) {
    const y = 1 - (2 * (i + 0.5)) / 350,
      angle = i * 2.39996,
      radius = Math.sqrt(1 - y * y)
    a.push({
      x: radius * Math.cos(angle),
      y,
      z: radius * Math.sin(angle),
      size: 0.92 + random() * 0.92,
      ink: 10 + (i % 2),
    })
  }

  // Two inclined great circles trace the volume even at oblique viewing angles.
  for (const tilt of [-0.48, 0.72]) {
    for (let i = 0; i < 85; i++) {
      const angle = (tau * i) / 85
      const radial = Math.sin(angle) * 0.97
      a.push({
        x: Math.cos(angle) * 0.97,
        y: radial * Math.sin(tilt),
        z: radial * Math.cos(tilt),
        size: i % 5 === 0 ? 1.8 : 1.04,
        ink: tilt < 0 ? 10 : 11,
      })
    }
  }
  return a
}

// Bake a raised cosine with a transparent rim. Its half-intensity core is
// about 40% of the stamp width, even for the smallest grains in the ring.
function makeStamp(color: string) {
  const tile = document.createElement('canvas')
  tile.width = tile.height = 24
  const brush = context2D(tile)
  if (!brush) return null
  const falloff = brush.createRadialGradient(12, 12, 0, 12, 12, 12)
  for (let i = 0; i <= 16; i++) {
    const r = i / 16
    const intensity = ((1 + Math.cos(Math.PI * r)) / 2) ** 1.65
    falloff.addColorStop(
      r,
      color +
        Math.round(255 * intensity)
          .toString(16)
          .padStart(2, '0'),
    )
  }
  brush.fillStyle = falloff
  brush.fillRect(0, 0, 24, 24)
  return tile
}

export function pigment(depth: number, radius: number, halo: number, ring: boolean) {
  const front = Math.max(0, Math.min(1, (depth + 0.38) / 0.6))
  return {
    alpha: Math.min(1, Math.max(0, ring ? 0.72 + 0.21 * depth : 0.87 + 0.11 * depth)),
    radius: Math.hypot(2.4, radius * (1.6 + 0.28 * depth)),
    glow: 0.075 * halo * front * front * (3 - 2 * front),
  }
}

function cloud(stage: number) {
  return sculpture(stage).map((p) => {
    const weights = new Float32Array(colors.length)
    weights[p.ink] = 1
    return { ...p, weights, glow: [4, 7, 8].includes(p.ink) ? 1 : 0 }
  })
}

export function mountOrbit(
  canvas: HTMLCanvasElement,
  r: { x: number; y: number },
  off: boolean,
  stage: number,
) {
  const context = context2D(canvas)
  if (!context) return null
  const ctx = context
  const stamps: HTMLCanvasElement[] = []
  for (const color of colors) {
    const stamp = makeStamp(color)
    if (!stamp) return null
    stamps.push(stamp)
  }

  let target = cloud(stage),
    start = target,
    current = target.map((p) => ({ ...p })),
    begin = -Infinity
  let frame = 0,
    visible = false,
    w = 0,
    h = 0,
    last = 0,
    ambient = 0
  canvas.dataset.particles = String(target.length)
  // Paint in permanent point order. Depth modulates opacity instead of swapping
  // overlapping specks when two depths cross.
  function paint(time: number) {
    ctx.clearRect(0, 0, w, h)
    const age = Math.min(1, Math.max(0, (time - begin) / 1050))
    const yaw = r.y + 0.61 + ambient,
      pitch = r.x + 0.42
    const size = Math.min(w, h) * 0.462
    const cx = Math.cos(pitch),
      sx = Math.sin(pitch)
    let cy = Math.cos(yaw),
      sy = Math.sin(yaw),
      low = Infinity,
      high = -Infinity,
      sum = 0
    for (let i = 0; i < current.length; i++) {
      const p = current[i],
        dst = target[i]
      if (age < 1) {
        const t = Math.min(1, Math.max(0, age * 1.26 - (0.26 * ((i * 47) % 113)) / 112))
        const u = t * t * (3 - 2 * t),
          swirl = Math.sin(Math.PI * t) * (i < 962 ? 0.08 : 0.54)
        const x = start[i].x + (dst.x - start[i].x) * u,
          z = start[i].z + (dst.z - start[i].z) * u
        p.x = x * Math.cos(swirl) + z * Math.sin(swirl)
        p.z = z * Math.cos(swirl) - x * Math.sin(swirl)
        p.y = start[i].y + (dst.y - start[i].y) * u - 0.085 * Math.sin(Math.PI * t)
        p.size = start[i].size + (dst.size - start[i].size) * u
        p.glow = start[i].glow + (dst.glow - start[i].glow) * u
        // Keep the blended palette when a second morph interrupts this one.
        for (let j = 0; j < stamps.length; j++)
          p.weights[j] = start[i].weights[j] * (1 - u) + dst.weights[j] * u
      } else if (start !== target) Object.assign(p, dst)
      if (i === specimenCount) {
        cy = Math.cos(yaw + ambient * 2)
        sy = Math.sin(yaw + ambient * 2)
      }
      const x = p.x * cy + p.z * sy,
        z = p.z * cy - p.x * sy
      const y = p.y * cx - z * sx,
        depth = z * cx + p.y * sx
      const scale = size * (1 + 0.083 * depth)
      const px = w * 0.5 + x * scale * (i >= specimenCount ? 1.12 : 1)
      const py = h * 0.5 + y * scale
      if (i < specimenCount) {
        low = Math.min(low, py)
        high = Math.max(high, py)
        sum += py
      }
      const { alpha, radius, glow } = pigment(
        depth,
        p.size * Math.max(0.59, size / 293),
        p.glow,
        i >= specimenCount,
      )
      const diameter = radius * 2
      const opacity = Math.min(1, alpha + glow)
      if (age === 1) {
        ctx.globalAlpha = opacity
        ctx.drawImage(stamps[p.ink], px - radius, py - radius, diameter, diameter)
      } else {
        for (let j = 0; j < stamps.length; j++) {
          if (!p.weights[j]) continue
          ctx.globalAlpha = opacity * p.weights[j]
          ctx.drawImage(stamps[j], px - radius, py - radius, diameter, diameter)
        }
      }
    }
    if (age === 1) start = target
    canvas.dataset.rotation = r.y.toFixed(5) + ',' + r.x.toFixed(5)
    canvas.dataset.height = (high - low).toFixed(2)
    canvas.dataset.centroid = (sum / specimenCount).toFixed(2)
    canvas.dataset.progress = age.toFixed(4)
  }
  function tick(time: number) {
    ambient += Math.min(40, time - last) * 0.000062
    last = time
    paint(time)
    frame = requestAnimationFrame(tick)
  }
  function resize() {
    const dpr = Math.min(devicePixelRatio, 2)
    if (w === canvas.clientWidth && h === canvas.clientHeight && canvas.width === Math.floor(w * dpr)) return
    w = canvas.clientWidth
    h = canvas.clientHeight
    canvas.width = w * dpr
    canvas.height = h * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.imageSmoothingEnabled = true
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
  resize()
  return {
    morph(n: number) {
      start = current.map((p) => ({ ...p, weights: p.weights.slice() }))
      target = cloud(n)
      begin = off ? -Infinity : performance.now()
      paint(performance.now())
    },
    stop() {
      cancelAnimationFrame(frame)
      bounds.disconnect()
      view.disconnect()
      document.removeEventListener('visibilitychange', sync)
    },
  }
}
