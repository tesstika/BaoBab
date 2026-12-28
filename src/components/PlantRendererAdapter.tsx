import { useEffect, useRef, useState } from 'react'
import { asset } from '../assets/speciesAssets'
import { threats } from '../domain/platform'
import type { EventKind } from '../domain/types'
import { Icon } from './Icon'
import { mountWeather, sway } from './weather'
import { animate, stagger } from 'animejs'
import { bounce, trace, useReduced } from './motion'

import { Inspector } from './Inspector'
interface Plate {
  source: string
  collar: [number, number]
  width: number
  crownHeight: number
  base: number
  organs: [name: string, x: number, y: number, side: 'left' | 'right'][]
}

// Coordinates are percentages in the source artwork. Base marks the lower soil corner.
const plates: Record<number, Plate> = {
  1: {
    source: asset('picea-abies', 1),
    // Use the centre of the sowing spot before a collar exists.
    collar: [48.45, 65.25],
    width: 100,
    crownHeight: 100,
    base: 92,
    organs: [
      ['Крылатое семя', 48.45, 65.25, 'right'],
      ['Гумусовый слой', 31, 71.4, 'left'],
    ],
  },
  2: {
    source: asset('picea-abies', 2),
    collar: [48.1, 65.15],
    width: 100,
    crownHeight: 100,
    base: 92,
    organs: [
      ['Подсемядольное колено', 48.1, 58.8, 'right'],
      ['Зародышевый корешок', 46.4, 76.8, 'left'],
    ],
  },
  3: {
    source: asset('picea-abies', 3),
    collar: [49.1, 64.9],
    width: 100,
    crownHeight: 100,
    base: 92,
    organs: [
      ['Семядольная хвоя', 64.1, 33.6, 'right'],
      ['Главный корень', 46.4, 76, 'left'],
    ],
  },
  4: {
    source: asset('picea-abies', 4),
    collar: [49.2, 64.5],
    width: 100,
    crownHeight: 100,
    base: 92,
    organs: [
      ['Верхушечная почка', 50, 9.5, 'right'],
      ['Боковой побег', 25, 47, 'left'],
      ['Боковые корни', 65, 79, 'right'],
    ],
  },
  5: {
    source: asset('picea-abies', 5),
    collar: [49.4, 65],
    width: 93,
    crownHeight: 96,
    base: 93.7,
    organs: [
      ['Мутовка побегов', 49, 24, 'right'],
      ['Главный ствол', 49, 61, 'left'],
      ['Разветвлённые корни', 59, 75, 'right'],
    ],
  },
  6: {
    source: asset('picea-abies', 6),
    collar: [50, 66],
    width: 103,
    crownHeight: 93,
    base: 91.7,
    organs: [
      ['Шишки в верхней кроне', 53.4, 17, 'right'],
      ['Ярусные ветви', 26, 43, 'left'],
      ['Опорные корни', 54, 69, 'right'],
    ],
  },
}

