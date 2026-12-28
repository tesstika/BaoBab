// Drop calibrated 3:4 plates here at 50% / 62%. The spruce renderer registers each crop separately.
const files = import.meta.glob<string>('./*.{webp,jpg,png}', { eager: true, import: 'default' })
export const speciesAssets: Record<string, string[]> = {
  'picea-abies': [
    'spruce-stage1',
    'spruce-stage2',
    'spruce-stage3',
    'spruce-stage4',
    'spruce-stage5',
    'spruce-stage6',
  ],
  baobab: ['baobab-stage1', 'baobab-stage2', 'baobab-stage3', 'baobab-stage4'],
  sequoia: ['sequoia-stage1', 'sequoia-stage2', 'sequoia-stage3', 'sequoia-stage4'],
  coffee: ['coffee-stage1', 'coffee-stage2', 'coffee-stage3', 'coffee-stage4'],
  hero: ['landing-hero'],
}
const cache = new Map<string, string>()
export function asset(id: string, n: number) {
  const key = speciesAssets[id]?.[n - 1] ?? id + '-stage' + n
  for (const ext of ['webp', 'jpg', 'png'])
    if (files['./' + key + '.' + ext]) return files['./' + key + '.' + ext]
  // One reference plate per companion species until an individual stage is supplied.
  const reference = files['./' + id + '-plate.webp']
  if (reference) return reference
  if (id === 'hero') return asset('picea-abies', 6)
  if (!cache.has(key)) cache.set(key, engraving(id, n))
  return cache.get(key)!
}
// Botanical studies in ink. All geometry is relative to the root collar.
function engraving(id: string, n: number) {
  let seed = n + id.length
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const conifer = id === 'sequoia' || id === 'picea-abies',
    bottle = id === 'baobab'
  let svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800"><g transform="translate(300 496)" stroke-linecap="round" fill="none">'
  function path(d: string, w = 1, color = '#67462c', fill = 'none') {
    svg += '<path d="' + d + '" stroke="' + color + '" stroke-width="' + w + '" fill="' + fill + '"/>'
  }
  path('M-235 3Q0 -10 235 3L190 185Q0 255 -190 185Z', 1, '#a78459', '#dfc8a3')
  for (let i = 0; i < 1100; i++) {
    const y = rand() * 205,
      x = (rand() - 0.5) * (450 - y * 0.53)
    path(
      'M' + x + ' ' + y + 'l' + (1 + rand() * 6) + ' -1',
      rand() * 2,
      ['#a88962', '#c5a275', '#f3e7d0'][i % 3],
    )
  }
  function twig(x: number, y: number, a: number, length: number, w: number, depth: number, root: boolean) {
    const X = x + Math.sin(a) * length,
      Y = y + (root ? 1 : -1) * Math.cos(a) * length
    path(
      'M' + x + ' ' + y + 'Q' + (x * 0.6 + X * 0.4 + rand() * 8 - 4) + ' ' + (y + Y) / 2 + ' ' + X + ' ' + Y,
      w,
      root ? '#86603e' : '#53442b',
    )
    if (depth) {
      for (const dir of [-1, 1])
        twig(X, Y, a + dir * (0.15 + rand() * 0.65), length * 0.71, w * 0.64, depth - 1, root)
    } else if (!root)
      for (let k = 0; k < 14; k++) {
        const dx = X + rand() * 38 - 19,
          dy = Y + rand() * 34 - 17
        svg +=
          '<ellipse cx="' +
          dx +
          '" cy="' +
          dy +
          '" rx="' +
          (2 + rand() * 5) +
          '" ry="' +
          (4 + rand() * 7) +
          '" transform="rotate(' +
          rand() * 180 +
          ' ' +
          dx +
          ' ' +
          dy +
          ')" fill="' +
          ['#395638', '#647644', '#8b934c', '#264634'][k % 4] +
          '"/>'
      }
  }
  if (n === 1) {
    path('M-34 -8Q-15 -57 39 -22Q12 18 -34 -8Z', 3, '#65432b', '#a67440')
    for (let i = 0; i < 9; i++) path('M-31 -8 Q-6 ' + (-48 + i * 6) + ' 35 -21')
  } else {
    for (let i = -3; i <= 3; i++) twig(0, 0, i * 0.38, n === 2 ? 29 : 61, 5, 4, true)
    const h = n === 2 ? 117 : n === 3 ? 264 : conifer ? 420 : 325
    const w = n < 4 ? 4 : bottle ? 46 : 10
    path(
      'M' +
        -w * 1.6 +
        ' 5Q' +
        -w * 0.6 +
        ' -20 ' +
        -w +
        ' ' +
        -h * 0.6 +
        'L0 ' +
        -h +
        'L' +
        w +
        ' ' +
        -h * 0.6 +
        'Q' +
        w * 0.7 +
        ' -12 ' +
        w * 1.6 +
        ' 5',
      2,
      '#67462c',
      '#967349',
    )
    for (let i = 0; i < w; i++)
      path('M' + (rand() - 0.5) * w * 2 + ' 0L' + (rand() - 0.5) * w + ' ' + -h * 0.6, 0.9, '#503626')
    if (n === 2 && conifer) {
      for (let j = -4; j <= 4; j++) {
        const x = j * 27,
          y = -h - 98 + j * j * 6
        path(
          'M0 ' +
            -h +
            'Q' +
            x * 0.55 +
            ' ' +
            (y + 12) +
            ' ' +
            x +
            ' ' +
            y +
            'Q' +
            x * 0.65 +
            ' ' +
            (y + 1) +
            ' 0 ' +
            -h,
          2,
          '#345734',
          '#829249',
        )
      }
    } else if (n === 2 || (!conifer && !bottle) || (bottle && n === 3)) {
      for (let j = 0; j < (n === 2 ? 1 : n * 2); j++)
        for (const d of [-1, 1]) {
          const size = n === 2 ? 0.75 : 1 + rand() * 0.6
          svg +=
            '<g transform="translate(0 ' +
            (-h + j * 35) +
            ') scale(' +
            d * size +
            ' ' +
            size +
            ') rotate(' +
            (rand() * 45 - 25) +
            ')">'
          path('M0 0Q35 -60 119 -26Q70 19 0 0', 2, '#274833', '#547343')
          path('M0 0L115 -26', 2, '#ded499')
          for (let i = 1; i < 9; i++)
            path('M' + i * 11 + ' ' + -i * 2.5 + 'l12 -12m-12 12l18 9', 0.8, '#b4b582')
          svg += '</g>'
        }
    } else if (conifer) {
      for (let j = 0; j < 20; j++)
        for (const d of [-1, 1]) {
          const y = -h + j * h * 0.042,
            l = (j + 3) * h * 0.016
          path('M0 ' + y + 'l' + l * d + ' ' + l * 0.35, 2)
          for (let k = 0; k < 66; k++) {
            const f = rand()
            path(
              'M' + l * f * d + ' ' + (y + l * f * 0.35) + 'l' + rand() * 26 * d + ' ' + (rand() * 49 - 28),
              1 + rand() * 3,
              ['#243f29', '#506539', '#87914f'][k % 3],
            )
          }
        }
    } else for (let i = -4; i <= 4; i++) twig(0, -h * 0.64, i * 0.37, 69, 14, 4, false)
  }
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg + '</g></svg>')
}
