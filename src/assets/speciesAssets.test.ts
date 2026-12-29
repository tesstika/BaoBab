import { describe, expect, it } from 'vitest'
import { plants } from '../content/catalog'
import { plates } from '../content/plates'
import { notes } from '../content/organNotes'
import { soilMasks } from '../content/soilMasks'
import { conditions, soils } from '../domain/conditions'
import { asset, speciesAssets } from './speciesAssets'

describe('museum plates', () => {
  const sources = import.meta.glob('./*.{webp,jpg,png}')
  it('registers a cutaway below every stem joint and keeps the original medium at index zero', () => {
    for (const p of plants) {
      const masks = soilMasks[p.speciesId]
      expect(masks).toHaveLength(p.stages.length)
      for (const [i, mask] of masks.entries()) {
        const plate = plates[p.speciesId][i + 1]
        const back = mask.back.split(' ').map((pair) => pair.split(',').map(Number))
        if (plate.cut) expect(Math.min(...back.map(([, y]) => y))).toBeGreaterThan(plate.cut.joint * 5)
        expect(mask.base[1][1]).toBeCloseTo(plate.base * 5, -1)
        expect(mask.rim.every(([, y], j) => y < mask.base[j][1])).toBe(true)
      }
      const grounds = new Set()
      for (const [soil, label] of soils(p).entries()) {
        const c = conditions({
          speciesId: p.speciesId,
          habitat: 0,
          soil,
          timeMode: 'virtual',
          difficultyMode: 'forgiving',
        })
        grounds.add(c.ground)
        if (!soil) {
          expect(label).toBe(p.soil)
          expect(c.override).toBeUndefined()
        } else {
          expect(c.override).toBe(c.ground)
          expect(notes[label]).toBeTruthy()
        }
      }
      expect(grounds.size).toBe(6)
    }
  })
  for (const { speciesId: id, stages } of plants) {
    it(`${id} resolves every lesson to a distinct local study`, () => {
      const expected = id === 'picea-abies' ? 6 : 4
      expect(stages).toHaveLength(expected)
      expect(speciesAssets[id]).toHaveLength(expected)
      const urls = stages.map((_, i) => asset(id, i + 1))
      expect(new Set(urls).size).toBe(expected)
      for (const url of urls) expect(url).toMatch(/\.(webp|jpg)$/)
    })
    it(`${id} has a labelled anatomy and focus note for each stage`, () => {
      for (let n = 1; n <= stages.length; n++) {
        const { collar, organs, base } = plates[id][n]
        expect(base).toBeGreaterThan(collar[1])
        expect(organs.length).toBeGreaterThanOrEqual(2)
        for (const [label, x, y] of organs) {
          expect(notes[label]?.trim().length).toBeGreaterThan(0)
          expect(Math.min(x, y)).toBeGreaterThan(0)
          expect(Math.max(x, y)).toBeLessThan(100)
        }
      }
    })
    it(`${id} keeps the seed whole and bends only above the collar`, () => {
      expect(plates[id][1].cut).toBeUndefined()
      for (let n = 2; n <= stages.length; n++) {
        const { cut, collar } = plates[id][n]
        expect(cut!.edge.length).toBeGreaterThan(3)
        expect(cut!.edge.every(([, y]) => y < collar[1])).toBe(true)
        expect(cut!.edge.some(([, y]) => y === cut!.joint)).toBe(true)
      }
    })
  }
  it('ships exactly the referenced files, including one complete redwood and no obsolete study', () => {
    const paths = plants.flatMap((p) =>
      p.stages.map(
        (_, i) =>
          './' +
          asset(p.speciesId, i + 1)
            .split('/')
            .pop(),
      ),
    )
    expect(asset('sequoia', 4)).toMatch(/sequoia-stage4\.webp$/)
    expect(asset('baobab', 4)).toMatch(/baobab-plate\.webp$/)
    expect(asset('coffee', 4)).toMatch(/coffee-plate\.webp$/)
    expect(paths.sort()).toEqual(Object.keys(sources).sort())
  })
})
