import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearProgress, getLibraryBadges, getLibraryProgress, setLibraryProgress } from './storage'

// The two Library keys (spec 0006, AC-23): never throw, bad entries dropped.

const LIBRARY_KEY = 'livecode-game-library'
const BADGES_KEY = 'livecode-game-library-badges'

const GOOD = {
  chapterId: 'chapter-1',
  length: 120,
  typed: 'abc',
  correctKeys: 3,
  totalKeys: 4,
  seconds: 2.5,
  bestCorrect: 3,
  totals: { wpmChars: 3, seconds: 2.5, correctKeys: 3, totalKeys: 4 },
}

function stubStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  })
  return data
}

afterEach(() => vi.unstubAllGlobals())

describe('Library storage (spec 0006, AC-23)', () => {
  it('reads both keys as {} when missing, not JSON, an array, or blocked', () => {
    for (const raw of [undefined, 'abc', '[]', '5', 'null']) {
      stubStorage(raw === undefined ? {} : { [LIBRARY_KEY]: raw, [BADGES_KEY]: raw })
      expect(getLibraryProgress()).toEqual({})
      expect(getLibraryBadges()).toEqual({})
    }
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked')
      },
    })
    expect(getLibraryProgress()).toEqual({})
    expect(getLibraryBadges()).toEqual({})
  })

  it('drops a bad progress entry and keeps the others', () => {
    stubStorage({
      [LIBRARY_KEY]: JSON.stringify({
        good: GOOD,
        keysBackwards: { ...GOOD, correctKeys: 5, totalKeys: 4 },
        negativeSeconds: { ...GOOD, seconds: -1 },
        typedNotString: { ...GOOD, typed: 42 },
        emptyChapter: { ...GOOD, chapterId: '' },
        fractionKeys: { ...GOOD, totalKeys: 4.5 },
        badTotals: { ...GOOD, totals: { wpmChars: -1, seconds: 0, correctKeys: 0, totalKeys: 0 } },
      }),
    })
    expect(getLibraryProgress()).toEqual({ good: GOOD })
  })

  it('drops a bad badge and keeps the others', () => {
    stubStorage({
      [BADGES_KEY]: JSON.stringify({
        good: { earnedAt: '2026-12-04', wpm: 40, accuracy: 95 },
        badDate: { earnedAt: '4 Dec 2026', wpm: 40, accuracy: 95 },
        badWpm: { earnedAt: '2026-12-04', wpm: 'fast', accuracy: 95 },
      }),
    })
    expect(getLibraryBadges()).toEqual({ good: { earnedAt: '2026-12-04', wpm: 40, accuracy: 95 } })
  })

  it('ignores a failed write', () => {
    vi.stubGlobal('localStorage', {
      setItem: () => {
        throw new Error('full')
      },
    })
    expect(() => setLibraryProgress({ good: GOOD })).not.toThrow()
  })

  it('clearProgress removes both keys', () => {
    const data = stubStorage({ [LIBRARY_KEY]: '{}', [BADGES_KEY]: '{}' })
    clearProgress()
    expect(data.has(LIBRARY_KEY)).toBe(false)
    expect(data.has(BADGES_KEY)).toBe(false)
  })
})
