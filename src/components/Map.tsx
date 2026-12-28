import { geoNaturalEarth1, geoPath, geoGraticule10 } from 'd3-geo'
import { feature } from 'topojson-client'
import type { Topology } from 'topojson-specification'
import atlas from 'world-atlas/countries-110m.json'
import type { Plant } from '../domain/platform'
const sphere = { type: 'Sphere' } as const
const projection = geoNaturalEarth1().fitExtent(
  [
    [10, 10],
    [990, 515],
  ],
  sphere,
)
const path = geoPath(projection)
const land = path(feature(atlas as unknown as Topology, 'countries'))!
const grid = path(geoGraticule10())!
export function WorldMap({ plants, open }: { plants: Plant[]; open?: (p: Plant) => void }) {
  const pins = plants.map((p, i) => ({ p, i, x: p.lon, y: p.lat, label: p.region, grown: false }))
  const coffee = plants.findIndex((p) => p.speciesId === 'coffee')
  if (coffee >= 0)
    pins.push({
      p: plants[coffee],
      i: coffee,
      x: -45,
      y: -20,
      label: 'Культивирование в Бразилии',
      grown: true,
    })
  return (
    <div className="map" aria-label="Интерактивная карта мира">
      <svg viewBox="0 0 1000 525" aria-hidden="true">
        <path d={path(sphere)!} fill="#efeae0" stroke="#ad9d80" />
        <path d={land} stroke="#b6a989" strokeWidth=".65" fill="#e2dac8" />
        <path d={grid} stroke="#998363" opacity=".4" strokeWidth=".65" fill="none" />
      </svg>
      {pins.map(({ p, i, x, y, label, grown }) => {
        const [a, b] = projection([x, y])!
        return (
          <button
            key={p.speciesId + grown}
            className={grown ? 'cultivated' : ''}
            style={{ left: a / 10 + '%', top: b / 5.25 + '%' }}
            aria-label={p.name + ' · ' + label}
            title={p.name + ' · ' + label}
            disabled={!open}
            onClick={() => open?.(p)}
          >
            {i + 1}
          </button>
        )
      })}
    </div>
  )
}
