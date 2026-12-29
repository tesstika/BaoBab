import type { Plant, Settings } from './platform'
import type { EventKind } from './types'

// Teaching model. Time is a percentage of the mode's base window, health is in points.
const locations = [
  { time: 0, damage: 0, recovery: 0, risk: 0 },
  { time: 10, damage: -2, recovery: -2, risk: 1 },
  { time: -15, damage: 3, recovery: -3, risk: 2 },
]
const media = {
  peat: {
    name: 'Торфяная смесь',
    time: -10,
    damage: 1,
    recovery: 5,
    risk: 1,
    water: 3,
    air: 1,
    event: 'rot',
  },
  mineral: {
    name: 'Минерально-перлитный субстрат',
    time: -20,
    damage: 2,
    recovery: 3,
    risk: 1,
    water: 1,
    air: 3,
    event: 'drought',
  },
  hydro: {
    name: 'Гидропонный модуль',
    time: -25,
    damage: 4,
    recovery: 10,
    risk: 2,
    water: 3,
    air: 2,
    event: 'drought',
  },
  sand: {
    name: 'Песчаная почва',
    time: -18,
    damage: 3,
    recovery: 1,
    risk: 2,
    water: 1,
    air: 3,
    event: 'drought',
  },
  humus: {
    name: 'Вулканический гумус',
    time: -5,
    damage: 1,
    recovery: 6,
    risk: 1,
    water: 3,
    air: 2,
    event: 'rot',
  },
  loam: {
    name: 'Лесной суглинок',
    time: -8,
    damage: 2,
    recovery: 2,
    risk: 1,
    water: 2,
    air: 2,
    event: 'overwatering',
  },
} as const
export type Medium = keyof typeof media
const native: Record<string, { light: string; event: EventKind; ground: Medium }> = {
  'picea-abies': { light: 'taiga', event: 'hail', ground: 'loam' },
  baobab: { light: 'savanna', event: 'drought', ground: 'sand' },
  sequoia: { light: 'coast', event: 'overwatering', ground: 'loam' },
  coffee: { light: 'canopy', event: 'disease', ground: 'humus' },
}

// Preserve the original save indices 0–3. Offer the other natural media
// without duplicating this species' native substrate.
function choices(ground: Medium): Medium[] {
  return [
    ground,
    'peat',
    'mineral',
    'hydro',
    ground === 'sand' ? 'loam' : 'sand',
    ground === 'humus' ? 'loam' : 'humus',
  ]
}
export function soils(p: Plant) {
  return choices(native[p.speciesId]?.ground ?? 'loam').map((kind, i) =>
    i === 0 ? p.soil : media[kind].name,
  )
}

export function conditions(r: Settings & { speciesId?: string }) {
  const biome = native[r.speciesId ?? ''] ?? native['picea-abies']
  const h = locations[r.habitat] ?? locations[0],
    ground = choices(biome.ground)[r.soil] ?? biome.ground
  const soil = media[ground]
  const override = ground === biome.ground ? undefined : ground
  const effect = override ? soil : { time: 0, damage: 0, recovery: 0, risk: 0 }
  const risk = h.risk + effect.risk
  const site: EventKind = r.habitat === 1 ? 'pests' : r.habitat === 2 ? 'disease' : biome.event
  return {
    tier: risk === 0 ? 'оптимально' : risk <= 2 ? 'допустимо' : 'рискованно',
    time: 100 + h.time + effect.time,
    damage: h.damage + effect.damage + (r.difficultyMode === 'realistic' ? 5 : 0),
    recovery: 15 + h.recovery + effect.recovery,
    primary: override ? soil.event : site,
    secondary: site,
    light: r.habitat === 1 ? 'nursery' : r.habitat === 2 ? 'shade' : biome.light,
    ground,
    override,
    water: soil.water,
    air: soil.air,
  }
}
