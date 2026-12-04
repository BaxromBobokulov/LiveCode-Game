import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Settings: Reset Progress and the sound setting, at the storage and store level.
//
// Like totalScore.test.ts, the store and sound modules read localStorage once,
// when first imported. A "page load" here resets the module cache and imports
// them again against the same stubbed storage.

const CLASSIC_KEY = 'livecode-game-bestscore'
const SYNTAX_KEY = 'livecode-game-bestscore-syntax'
const WORD_KEY = 'livecode-game-best-wpm-word'
const TOTAL_KEY = 'livecode-game-total-score'
const TYPING_KEY = 'livecode-game-typing-totals'
const SOUND_KEY = 'livecode-game-sound'
const LIBRARY_KEY = 'livecode-game-library'
const BADGES_KEY = 'livecode-game-library-badges'

const TYPING = JSON.stringify({ wpmChars: 500, seconds: 60, correctKeys: 95, totalKeys: 100 })

/** A player with progress in every mode, who turned sound off. */
const FULL_PLAYER = {
  [CLASSIC_KEY]: '300',
  [SYNTAX_KEY]: '150',
  [WORD_KEY]: '42',
  [TOTAL_KEY]: '2000',
  [TYPING_KEY]: TYPING,
  [SOUND_KEY]: 'off',
  // Library progress and a badge (spec 0006, AC-20).
  [LIBRARY_KEY]: '{}',
  [BADGES_KEY]: JSON.stringify({ 'otkan-kunlar': { earnedAt: '2026-12-01', wpm: 40, accuracy: 95 } }),
}

/** A localStorage stand in with removeItem, plus a log of every write and removal. */
function stubStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  const writes: string[] = []
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      writes.push(`set ${key}`)
      data.set(key, value)
    },
    removeItem: (key: string) => {
      writes.push(`remove ${key}`)
      data.delete(key)
    },
  })
  return { data, writes }
}

async function loadPage() {
  vi.resetModules()
  const { useGameStore } = await import('./gameStore')
  const sound = await import('../lib/sound')
  return { store: useGameStore, sound }
}

describe('Reset Progress', () => {
  beforeEach(() => vi.resetModules())
  afterEach(() => vi.unstubAllGlobals())

  it('clears every progress key and zeroes the store at once (no reload needed)', async () => {
    const { data } = stubStorage(FULL_PLAYER)
    const { store } = await loadPage()
    expect(store.getState().totalScore).toBe(2000)

    store.getState().resetProgress()

    const state = store.getState()
    expect(state.bestScore).toBe(0)
    expect(state.syntaxBestScore).toBe(0)
    expect(state.wordBestWpm).toBe(0)
    expect(state.totalScore).toBe(0)
    expect(state.typingTotals).toEqual({ wpmChars: 0, seconds: 0, correctKeys: 0, totalKeys: 0 })

    expect(data.has(CLASSIC_KEY)).toBe(false)
    expect(data.has(SYNTAX_KEY)).toBe(false)
    expect(data.has(WORD_KEY)).toBe(false)
    expect(data.has(TYPING_KEY)).toBe(false)
    expect(data.has(LIBRARY_KEY)).toBe(false)
    expect(data.has(BADGES_KEY)).toBe(false)
    expect(state.libraryBadges).toEqual({})
    // Written as 0, not removed: a missing total would mean "seed me" (spec 0004, AC-19).
    expect(data.get(TOTAL_KEY)).toBe('0')
  })

  it('leaves the sound setting alone, in storage and in memory', async () => {
    const { data, writes } = stubStorage(FULL_PLAYER)
    const { store, sound } = await loadPage()
    expect(sound.isSoundEnabled()).toBe(false)

    store.getState().resetProgress()

    expect(data.get(SOUND_KEY)).toBe('off')
    expect(writes.some((entry) => entry.endsWith(SOUND_KEY))).toBe(false)
    expect(sound.isSoundEnabled()).toBe(false)
  })

  it('leaves keys that are not this game\'s alone', async () => {
    const { data } = stubStorage({ ...FULL_PLAYER, 'some-other-app': 'keep me' })
    const { store } = await loadPage()
    store.getState().resetProgress()
    expect(data.get('some-other-app')).toBe('keep me')
  })

  it('stays reset after a reload: nothing is reseeded from old values', async () => {
    const { data } = stubStorage(FULL_PLAYER)
    const first = await loadPage()
    first.store.getState().resetProgress()

    const second = await loadPage()
    expect(second.store.getState().totalScore).toBe(0)
    expect(second.store.getState().bestScore).toBe(0)
    expect(second.store.getState().syntaxBestScore).toBe(0)
    expect(data.get(TOTAL_KEY)).toBe('0')
  })

  it('counts new runs from zero after a reset', async () => {
    const { data } = stubStorage(FULL_PLAYER)
    const { store } = await loadPage()
    store.getState().resetProgress()

    store.getState().startGame()
    store.getState().endGame(80)

    expect(store.getState().totalScore).toBe(80)
    expect(store.getState().bestScore).toBe(80)
    expect(data.get(TOTAL_KEY)).toBe('80')
    expect(data.get(CLASSIC_KEY)).toBe('80')
  })

  it('never throws and still zeroes the store when storage is blocked', async () => {
    stubStorage(FULL_PLAYER)
    const { store } = await loadPage()
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
      removeItem: () => {
        throw new Error('blocked')
      },
    })

    expect(() => store.getState().resetProgress()).not.toThrow()
    expect(store.getState().totalScore).toBe(0)
    expect(store.getState().bestScore).toBe(0)
  })
})

