import { it, expect } from 'vitest'
import { cursorFor } from './Choice'
import { pigment } from './orbit'
import { letterCount } from '../domain/letters'

it('uses natural Russian clue lengths including teens', () => {
  expect([1, 3, 4, 5, 6, 11, 12, 14, 21, 22].map(letterCount)).toEqual([
    '1 буква',
    '3 буквы',
    '4 буквы',
    '5 букв',
    '6 букв',
    '11 букв',
    '12 букв',
    '14 букв',
    '21 буква',
    '22 буквы',
  ])
})
it('keeps a single bounded dropdown cursor and closes on Escape or Tab', () => {
  let cursor = -1
  expect(cursorFor('Enter', cursor, 0, 0)).toBe(-1)
  for (let i = 0; i < 20; i++) {
    cursor = cursorFor('Enter', cursor, 1, 3)
    expect(cursor).toBe(1)
    expect(cursorFor('ArrowDown', 2, 1, 3)).toBe(2)
    expect(cursorFor('ArrowUp', 0, 1, 3)).toBe(0)
    cursor = cursorFor(i % 2 ? 'Tab' : 'Escape', cursor, 1, 3)
    expect(cursor).toBe(-1)
  }
})
it('keeps opacity, radius and halo continuous across every depth, including the former glow cutoff', () => {
  let max = 0
  for (const ring of [false, true]) {
    let prev = pigment(-1.5, 1, 1, ring)
    for (let i = -1499; i <= 1500; i++) {
      const p = pigment(i / 1000, 1, 1, ring)
      if (p.alpha < 0 || p.alpha > 1 || p.radius < 2.4 || p.glow < 0) throw Error('invalid paint values')
      max = Math.max(
        max,
        Math.abs(p.alpha - prev.alpha),
        Math.abs(p.radius - prev.radius),
        Math.abs(p.glow - prev.glow),
      )
      prev = p
    }
  }
  expect(max).toBeLessThan(0.0003)
})
