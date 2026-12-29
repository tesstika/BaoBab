import { useId, type CSSProperties } from 'react'
import { soilMasks, type SoilMask } from '../content/soilMasks'
import type { Medium } from '../domain/conditions'

// Map the existing brushwork to the medium's shadow, midtone and highlight.
// Bright, lightly painted roots show through the wash in their original colour.
const palettes = {
  hydro: ['0.02 .06 .14 .30 .53 .78 .97', '.16 .35 .55 .72 .84 .93 1', '.22 .43 .61 .77 .86 .95 1'],
  mineral: ['.22 .40 .55 .66 .77 .87 1', '.25 .44 .59 .69 .79 .89 1', '.28 .46 .60 .71 .81 .9 1'],
  peat: ['.08 .16 .24 .33 .42 .65 1', '.04 .08 .13 .21 .29 .50 .91', '.025 .05 .07 .11 .16 .32 .70'],
  sand: ['.42 .63 .79 .9 .97 .99 1', '.25 .42 .59 .73 .82 .91 1', '.11 .17 .28 .40 .51 .72 .9'],
  humus: ['.07 .17 .26 .38 .54 .70 .96', '.06 .12 .18 .27 .42 .61 .82', '.07 .12 .17 .24 .35 .52 .75'],
  loam: ['.19 .32 .43 .53 .64 .78 .98', '.10 .18 .28 .39 .50 .65 .84', '.06 .09 .13 .19 .27 .44 .74'],
}
type Props = { source: string; species: string; stage: number; medium: Medium; style?: CSSProperties }

function Chamber({ rim, base }: SoilMask) {
  const [left, front, right] = rim
  const depth = base[1][1] - front[1]
  const level = depth * 0.19
  const surface = rim.map(([x, y]) => [x, y + level]).join(' ')
  return (
    <>
      <polygon points={[...rim, ...base.slice().reverse()].join(' ')} fill="#79d5e0" opacity=".12" />
      <g fill="none" stroke="#dcffff" strokeLinejoin="round">
        <polyline points={rim.join(' ')} strokeWidth="1.5" opacity=".77" />
        <polyline points={base.join(' ')} strokeWidth="4" opacity=".62" />
        {rim.map((p, i) => (
          <line
            key={i}
            x1={p[0]}
            y1={p[1]}
            x2={base[i][0]}
            y2={base[i][1]}
            strokeWidth={i === 1 ? 1.6 : 4}
            opacity=".78"
          />
        ))}
        <polyline points={surface} stroke="#164f60" strokeWidth="3.6" opacity=".68" />
        <polyline points={surface} strokeWidth="1.8" transform="translate(0 -1)" />
        <path
          d={`M${left[0] + 5} ${left[1] + 4}v${depth * 0.82} M${right[0] - 5} ${right[1] + 4}v${depth * 0.75}`}
          opacity=".55"
        />
        {Array.from({ length: 11 }, (_, i) => {
          const x = front[0] + 5,
            y = front[1] + level + 3 + i * depth * 0.065
          return <path key={i} d={`M${x} ${y}l${i % 5 === 0 ? '11 -3' : '5 -1.4'}`} strokeWidth="1.35" />
        })}
      </g>
    </>
  )
}

function Grains({ medium }: { medium: Medium }) {
  let seed = 13
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const perlite = medium === 'mineral'
  const sand = medium === 'sand'
  const [light, dark] = perlite
    ? ['#fffef1', '#dedaca']
    : sand
      ? ['#fff3bb', '#9d692c']
      : ['#1f130d', '#ac7842']
  return (
    <>
      {Array.from({ length: perlite ? 78 : 112 }, (_, i) => {
        const x = rand() * 90,
          y = rand() * 70,
          r = perlite ? 0.65 + rand() ** 2 * 2.15 : 0.4 + rand() * 0.65
        return (
          <ellipse
            key={i}
            cx={x}
            cy={y}
            rx={r}
            ry={r * (0.46 + rand() * 0.37)}
            transform={`rotate(${rand() * 165} ${x} ${y})`}
            fill={i % (perlite ? 4 : 3) ? light : dark}
            stroke={perlite ? '#756e5b' : 'none'}
            strokeWidth=".4"
            opacity={perlite ? 0.96 : 0.63}
          />
        )
      })}
    </>
  )
}

export function SoilCutaway({ source, species, stage, medium: kind, style }: Props) {
  const key = useId()
  const mask = soilMasks[species]?.[stage - 1]
  if (!mask) return null
  const [red, green, blue] = palettes[kind]
  const { rim, base, back } = mask
  const shape = [rim[0], back, rim[2], ...base.slice().reverse()].join(' ')
  return (
    <svg
      className="cutaway"
      data-medium={kind}
      aria-hidden="true"
      viewBox="0 0 500 500"
      preserveAspectRatio="none"
      style={style}
    >
      <defs>
        <clipPath id={key + '-block'}>
          <polygon points={shape} />
        </clipPath>
        <filter
          id={key + '-wash'}
          colorInterpolationFilters="sRGB"
          filterUnits="userSpaceOnUse"
          x="90"
          y="215"
          width="320"
          height="270"
        >
          <feColorMatrix values=".13 .45 .42 0 0  .13 .45 .42 0 0  .13 .45 .42 0 0  0 0 0 1 0" />
          <feComponentTransfer result="tint">
            <feFuncR type="table" tableValues={red} />
            <feFuncG type="table" tableValues={green} />
            <feFuncB type="table" tableValues={blue} />
          </feComponentTransfer>
          <feColorMatrix
            in="SourceGraphic"
            values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 -2 -2 0 3.2"
            result="earth"
          />
          <feComposite in="SourceGraphic" in2="earth" operator="out" result="roots" />
          <feMerge>
            <feMergeNode in="tint" />
            <feMergeNode in="roots" />
          </feMerge>
        </filter>
        {kind !== 'hydro' && (
          <pattern id={key + '-grains'} patternUnits="userSpaceOnUse" width="90" height="70">
            <Grains medium={kind} />
          </pattern>
        )}
      </defs>
      <g clipPath={'url(#' + key + '-block)'}>
        <image
          href={source}
          width="500"
          height="500"
          preserveAspectRatio="none"
          filter={'url(#' + key + '-wash)'}
        />
        {kind === 'hydro' ? (
          <Chamber {...mask} />
        ) : (
          <rect x="90" y="215" width="320" height="270" fill={'url(#' + key + '-grains)'} />
        )}
      </g>
    </svg>
  )
}
