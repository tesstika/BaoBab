import { afterEach, expect, it, vi } from 'vitest'
import { createId } from '../id'

afterEach(() => vi.unstubAllGlobals())

function checkIds() {
  const ids = Array.from({ length: 256 }, createId)
  expect(new Set(ids).size).toBe(ids.length)
  for (const id of ids) {
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  }
}

it('prefers the browser UUID generator', () => {
  const id = '157402e0-97f9-41b8-a4dd-73d530cd8f80'
  vi.stubGlobal('crypto', { randomUUID: () => id })
  expect(createId()).toBe(id)
})

it('generates distinct v4 UUIDs with getRandomValues over HTTP', () => {
  const getRandomValues = vi.fn(crypto.getRandomValues.bind(crypto))
  vi.stubGlobal('crypto', { randomUUID: undefined, getRandomValues })
  checkIds()
  expect(getRandomValues).toHaveBeenCalledTimes(256)
})

it('keeps the v4 format and uniqueness without crypto', () => {
  vi.stubGlobal('crypto', undefined)
  checkIds()
})
