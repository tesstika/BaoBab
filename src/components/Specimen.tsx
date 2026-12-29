import { useEffect, useRef, useState } from 'react'
import { animate } from 'animejs'
import { asset } from '../assets/speciesAssets'
import { plates } from '../content/plates'
import { SoilCutaway } from './SoilCutaway'
import { conditions } from '../domain/conditions'
import { soils, type Plant, type Settings } from '../domain/platform'
import { bounce, useReduced } from './motion'

// Keep the collar fixed through the crossfade as well as at rest.
function previewStyle(id: string, stage: number) {
  const plate = plates[id]?.[stage]
  if (!plate || id === 'picea-abies') return
  const [x, y] = plate.collar
  return {
    width: '83%',
    top: '62%',
    left: '50%',
    translate: `-${x}% -${y}%`,
    transformOrigin: `${x}% ${y}%`,
  }
}

export function Specimen({ plant: p, settings }: { plant: Plant; settings: Settings }) {
  const [index, preview] = useState(Math.min(3, p.stages.length - 1))
  const off = useReduced()
  const cabinet = useRef<HTMLDivElement>(null)
  const tilt = useRef<ReturnType<typeof animate> | null>(null)
  useEffect(() => {
    const el = cabinet.current!
    if (off) return
    function move(e: PointerEvent) {
      const box = el.getBoundingClientRect()
      const x = e.type === 'pointerleave' ? 0 : (0.5 - (e.clientY - box.top) / box.height) * 13.4
      const y = e.type === 'pointerleave' ? 0 : ((e.clientX - box.left) / box.width - 0.5) * 13.4
      tilt.current?.cancel()
      tilt.current = animate(el.firstElementChild!, { rotateX: x, rotateY: y, ease: bounce })
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerleave', move)
    return () => {
      tilt.current?.revert()
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerleave', move)
    }
  }, [off])
  return (
    <div className="profile" data-habitat={settings.habitat} data-soil={settings.soil}>
      <div className="vitrine" ref={cabinet} data-habitat={settings.habitat} data-soil={settings.soil}>
        <div className="case">
          <div className="draft">
            <small>PL. 0{index + 1}</small>
          </div>
          <div className="shade" />
          <div className="painting">
            {p.stages.map((s, i) => (
              <img
                key={s.stageId}
                draggable={false}
                aria-hidden={i !== index}
                alt={s.title}
                style={s.image ? undefined : previewStyle(p.speciesId, i + 1)}
                src={s.image ?? asset(p.speciesId, i + 1)}
              />
            ))}
            {settings.soil !== 0 && !p.stages[index].image && (
              <SoilCutaway
                source={asset(p.speciesId, index + 1)}
                species={p.speciesId}
                stage={index + 1}
                medium={conditions({ ...settings, speciesId: p.speciesId }).ground}
                style={previewStyle(p.speciesId, index + 1)}
              />
            )}
          </div>
          <div className="glass">
            <span>{p.latin}</span>
            <small>
              0{index + 1} / 0{p.stages.length}
            </small>
          </div>
        </div>
      </div>
      <div className="vitrine-notes">
        <h2>{p.region}</h2>
        <p>{p.description}</p>
        <div className="preview-tabs" role="group" aria-label="Предпросмотр этапов">
          {p.stages.map((s, i) => (
            <button
              key={s.stageId}
              title={s.title}
              aria-label={s.title}
              aria-pressed={i === index}
              onClick={() => preview(i)}
            >
              0{i + 1}
            </button>
          ))}
        </div>
        <strong aria-live="polite">{p.stages[index].title}</strong>
        <div className="climate">
          {p.habitats[settings.habitat]}
          <br />
          {soils(p)[settings.soil]}
        </div>
      </div>
    </div>
  )
}
