import { describe, expect, it } from 'vitest'
import { LEVEL_SIZE } from '../constants/game'
import { levelFor, levelProgress } from './progress'

describe('progress (spec 0004, AC-20)', () => {
  it('uses 500 points per level', () => {
    expect(LEVEL_SIZE).toBe(500)
  })

  it.each([
    [0, 1, 0],
    [499, 1, 499],
    [500, 2, 0],
    [1234, 3, 234],
  ])('total %i is level %i with %i points into it', (total, level, into) => {
    expect(levelFor(total)).toBe(level)
    expect(levelProgress(total)).toBe(into)
  })

  it('handles a huge total without breaking', () => {
    const total = Number.MAX_SAFE_INTEGER
    expect(Number.isSafeInteger(levelFor(total))).toBe(true)
    expect(levelProgress(total)).toBe(total % 500)
    expect(levelProgress(total)).toBeLessThan(500)
  })

  it('treats a negative total like 0', () => {
    expect(levelFor(-10)).toBe(1)
    expect(levelProgress(-10)).toBe(0)
  })
})
