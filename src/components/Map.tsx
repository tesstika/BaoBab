import { useEffect, useRef } from 'react'
import { trace, useReduced } from './motion'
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
export function WorldMap({
  plants,
  open,
  active = 0,
}: {
  active?: number
  plants: Plant[]
  open?: (p: Plant) => void
}) {
  const ref = useRef<SVGSVGElement>(null)
  const off = useReduced()
  useEffect(() => trace(ref.current!, '.range'), [active, off])
  const p = plants[active]
  // Connect representative sites in each biome along a great circle.
  const extent: Record<string, number[]> = {
    'picea-abies': [12, 64],
    coffee: [-45, -20],
    baobab: [-14, 13],
    sequoia: [-124.3, 42],
  }
  const arc =
    extent[p.speciesId] && path({ type: 'LineString', coordinates: [[p.lon, p.lat], extent[p.speciesId]] })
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
      <svg ref={ref} viewBox="0 0 1000 525" aria-hidden="true">
        <path d={path(sphere)!} fill="var(--ocean)" stroke="var(--strong)" />
        <path d={land} stroke="var(--coast)" strokeWidth=".65" fill="var(--land)" />
        <path d={grid} stroke="var(--coast)" opacity=".4" strokeWidth=".65" fill="none" />
        <circle
          key={'ring' + active}
          className="locator"
          cx={projection([p.lon, p.lat])![0]}
          cy={projection([p.lon, p.lat])![1]}
          r="38"
          fill="none"
          stroke="var(--copper)"
          strokeDasharray="2 5"
        />
        {arc && (
          <path key={active} className="range" d={arc} fill="none" stroke="var(--copper)" strokeWidth="2.5" />
        )}
      </svg>
      {pins.map(({ p, i, x, y, label, grown }) => {
        const [a, b] = projection([x, y])!
        return (
          <button
            key={p.speciesId + grown}
            data-lit={active === i}
            className={grown ? 'cultivated' : ''}
            style={{ left: a / 10 + '%', top: b / 5.25 + '%' }}
            aria-label={p.name + ' · ' + label}
            title={p.name + ' · ' + label}
            disabled={!open}
            onClick={() => open?.(p)}
          >
            {String(i + 1).padStart(2, '0')}
          </button>
        )
      })}
    </div>
  )
}