describe('first load after this release (no silent reset)', () => {
  beforeEach(() => vi.resetModules())
  afterEach(() => vi.unstubAllGlobals())

  it('keeps a returning player\'s progress and still seeds the total once', async () => {
    // A player from before spec 0004: bests only, no total, no sound key.
    const { data, writes } = stubStorage({ [CLASSIC_KEY]: '300', [SYNTAX_KEY]: '150', [WORD_KEY]: '42', [TYPING_KEY]: TYPING })
    const { store, sound } = await loadPage()

    expect(store.getState().totalScore).toBe(450)
    expect(store.getState().bestScore).toBe(300)
    expect(store.getState().syntaxBestScore).toBe(150)
    expect(store.getState().wordBestWpm).toBe(42)
    expect(store.getState().typingTotals.totalKeys).toBe(100)
    expect(sound.isSoundEnabled()).toBe(true)

    // The only write on load is the one time total seed. Nothing removed, no sound key written.
    expect(writes).toEqual([`set ${TOTAL_KEY}`])
    expect(data.has(SOUND_KEY)).toBe(false)
  })

  it('touches nothing on load for a player who already has a total', async () => {
    const { writes } = stubStorage({ ...FULL_PLAYER, [SOUND_KEY]: 'on' })
    const { store } = await loadPage()
    expect(store.getState().totalScore).toBe(2000)
    expect(writes).toEqual([])
  })
})

describe('sound setting', () => {
  beforeEach(() => vi.resetModules())
  afterEach(() => vi.unstubAllGlobals())

  it('defaults to on when never set, unknown, or blocked', async () => {
    stubStorage()
    expect((await loadPage()).sound.isSoundEnabled()).toBe(true)

    stubStorage({ [SOUND_KEY]: 'garbage' })
    expect((await loadPage()).sound.isSoundEnabled()).toBe(true)

    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked')
      },
    })
    expect((await loadPage()).sound.isSoundEnabled()).toBe(true)
  })

  it('is off only when "off" is saved, and the choice survives a reload', async () => {
    const { data } = stubStorage()
    const first = await loadPage()
    first.sound.setSoundEnabled(false)
    expect(data.get(SOUND_KEY)).toBe('off')

    const second = await loadPage()
    expect(second.sound.isSoundEnabled()).toBe(false)
    second.sound.setSoundEnabled(true)
    expect(data.get(SOUND_KEY)).toBe('on')
  })

  it('does not change any progress key', async () => {
    const { writes } = stubStorage({ ...FULL_PLAYER })
    const { sound } = await loadPage()
    sound.setSoundEnabled(true)
    expect(writes).toEqual([`set ${SOUND_KEY}`])
  })

  it('skips playback when off, without ever creating an AudioContext', async () => {
    stubStorage({ [SOUND_KEY]: 'off' })
    const AudioContextSpy = vi.fn()
    vi.stubGlobal('window', { AudioContext: AudioContextSpy })
    const { sound } = await loadPage()

    sound.playBlip(1)
    expect(AudioContextSpy).not.toHaveBeenCalled()

    // Turned back on: the blip reaches Web Audio again (the spy is a broken
    // context, so playBlip's own guard swallows the error, as before).
    sound.setSoundEnabled(true)
    expect(() => sound.playBlip(1)).not.toThrow()
    expect(AudioContextSpy).toHaveBeenCalledTimes(1)
  })

  it('never throws when saving is blocked', async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {
        throw new Error('blocked')
      },
    })
    const { sound } = await loadPage()
    expect(() => sound.setSoundEnabled(false)).not.toThrow()
    expect(sound.isSoundEnabled()).toBe(false)
  })
})
