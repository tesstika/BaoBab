import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { asset } from '../assets/speciesAssets'
import type { conditions } from '../domain/conditions'
import { threats } from '../domain/platform'
import type { EventKind } from '../domain/types'
import { Icon } from './Icon'
import { mountWeather, sway } from './weather'
import { animate, stagger } from 'animejs'
import { bounce, trace, useReduced } from './motion'

import { plates } from '../content/plates'
import { SoilCutaway } from './SoilCutaway'

const Inspector = lazy(() => import('./Inspector'))

interface Scene {
  pulse?: string
  number: number
  title: string
  kind?: EventKind
  id: string
  latin: string
  image?: string
  damaged: boolean
  climate: ReturnType<typeof conditions>
  environment: string
  soilName: string
}

export function PlantRendererAdapter({
  pulse,
  number,
  title,
  kind,
  id,
  latin,
  image,
  damaged,
  climate,
  environment,
  soilName,
}: Scene) {
  const storm = !!kind
  const off = useReduced()
  const chamber = useRef<HTMLDivElement>(null)
  const [weather, setWeather] = useState(kind)
  useEffect(() => {
    if (kind || off) {
      setWeather(kind)
      return
    }
    const timer = setTimeout(() => setWeather(undefined), 720)
    return () => clearTimeout(timer)
  }, [kind, off])
  const crown = useRef<HTMLImageElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [inspecting, inspect] = useState(false)
  const [selected, select] = useState<number | null>(null)
  const source = image ?? asset(id, number)
  const plate = !image ? plates[id]?.[number] : undefined
  const cutaway =
    plate && climate.override ? { source, species: id, stage: number, medium: climate.override } : null
  const {
    collar: [cx, cy],
    width,
    base,
    organs: nativeOrgans,
    cut,
    detail,
  } = plate ?? { collar: [50, 62], width: 100, base: 89.5, organs: [] }

  // The second seed annotation marks the medium on every species plate.
  // Share the resolved label with both the plate and the Inspector.
  const organs = nativeOrgans.slice()
  if (number === 1 && cutaway && organs[1]) {
    const [, u, v, side] = organs[1]
    organs[1] = [soilName, u, v, side]
  }
  const organLabel = (index: number) =>
    kind === 'hail' && id === 'picea-abies' && number === 4 && index === 0
      ? 'Угроза для почки'
      : organs[index][0]
  // Spruce has a separately registered soil crop. For the other plates scale
  // both halves together, keeping the lowest corner above the caption.
  const baseline = (100 * 27.5) / (base - cy)
  const soilHeight = plate?.crownHeight ? baseline : Math.min(width, baseline)
  const crownHeight = plate?.crownHeight ?? soilHeight
  const joint = cut?.joint ?? cy
  const edge = (overlap: number) => cut?.edge.map(([u, v]) => u + '% ' + (v + overlap) + '%').join(',')
  const x = (u: number) => 50 + ((u - cx) * width) / 100
  const jointY = 62 + ((joint - cy) * soilHeight) / 100
  const y = (v: number, height = v < joint ? crownHeight : soilHeight) =>
    jointY + ((v - joint) * height) / 100
  // Number the pins from the apex down without changing the Inspector's tab order.
  const pins = organs.map((_, i) => i).sort((a, b) => organs[a][2] - organs[b][2])
  const layer = (height: number) => ({
    left: x(0) + '%',
    top: y(0, height) + '%',
    width: width + '%',
    height: height + '%',
    transformOrigin: cx + '% ' + cy + '%',
  })
  useEffect(() => (weather ? mountWeather(canvas.current!, weather) : undefined), [weather, off])
  useEffect(() => {
    if (!cut) return
    if (off) {
      crown.current!.style.transform = ''
      return
    }
    return sway(crown.current!, storm)
  }, [cut, storm, off])
  useEffect(() => {
    if (off) return
    const el = chamber.current!

    const stop = trace(el, '.leader path')
    const bloom = cut ? animate(crown.current!, { scaleY: [0.86, 1], ease: bounce }) : undefined
    return () => {
      stop?.()

      bloom?.cancel()
    }
  }, [off, cut])
  useEffect(() => {
    if (off || !pulse) return
    const glow = animate(chamber.current!.querySelector('.nutrients')!, {
      opacity: [0, 1, 1, 0],
      duration: 1880,
      ease: 'inOutQuad',
    })
    const a = animate(chamber.current!.querySelectorAll('.nutrients i'), {
      translateY: ['0px', '-260px'],
      opacity: [0, 1, 1, 0],
      scale: [0.4, 1.3, 0.6],
      delay: stagger(38),
      duration: 1300,
      ease: 'outQuad',
    })
    return () => {
      a.revert()
      glow.revert()
    }
  }, [pulse, off])
  return (
    <section className="specimen" data-species={id} aria-label="Ботаническая иллюстрация">
      <div
        data-light={climate.light}
        ref={chamber}
        className={'scene ' + (weather ?? 'day') + ' ' + (storm ? 'storm ' : '') + (damaged ? 'damage' : '')}
      >
        <div className="contours" />
        <div className="sky" />
        <div className="ruler" />
        {!damaged && !weather && !off && (
          <div className="day-motes" aria-hidden="true">
            {Array.from({ length: 16 }, (_, i) => (
              <i
                key={i}
                style={{
                  left: 7 + ((i * 37) % 86) + '%',
                  top: 24 + ((i * 29) % 50) + '%',
                  animationDelay: -i * 1.7 + 's',
                }}
              />
            ))}
          </div>
        )}
        <div className="plate" data-soil={climate.ground} data-joint={jointY}>
          <img
            className="roots"
            src={source}
            alt={title}
            style={{
              ...layer(soilHeight),
              clipPath: cut ? 'polygon(' + edge(-0.2) + ',100% 100%,0 100%)' : undefined,
            }}
          />
          {cutaway && <SoilCutaway {...cutaway} style={layer(soilHeight)} />}
          {cut && (
            <img
              className="crown"
              src={source}
              alt=""
              ref={crown}
              style={{
                ...layer(crownHeight),
                transformOrigin: cx + '% ' + joint + '%',
                clipPath: 'polygon(' + edge(0.16) + ',100% 0,0 0)',
              }}
            />
          )}
        </div>
        <canvas ref={canvas} aria-hidden="true" />
        <div className="nutrients" aria-hidden="true">
          {Array.from({ length: 24 }, (_, i) => (
            <i key={i} style={{ left: 50 + Math.sin(i * 7) * 10 + '%', top: 68 + (i % 7) * 2 + '%' }} />
          ))}
        </div>
        <div className="weather">
          <Icon name={storm ? 'hail' : 'sun'} />
          <span>
            {environment} · {kind ? threats[kind] : 'Дневной свет'}
          </span>
        </div>
        <button className="zoom" aria-label="Увеличить иллюстрацию" onClick={() => inspect(true)}>
          <Icon name="zoom" />
        </button>
        <div className="annotations">
          {number === 1 && organs.length > 0 && (
            <div className="seed-detail" aria-hidden="true">
              <img
                src={source}
                alt=""
                style={{ width: detail && detail + '%', transform: 'translate(-' + cx + '%, -' + cy + '%)' }}
              />
              {cutaway && (
                <SoilCutaway
                  {...cutaway}
                  style={{ width: (detail ?? 930) + '%', transform: 'translate(-' + cx + '%, -' + cy + '%)' }}
                />
              )}
            </div>
          )}
          {pins.map((i, order) => {
            const [name, u, v, side] = organs[i]
            const left = x(u)
            const right = side === 'right'
            const label = organLabel(i)
            // Leave room for the ruler on the left and zoom control in the upper right.
            const inset =
              id !== 'picea-abies' ? (right ? 28 : 48) : !right ? 66 : i === 0 && number >= 4 ? 92 : 44
            const offset = right ? left - 50 : 50 - left
            return (
              <div
                key={name}
                className={'organ ' + side}
                style={{
                  top: y(v) + '%',
                  [side === 'right' ? 'left' : 'right']: (right ? left : 100 - left) + '%',
                  width: `calc(50cqw - ${inset}px - ${offset}%)`,
                }}
              >
                <span className="leader">
                  <span>{label}</span>
                  <svg viewBox="0 0 100 1" preserveAspectRatio="none" aria-hidden="true">
                    <path d={right ? 'M0 0.5H100' : 'M100 0.5H0'} stroke="currentColor" />
                  </svg>
                </span>
                <button
                  className="pin"
                  aria-label={label}
                  aria-pressed={selected === i}
                  onClick={() => select(i)}
                >
                  {order + 1}
                </button>
              </div>
            )
          })}
        </div>
        <div className="caption">
          Рис. 0{number} · {latin}
        </div>
        {selected !== null && organs[selected] && (
          <output className="organ-name">{organLabel(selected)}</output>
        )}
        {(storm || damaged) && (
          <div className="warning">{damaged ? 'Есть повреждения' : 'Требуется уход'}</div>
        )}
      </div>
      <div className="substrate" data-ground={climate.ground}>
        <i aria-hidden="true" />
        <strong>{soilName}</strong>
        <span>
          Влага <b>{climate.water}/3</b>
        </span>
        <span>
          Воздух <b>{climate.air}/3</b>
        </span>
      </div>
      {inspecting && (
        <Suspense fallback={null}>
          <Inspector
            seed={number === 1}
            source={source}
            cutaway={cutaway && <SoilCutaway {...cutaway} />}
            title={title}
            latin={latin}
            organs={organs}
            close={() => inspect(false)}
          />
        </Suspense>
      )}
      <div className="legend" role="group" aria-label="Части растения">
        {pins.map((i, order) => (
          <button key={organs[i][0]} aria-pressed={selected === i} onClick={() => select(i)}>
            <b>{order + 1}</b>
            {organLabel(i)}
          </button>
        ))}
      </div>
    </section>
  )
}
