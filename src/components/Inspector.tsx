import { useEffect, useRef, useState } from 'react'
import { animate } from 'animejs'
import { useCamera } from './useCamera'
import { useReduced } from './motion'
import { Icon } from './Icon'
import { notes } from '../content/organNotes'

type Props = {
  cutaway?: React.ReactNode
  seed: boolean
  source: string
  title: string
  latin: string
  organs: [string, number, number, string][]
  close: () => void
}
export default function Inspector({ seed, source, title, latin, organs, close, cutaway }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [lens, toggle] = useState(false)
  const [focus, choose] = useState(-1)
  const [pointer, point] = useState({ x: 0.5, y: 0.5 })
  const off = useReduced()
  const camera = useCamera(4, false)
  const { view, bind } = camera
  const organ = organs[focus]
  useEffect(() => {
    const modal = dialog.current!
    modal.showModal()
    document.body.classList.add('inspecting')
    return () => {
      modal.close()
      document.body.classList.remove('inspecting')
    }
  }, [])
  useEffect(() => {
    if (off) return
    const intro = animate(dialog.current!, {
      translateY: [18, 0],
      opacity: [0, 1],
      duration: 380,
      ease: 'outCubic',
    })
    return () => {
      intro.revert()
    }
  }, [off])
  function frame(u: number, v: number, k: number, i = -1) {
    const el = bind.ref.current!
    const height = Math.min(el.clientHeight, (el.clientWidth * 4) / 3),
      width = height * 0.75
    camera.move({
      k,
      x: ((0.5 - u / 100) * width * k) / el.clientWidth,
      y: ((0.5 - v / 100) * height * k) / el.clientHeight,
    })
    choose(i)
    point({ x: 0.5, y: 0.5 })
  }
  const presets: [string, number, number, number, number?][] = [
    ['Весь экземпляр', 50, 50, 1],
    seed && organs[0]
      ? ['Семя крупным планом', organs[0][1], organs[0][2], 4, 0]
      : ['Крона и побеги', 50, 32, 1.65],
    seed && organs[1] ? ['Субстрат', organs[1][1], organs[1][2], 2.1, 1] : ['Корни и субстрат', 50, 77, 2.1],
  ]
  const image = (
    <div className="study-image">
      <img alt={title} draggable={false} src={source} />
      {cutaway}
      {organ && (
        <i className="focus-mark" style={{ left: organ[1] + '%', top: organ[2] + '%', scale: 1 / view.k }} />
      )}
    </div>
  )
  return (
    <dialog className="inspector" ref={dialog} onClose={close} aria-label="Инспектор ботаника">
      <div className="inspector-head">
        <h2>Инспектор ботаника</h2>
        <button aria-label="Закрыть инспектор" onClick={() => dialog.current?.close()}>
          <Icon name="close" />
        </button>
      </div>
      <div className="studio">
        <section>
          <div className="zoom-tools">
            {[1, 2, 3, 4].map((n) => (
              <button
                key={n}
                aria-pressed={view.k === n}
                onClick={() => {
                  choose(-1)
                  camera.zoom(n)
                }}
              >
                {n}×
              </button>
            ))}
            <button
              onClick={() => {
                frame(50, 50, 1)
                toggle(false)
              }}
            >
              Сбросить
            </button>
            <button aria-pressed={lens} onClick={() => toggle(!lens)}>
              <Icon name="zoom" />
              Оптическая лупа
            </button>
          </div>
          <div
            className="inspect-view"
            tabIndex={0}
            aria-label="Поле исследования"
            {...bind}
            onPointerDown={(e) => {
              if (!lens) bind.onPointerDown(e)
              else {
                e.currentTarget.setPointerCapture(e.pointerId)
                const b = e.currentTarget.getBoundingClientRect()
                point({ x: (e.clientX - b.left) / b.width, y: (e.clientY - b.top) / b.height })
              }
            }}
            onPointerMove={(e) => {
              if (lens) {
                const b = e.currentTarget.getBoundingClientRect()
                point({ x: (e.clientX - b.left) / b.width, y: (e.clientY - b.top) / b.height })
              } else bind.onPointerMove(e)
            }}
          >
            <div className="subject" style={{ transform: camera.transform }}>
              {image}
            </div>
            {lens && (
              <div
                className="loupe"
                aria-hidden="true"
                style={{ left: pointer.x * 100 + '%', top: pointer.y * 100 + '%' }}
              >
                <div
                  className="glass-view"
                  style={{
                    transform:
                      'translate(-50%,-50%) scale(2.5) translate(' +
                      (0.5 - pointer.x + view.x) * 100 +
                      '%,' +
                      (0.5 - pointer.y + view.y) * 100 +
                      '%) scale(' +
                      view.k +
                      ')',
                  }}
                >
                  <div className="study-image">
                    <img alt="" src={source} draggable={false} />
                    {cutaway}
                  </div>
                </div>
                <i />
              </div>
            )}
          </div>
          <div className="presets">
            {presets.map(([label, x, y, k, i]) => (
              <button key={label} onClick={() => frame(x, y, k, i)}>
                {label}
              </button>
            ))}
          </div>
        </section>
        <section className="organ-list">
          <div className="eyebrow">{latin}</div>
          <h2>{title}</h2>
          {organs.map(([label, u, v], i) => (
            <div key={label}>
              <button aria-pressed={focus === i} onClick={() => frame(u, v, 2.6, i)}>
                <span>0{i + 1}</span>
                {label}
              </button>
              <p>{notes[label]}</p>
            </div>
          ))}
          <small>
            {lens
              ? 'Лупа · 2,5×. Перемещайте указатель по образцу.'
              : 'Меняйте масштаб колёсиком. Перемещайте образец мышью или стрелками.'}
          </small>
        </section>
      </div>
    </dialog>
  )
}
