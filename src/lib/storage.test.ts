import { afterEach, describe, expect, it, vi } from 'vitest'
import { getBestScore, setBestScore } from './storage'
import { getSyntaxBestScore, setSyntaxBestScore } from './storage'
import { getTotalScore, loadTotalScore, setTotalScore } from './storage'
import { getTypingTotals, getWordBestWpm, setTypingTotals, setWordBestWpm } from './storage'

const KEY = 'livecode-game-bestscore'

/** A tiny stand-in for localStorage, since these tests run outside a browser. */
function stubStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  })
  return data
}

describe('storage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('returns 0 when nothing is saved', () => {
    stubStorage()
    expect(getBestScore()).toBe(0)
  })

  it('returns the saved best score', () => {
    stubStorage({ [KEY]: '128' })
    expect(getBestScore()).toBe(128)
  })

  it.each(['abc', '', 'NaN', 'Infinity', '-5', '{"score":1}'])(
    'falls back to 0 for the corrupted value %j',
    (value) => {
      stubStorage({ [KEY]: value })
      expect(getBestScore()).toBe(0)
    },
  )

  it('returns 0 instead of throwing when storage is blocked', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked')
      },
    })
    expect(getBestScore()).toBe(0)
  })

  it('setBestScore() saves a value that getBestScore() reads back', () => {
    const data = stubStorage()
    setBestScore(250)
    expect(data.get(KEY)).toBe('250')
    expect(getBestScore()).toBe(250)
  })

  it('getBestScore() reflects the latest of several saves', () => {
    stubStorage()
    setBestScore(40)
    setBestScore(95)
    expect(getBestScore()).toBe(95)
  })

  it('setBestScore() writes only under the namespaced key', () => {
    const data = stubStorage()
    setBestScore(7)
    expect([...data.keys()]).toEqual([KEY])
  })

  it('reads a saved decimal as a whole number', () => {
    stubStorage({ [KEY]: '128.9' })
    expect(getBestScore()).toBe(128)
  })

  it('returns 0 when localStorage does not exist at all', () => {
    vi.stubGlobal('localStorage', undefined)
    expect(getBestScore()).toBe(0)
    expect(() => setBestScore(5)).not.toThrow()
  })

  it('setBestScore() does not throw when storage is blocked', () => {
    vi.stubGlobal('localStorage', {
      setItem: () => {
        throw new Error('full')
      },
    })
    expect(() => setBestScore(10)).not.toThrow()
  })
})

describe('Syntax Rush best score storage (spec 0002)', () => {
  const SYNTAX_KEY = 'livecode-game-bestscore-syntax'

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('reads 0 when nothing is saved or the value is corrupted', () => {
    stubStorage()
    expect(getSyntaxBestScore()).toBe(0)
    stubStorage({ [SYNTAX_KEY]: 'not-a-number' })
    expect(getSyntaxBestScore()).toBe(0)
  })

  it('saves and reads its own key, leaving the Classic key alone', () => {
    const data = stubStorage({ [KEY]: '128' })
    setSyntaxBestScore(70)
    expect(getSyntaxBestScore()).toBe(70)
    expect(data.get(KEY)).toBe('128')
    expect(getBestScore()).toBe(128)
  })

  it('never throws when storage is missing or blocked', () => {
    vi.stubGlobal('localStorage', undefined)
    expect(getSyntaxBestScore()).toBe(0)
    expect(() => setSyntaxBestScore(5)).not.toThrow()
  })
})

