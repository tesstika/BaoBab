import { describe, it, expect } from 'vitest'
import { sculpture, specimenCount } from './orbit'

describe('Particle sculpture', () => {
  const stages = [1, 2, 3, 4, 5, 6].map(sculpture)
  it('keeps stable indices and valid coordinates for each morph', () => {
    for (const stage of stages) {
      expect(stage).toHaveLength(3800)
      expect(stage.every(({ x, y, z, size }) => [x, y, z, size].every(Number.isFinite) && size > 0)).toBe(
        true,
      )
      expect(stage.slice(specimenCount)).toEqual(stages[0].slice(specimenCount))
    }
  })
  it('shows a radicle only after germination and more roots as the tree develops', () => {
    const roots = stages.map((points) => points.filter((p) => p.ink === 6).length)
    expect(roots[0]).toBe(0)
    expect(roots[1]).toBeGreaterThan(0)
    expect(roots[5]).toBeGreaterThan(roots[1])
  })
  it('extends the crown from seed to a full spire with suspended cones', () => {
    const tips = stages.map((points) => Math.min(...points.slice(0, specimenCount).map((p) => p.y)))
    expect(tips).toEqual([...tips].sort((a, b) => b - a))
    expect(stages[4].some((p) => p.ink === 8)).toBe(false)
    expect(stages[5].some((p) => p.ink === 8 && p.y < 0)).toBe(true)
  })
})