// Cut only through bare stem above the moss. Points follow the negative
// space between lowest branches and the upper silhouette of the ground.
const cuts: Record<number, { joint: number; edge: number[][] }> = {
  2: {
    joint: 59.5,
    edge: [
      [0, 46],
      [42, 46],
      [45, 58],
      [47, 59.5],
      [49.6, 59.5],
      [51, 58],
      [59, 58],
      [61, 46],
      [100, 46],
    ],
  },
  3: {
    joint: 59.4,
    edge: [
      [0, 51],
      [40, 54],
      [47, 59.4],
      [52, 59.4],
      [60, 54],
      [100, 51],
    ],
  },
  4: {
    joint: 59.75,
    edge: [
      [0, 56],
      [26, 58],
      [43, 59.75],
      [56, 59.75],
      [68, 59.7],
      [73, 57],
      [100, 55],
    ],
  },
  5: {
    joint: 60.5,
    edge: [
      [0, 55],
      [26, 58],
      [40, 61],
      [46, 60.5],
      [54, 60.5],
      [60, 61],
      [73, 58.8],
      [100, 55],
    ],
  },
  6: {
    joint: 61.7,
    edge: [
      [0, 56],
      [25, 62.2],
      [37, 62.8],
      [46, 61.7],
      [54, 61.7],
      [62, 62.8],
      [75, 62.8],
      [100, 57],
    ],
  },
}
const companionOrgans: Record<string, Plate['organs']> = {
  baobab: [
    ['Крона', 70, 21, 'right'],
    ['Плод баобаба', 34, 43, 'left'],
    ['Запасающий ствол', 59, 55, 'right'],
  ],
  sequoia: [
    ['Боковой побег', 25, 34, 'left'],
    ['Главный ствол', 52, 48, 'right'],
    ['Опорные корни', 43, 69, 'left'],
  ],
  coffee: [
    ['Цветки кофе', 75, 38, 'right'],
    ['Плоды кофе', 39, 49, 'left'],
    ['Боковые корни', 60, 80, 'right'],
  ],
}
interface Scene {
  pulse?: string
  number: number
  title: string
  kind?: EventKind
  id: string
  latin: string
  image?: string
  damaged: boolean
  substrate: string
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
  substrate,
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
  const generic: Plate = {
    source: image ?? asset(id, number),
    collar: [50, 62],
    width: 100,
    crownHeight: 100,
    base: 89.5,
    organs: image ? [] : (companionOrgans[id] ?? []),
  }
  const crown = useRef<HTMLImageElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [inspecting, inspect] = useState(false)
  const [selected, select] = useState<number | null>(null)
  const {
    source,
    collar: [cx, cy],
    width,
    crownHeight,
    base,
    organs,
  } = (id === 'picea-abies' && !image && plates[number]) || generic
  const organLabel = (index: number) =>
    kind === 'hail' && id === 'picea-abies' && number === 4 && index === 0
      ? 'Угроза для почки'
      : organs[index][0]
  // Match collar (50%, 62%) and soil baseline (89.5%) across all six crops.
  const soilHeight = (100 * 27.5) / (base - cy)
  const cut = id === 'picea-abies' && !image ? cuts[number] : undefined
  const joint = cut?.joint ?? cy
  const edge = (overlap: number) => cut?.edge.map(([u, v]) => u + '% ' + (v + overlap) + '%').join(',')
  const x = (u: number) => 50 + ((u - cx) * width) / 100
  const jointY = 62 + ((joint - cy) * soilHeight) / 100
  const y = (v: number, height = v < joint ? crownHeight : soilHeight) =>
    jointY + ((v - joint) * height) / 100
  const layer = (height: number) => ({
    left: x(0) + '%',
    top: y(0, height) + '%',
    width: width + '%',
    height: height + '%',
    transformOrigin: cx + '% ' + cy + '%',
  })
  useEffect(() => (weather ? mountWeather(canvas.current!, weather) : undefined), [weather, off])
  useEffect(() => {
    if (off) {
      crown.current!.style.transform = ''
      return
    }
    if (cut) return sway(crown.current!, storm)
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
    <section className="specimen" aria-label="Ботаническая иллюстрация">
      <div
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
        <div className="plate" data-soil={substrate} data-joint={jointY}>
          <img
            className="roots"
            src={source}
            alt={title}
            style={{
              ...layer(soilHeight),
              clipPath: cut ? 'polygon(' + edge(-0.2) + ',100% 100%,0 100%)' : undefined,
            }}
          />
          <img
            className="crown"
            src={source}
            alt=""
            ref={crown}
            style={{
              ...layer(crownHeight),
              transformOrigin: cx + '% ' + joint + '%',
              clipPath: cut ? 'polygon(' + edge(0.16) + ',100% 0,0 0)' : undefined,
              visibility: cut ? 'visible' : 'hidden',
            }}
          />
        </div>
        <canvas ref={canvas} aria-hidden="true" />
        <div className="nutrients" aria-hidden="true">
          {Array.from({ length: 24 }, (_, i) => (
            <i key={i} style={{ left: 50 + Math.sin(i * 7) * 10 + '%', top: 68 + (i % 7) * 2 + '%' }} />
          ))}
        </div>
        <div className="weather">
          <Icon name={storm ? 'hail' : 'sun'} />
          {kind ? threats[kind] : 'Дневной свет'}
        </div>
        <button className="zoom" aria-label="Увеличить иллюстрацию" onClick={() => inspect(true)}>
          <Icon name="zoom" />
        </button>
        <div className="annotations">
          {id === 'picea-abies' && number === 1 && organs.length > 0 && (
            <div className="seed-detail" aria-hidden="true">
              <img src={source} alt="" style={{ transform: 'translate(-' + cx + '%, -' + cy + '%)' }} />
            </div>
          )}
          {organs.map(([name, u, v, side], i) => {
            const left = x(u)
            const right = side === 'right'
            const label = organLabel(i)
            // Leave room for the ruler on the left and zoom control in the upper right.
            const inset = !right ? 66 : i === 0 && number >= 4 ? 92 : 44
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
                  {i + 1}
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
      {inspecting && (
        <Inspector source={source} title={title} latin={latin} organs={organs} close={() => inspect(false)} />
      )}
      <div className="legend" role="group" aria-label="Части растения">
        {organs.map(([name], i) => (
          <button key={name} aria-pressed={selected === i} onClick={() => select(i)}>
            <b>{i + 1}</b>
            {organLabel(i)}
          </button>
        ))}
      </div>
    </section>
  )
}