describe('total score storage (spec 0004, AC-18 and AC-19)', () => {
  const TOTAL_KEY = 'livecode-game-total-score'

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('reads null when nothing is saved', () => {
    stubStorage()
    expect(getTotalScore()).toBeNull()
  })

  it('reads a saved 0 as 0, not as "not set"', () => {
    stubStorage({ [TOTAL_KEY]: '0' })
    expect(getTotalScore()).toBe(0)
  })

  it.each(['abc', '', '  ', 'NaN', 'Infinity', '-5'])('reads the corrupted value %j as null', (value) => {
    stubStorage({ [TOTAL_KEY]: value })
    expect(getTotalScore()).toBeNull()
  })

  it('reads null instead of throwing when storage is blocked or missing', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked')
      },
    })
    expect(getTotalScore()).toBeNull()
    vi.stubGlobal('localStorage', undefined)
    expect(getTotalScore()).toBeNull()
    expect(() => setTotalScore(5)).not.toThrow()
  })

  it('setTotalScore() writes only its own key', () => {
    const data = stubStorage({ [KEY]: '128' })
    setTotalScore(900)
    expect(getTotalScore()).toBe(900)
    expect(data.get(KEY)).toBe('128')
  })

  it('loadTotalScore() saves the seed when no total exists', () => {
    const data = stubStorage()
    expect(loadTotalScore(450)).toBe(450)
    expect(data.get(TOTAL_KEY)).toBe('450')
  })

  it('loadTotalScore() ignores the seed once a total exists, however many times it runs', () => {
    const data = stubStorage()
    expect(loadTotalScore(450)).toBe(450)
    expect(loadTotalScore(450)).toBe(450)
    expect(loadTotalScore(999)).toBe(450)
    expect(data.get(TOTAL_KEY)).toBe('450')
  })
})

describe('Word Rush best WPM storage (spec 0005, AC-21)', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('reads 0 when nothing is saved or the value is corrupted', () => {
    stubStorage()
    expect(getWordBestWpm()).toBe(0)
    stubStorage({ 'livecode-game-best-wpm-word': 'abc' })
    expect(getWordBestWpm()).toBe(0)
    stubStorage({ 'livecode-game-best-wpm-word': '-4' })
    expect(getWordBestWpm()).toBe(0)
  })

  it('saves and reads its own key only', () => {
    const data = stubStorage()
    setWordBestWpm(42)
    expect(getWordBestWpm()).toBe(42)
    expect([...data.keys()]).toEqual(['livecode-game-best-wpm-word'])
  })

  it('never throws when storage is blocked', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    })
    expect(getWordBestWpm()).toBe(0)
    expect(() => setWordBestWpm(10)).not.toThrow()
  })
})

describe('typing totals storage (spec 0005, AC-22)', () => {
  const TOTALS_KEY = 'livecode-game-typing-totals'
  const ZERO = { wpmChars: 0, seconds: 0, correctKeys: 0, totalKeys: 0 }

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('reads zeros when nothing is saved', () => {
    stubStorage()
    expect(getTypingTotals()).toEqual(ZERO)
  })

  it('reads back what was saved, decimal seconds included', () => {
    const data = stubStorage()
    setTypingTotals({ wpmChars: 120, seconds: 31.75, correctKeys: 125, totalKeys: 130 })
    expect(getTypingTotals()).toEqual({ wpmChars: 120, seconds: 31.75, correctKeys: 125, totalKeys: 130 })
    expect([...data.keys()]).toEqual([TOTALS_KEY])
  })

  it.each([
    ['not JSON', 'abc'],
    ['a number', '5'],
    ['null', 'null'],
    ['a negative field', '{"wpmChars":1,"seconds":-1,"correctKeys":1,"totalKeys":1}'],
    ['a missing field', '{"wpmChars":1,"seconds":1,"correctKeys":1}'],
    ['a string field', '{"wpmChars":"1","seconds":1,"correctKeys":1,"totalKeys":1}'],
  ])('reads zeros for %s', (_label, raw) => {
    stubStorage({ [TOTALS_KEY]: raw })
    expect(getTypingTotals()).toEqual(ZERO)
  })

  it('ignores extra fields', () => {
    stubStorage({ [TOTALS_KEY]: '{"wpmChars":5,"seconds":2,"correctKeys":6,"totalKeys":7,"extra":true}' })
    expect(getTypingTotals()).toEqual({ wpmChars: 5, seconds: 2, correctKeys: 6, totalKeys: 7 })
  })

  it('reads zeros instead of throwing when storage is blocked or missing, and ignores a failed write', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    })
    expect(getTypingTotals()).toEqual(ZERO)
    expect(() => setTypingTotals(ZERO)).not.toThrow()
    vi.stubGlobal('localStorage', undefined)
    expect(getTypingTotals()).toEqual(ZERO)
  })
})
