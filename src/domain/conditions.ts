import type { Settings } from './platform'
import type { EventKind } from './types'

// Teaching model. Time is a percentage of the mode's base window, health is in points.
const locations = [
  { time: 0, damage: 0, recovery: 0, risk: 0 },
  { time: 10, damage: -2, recovery: -2, risk: 1 },
  { time: -15, damage: 3, recovery: -3, risk: 2 },
]
const media = [
  { time: 0, damage: 0, recovery: 0, risk: 0, water: 2, air: 2, kind: 'loam' },
  { time: -10, damage: 1, recovery: 5, risk: 1, water: 3, air: 1, kind: 'peat' },
  { time: -20, damage: 2, recovery: 3, risk: 1, water: 1, air: 3, kind: 'mineral' },
  { time: -25, damage: 4, recovery: 10, risk: 2, water: 3, air: 2, kind: 'hydro' },
]
const native: Record<string, { light: string; event: EventKind; ground?: string }> = {
  'picea-abies': { light: 'taiga', event: 'hail' },
  baobab: { light: 'savanna', event: 'drought', ground: 'sand' },
  sequoia: { light: 'coast', event: 'overwatering' },
  coffee: { light: 'canopy', event: 'disease', ground: 'humus' },
}

export function conditions(r: Settings & { speciesId?: string }) {
  const biome = native[r.speciesId ?? ''] ?? native['picea-abies']
  const h = locations[r.habitat] ?? locations[0],
    soil = media[r.soil] ?? media[0]
  const risk = h.risk + soil.risk
  const site: EventKind = r.habitat === 1 ? 'pests' : r.habitat === 2 ? 'disease' : biome.event
  const medium: EventKind = r.soil === 1 ? 'rot' : r.soil === 2 || r.soil === 3 ? 'drought' : site
  const sand = r.soil === 0 && biome.ground === 'sand'
  return {
    tier: risk === 0 ? 'оптимально' : risk <= 2 ? 'допустимо' : 'рискованно',
    time: 100 + h.time + soil.time,
    damage: h.damage + soil.damage + (r.difficultyMode === 'realistic' ? 5 : 0),
    recovery: 15 + h.recovery + soil.recovery,
    primary: medium,
    secondary: site,
    light: r.habitat === 1 ? 'nursery' : r.habitat === 2 ? 'shade' : biome.light,
    ground: r.soil === 0 && biome.ground ? biome.ground : soil.kind,
    water: sand ? 1 : soil.water,
    air: sand ? 3 : soil.air,
  }
}
