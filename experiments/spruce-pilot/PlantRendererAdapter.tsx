import { useEffect, useRef, useState } from 'react'
import sapling from './assets/spruce-stage4.jpg'
import young from './assets/spruce-stage5.webp'
import adult from './assets/spruce-stage6.webp'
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
  4: {
    source: sapling, collar: [49.2, 64.5], width: 100, crownHeight: 100, base: 92,
    organs: [
      ['Верхушечная почка', 50, 9.5, 'right'],
      ['Боковой побег', 25, 47, 'left'],
      ['Боковые корни', 65, 79, 'right']
    ]
  },
  5: {
    source: young, collar: [49.4, 65], width: 93, crownHeight: 96, base: 93.7,
    organs: [
      ['Мутовка побегов', 49, 24, 'right'],
      ['Главный ствол', 49, 61, 'left'],
      ['Разветвлённые корни', 59, 75, 'right']
    ]
  },
  6: {
    source: adult, collar: [50, 66], width: 103, crownHeight: 93, base: 91.7,
    organs: [
      ['Шишки в верхней кроне', 53.4, 17, 'right'],
      ['Ярусные ветви', 26, 43, 'left'],
      ['Опорные корни', 58, 69, 'right']
    ]
  }
}

interface Scene {
  number: number
  title: string
  storm: boolean
  damaged: boolean
  substrate: string
}

export function PlantRendererAdapter({ number, title, storm, damaged, substrate }: Scene) {
  const crown = useRef<HTMLImageElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const zoom = useRef<HTMLDialogElement>(null)
  const [selected, select] = useState<number | null>(null)
  const { source, collar: [cx, cy], width, crownHeight, base, organs } = plates[number]
  // Match collar (50%, 62%) and soil baseline (89.5%) across all three crops.
  const soilHeight = 100 * 27.5 / (base - cy)
  const x = (u: number) => 50 + (u - cx) * width / 100
  const y = (v: number, height = v < cy ? crownHeight : soilHeight) => 62 + (v - cy) * height / 100
  const layer = (height: number) => ({
    left: x(0) + '%', top: y(0, height) + '%', width: width + '%', height: height + '%',
    transformOrigin: cx + '% ' + cy + '%'
  })
  useEffect(() => mountWeather(crown.current!, canvas.current), [storm])
  return <section className="specimen" aria-label="Ботаническая иллюстрация">
    <div className={'scene ' + (storm ? 'storm ' : '') + (damaged ? 'damage' : '')}>
      <div className="ruler" />
      <div className="plate" data-soil={substrate}>
        <img className="roots" src={source} alt={title}
          style={{ ...layer(soilHeight), clipPath: 'inset(' + cy + '% 0 0)' }} />
        <img className="crown" src={source} alt="" ref={crown}
          style={{ ...layer(crownHeight), clipPath: 'inset(0 0 ' + (100 - cy) + '%)' }} />
      </div>
      {storm && <canvas ref={canvas} aria-hidden="true" />}
      <div className="weather"><Icon name={storm ? 'hail' : 'sun'} />{storm ? 'Град' : 'Дневной свет'}</div>
      <button className="zoom" aria-label="Увеличить иллюстрацию" onClick={() => zoom.current?.showModal()}><Icon name="zoom" /></button>
      <div className="annotations">
        {organs.map(([name, u, v, side], i) => {
          const left = x(u)
          const right = side === 'right'
          const label = storm && number === 4 && i === 0 ? 'Угроза для почки' : name
          return <div key={name} className={'organ ' + side} style={{
            top: y(v) + '%', [side === 'right' ? 'left' : 'right']: (right ? left : 100 - left) + '%',
            width: 'calc(50cqw - ' + (i === 0 ? 92 : 50) + 'px - ' + Math.abs(left - 50) + '%)'
          }}>
            <span className="leader">{label}</span>
            <button className="pin" aria-label={name} aria-pressed={selected === i} onClick={() => select(i)}>{i+1}</button>
          </div>
        })}
      </div>
      <div className="caption">Рис. 0{number} · Picea abies</div>
      {selected !== null && <output className="organ-name">{organs[selected][0]}</output>}
      {(storm || damaged) && <div className="warning">{damaged ? 'Повреждение после града' : 'Крона под угрозой'}</div>}
      <dialog ref={zoom} aria-label="Иллюстрация крупным планом">
        <button className="zoom" aria-label="Закрыть" onClick={() => zoom.current?.close()}><Icon name="close" /></button>
        <img src={source} alt={title} loading="lazy" />
      </dialog>
    </div>
    <div className="legend" role="group" aria-label="Части растения">
      {organs.map(([name], i) => <button key={name} aria-pressed={selected === i} onClick={() => select(i)}>
        <b>{i+1}</b>{name}
      </button>)}
    </div>
  </section>
}
