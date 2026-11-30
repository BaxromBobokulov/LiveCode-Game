import { describe, expect, it } from 'vitest'
import { LEVEL_SIZE } from '../constants/game'
import { addTypingRun, averageAccuracy, averageWpm, levelFor, levelProgress } from './progress'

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

describe('typing averages (spec 0005, AC-24)', () => {
  const ZERO = { wpmChars: 0, seconds: 0, correctKeys: 0, totalKeys: 0 }

  it('shows nothing before any typing', () => {
    expect(averageWpm(ZERO)).toBeNull()
    expect(averageAccuracy(ZERO)).toBeNull()
  })

  it('needs at least 1 s for a WPM', () => {
    expect(averageWpm({ ...ZERO, wpmChars: 10, seconds: 0.5 })).toBeNull()
  })

  it('averages weighted by what was typed', () => {
    const totals = { wpmChars: 500, seconds: 120, correctKeys: 480, totalKeys: 500 }
    expect(averageWpm(totals)).toBe(50)
    expect(averageAccuracy(totals)).toBe(96)
  })

  it('rounds accuracy down, so 100 means no wrong key at all', () => {
    expect(averageAccuracy({ ...ZERO, correctKeys: 999, totalKeys: 1000 })).toBe(99)
  })

  it('adds runs field by field', () => {
    const a = { wpmChars: 10, seconds: 5.5, correctKeys: 11, totalKeys: 12 }
    expect(addTypingRun(addTypingRun(ZERO, a), a)).toEqual({ wpmChars: 20, seconds: 11, correctKeys: 22, totalKeys: 24 })
  })

  it('stays finite on huge values', () => {
    const huge = { wpmChars: 1e12, seconds: 1e9, correctKeys: 1e12, totalKeys: 1e12 }
    expect(Number.isFinite(averageWpm(huge))).toBe(true)
    expect(averageAccuracy(huge)).toBe(100)
  })
})
