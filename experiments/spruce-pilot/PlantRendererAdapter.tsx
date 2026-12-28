import { useEffect, useRef } from 'react'
import { Icon } from './Icon'
import { mountWeather } from './weather'

const plates = import.meta.glob<string>('./assets/spruce-stage*.jpg', { query: '?url', eager: true, import: 'default' })
const sapling = plates['./assets/spruce-stage4.jpg']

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
  const plate = plates['./assets/spruce-stage' + number + '.jpg']
  const source = plate ?? sapling
  const label = plate ? title : 'Временно показан саженец · этап 4'
  useEffect(() => mountWeather(crown.current!, canvas.current), [number, storm])
  return <section className={'scene ' + (storm ? 'storm ' : '') + (damaged ? 'damage' : '')} aria-label="Ботаническая иллюстрация">
    <div className="ruler" />
    <div className={'plate ' + (source === sapling ? 'sapling' : '')} data-soil={substrate}>
      <img className="roots" src={source} alt={label} />
      <img className="crown" src={source} alt="" ref={crown} />
    </div>
    {storm && <canvas ref={canvas} aria-hidden="true" />}
    <div className="weather"><Icon name={storm ? 'hail' : 'sun'} />{storm ? 'Град' : 'Дневной свет'}</div>
    <button className="zoom" aria-label="Увеличить иллюстрацию" onClick={() => zoom.current?.showModal()}><Icon name="zoom" /></button>
    {source === sapling && <div className="annotations">
      <span className="bud">{storm ? 'Угроза для почки' : 'Верхушечная почка'}</span>
      <span className="branch">Боковой побег</span>
      <span className="root">Боковые корни</span>
    </div>}
    <div className="caption">{!plate ? label : damaged ? 'Повреждение после града' : 'Рис. 0' + number + '  /  Picea abies'}</div>
    {damaged && !plate && <span className="warning">Повреждение после града</span>}
    <dialog ref={zoom} aria-label="Иллюстрация крупным планом">
      <button className="zoom" aria-label="Закрыть" onClick={() => zoom.current?.close()}><Icon name="close" /></button>
      <img src={source} alt={label} loading="lazy" />
    </dialog>
  </section>
}
