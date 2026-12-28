import { useEffect, useRef, useState } from 'react'
import { asset } from '../assets/speciesAssets'
import { threats } from '../domain/platform'
import type { EventKind } from '../domain/types'
import { Icon } from './Icon'
import { mountWeather } from './weather'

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

interface Scene {
  number: number
  title: string
  kind?: EventKind
  id: string
  latin: string
  image?: string
  damaged: boolean
  substrate: string
}

export function PlantRendererAdapter({ number, title, kind, id, latin, image, damaged, substrate }: Scene) {
  const storm = !!kind
  const generic: Plate = {
    source: image ?? asset(id, number),
    collar: [50, 62],
    width: 100,
    crownHeight: 100,
    base: 89.5,
    organs: [],
  }
  const crown = useRef<HTMLImageElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const zoom = useRef<HTMLDialogElement>(null)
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
    kind === 'hail' && number === 4 && index === 0 ? 'Угроза для почки' : organs[index][0]
  // Match collar (50%, 62%) and soil baseline (89.5%) across all six crops.
  const soilHeight = (100 * 27.5) / (base - cy)
  const x = (u: number) => 50 + ((u - cx) * width) / 100
  const y = (v: number, height = v < cy ? crownHeight : soilHeight) => 62 + ((v - cy) * height) / 100
  const layer = (height: number) => ({
    left: x(0) + '%',
    top: y(0, height) + '%',
    width: width + '%',
    height: height + '%',
    transformOrigin: cx + '% ' + cy + '%',
  })
  useEffect(() => mountWeather(crown.current!, canvas.current, kind), [kind])
  return (
    <section className="specimen" aria-label="Ботаническая иллюстрация">
      <div className={'scene ' + kind + ' ' + (storm ? 'storm ' : '') + (damaged ? 'damage' : '')}>
        <div className="ruler" />
        <div className="plate" data-soil={substrate}>
          <img
            className="roots"
            src={source}
            alt={title}
            style={{ ...layer(soilHeight), clipPath: 'inset(' + cy + '% 0 0)' }}
          />
          <img
            className="crown"
            src={source}
            alt=""
            ref={crown}
            style={{ ...layer(crownHeight), clipPath: 'inset(0 0 ' + (100 - cy) + '%)' }}
          />
        </div>
        {storm && <canvas ref={canvas} aria-hidden="true" />}
        <div className="weather">
          <Icon name={storm ? 'hail' : 'sun'} />
          {kind ? threats[kind] : 'Дневной свет'}
        </div>
        <button className="zoom" aria-label="Увеличить иллюстрацию" onClick={() => zoom.current?.showModal()}>
          <Icon name="zoom" />
        </button>
        <div className="annotations">
          {number === 1 && organs.length > 0 && (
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
        <dialog ref={zoom} aria-label="Иллюстрация крупным планом">
          <button className="zoom" aria-label="Закрыть" onClick={() => zoom.current?.close()}>
            <Icon name="close" />
          </button>
          <img src={source} alt={title} loading="lazy" />
        </dialog>
      </div>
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
