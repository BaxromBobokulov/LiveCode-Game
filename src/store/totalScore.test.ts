import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { TypingStats } from '../engine/types'

// Total score in the store (spec 0004, AC-17 and AC-19).
//
// The store reads localStorage once, when its module is first imported, just
// like a real page load. To simulate a reload, these tests reset the module
// cache and import the store again, against the same stubbed storage.

const CLASSIC_KEY = 'livecode-game-bestscore'
const SYNTAX_KEY = 'livecode-game-bestscore-syntax'
const TOTAL_KEY = 'livecode-game-total-score'

const STATS: TypingStats = { wpm: 40, accuracy: 95 }

/** A localStorage stand in that survives "page loads", the way the real one does. */
function stubStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  })
  return data
}

/** A fresh page load: a brand new store module, created from whatever is in storage now. */
async function loadPage() {
  vi.resetModules()
  const { useGameStore } = await import('./gameStore')
  return useGameStore
}

describe('total score seeding (spec 0004, AC-19)', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('seeds the total from both best scores exactly once, across page loads', async () => {
    // A returning player from before this feature: two best scores, no total yet.
    const data = stubStorage({ [CLASSIC_KEY]: '300', [SYNTAX_KEY]: '150' })

    // First page load: the total is seeded from 300 + 150 and saved.
    const firstLoad = await loadPage()
    expect(firstLoad.getState().totalScore).toBe(450)
    expect(data.get(TOTAL_KEY)).toBe('450')

    // Second page load: the bests are still there, but they are NOT added again.
    const secondLoad = await loadPage()
    expect(secondLoad.getState().totalScore).toBe(450)
    expect(data.get(TOTAL_KEY)).toBe('450')

    // Third page load, for good measure.
    const thirdLoad = await loadPage()
    expect(thirdLoad.getState().totalScore).toBe(450)
  })

  it('does not reseed after the player has earned more, even when a run beat a best', async () => {
    const data = stubStorage({ [CLASSIC_KEY]: '300', [SYNTAX_KEY]: '150' })

    const firstLoad = await loadPage()
    // A new Classic best of 400: total 450 + 400 = 850, and the Classic best becomes 400.
    firstLoad.getState().startGame()
    firstLoad.getState().endGame(400)
    expect(firstLoad.getState().totalScore).toBe(850)
    expect(data.get(CLASSIC_KEY)).toBe('400')

    // Reload: the total stays 850. A reseed would give 400 + 150 = 550; adding the
    // seed again would give 850 + 550 = 1400. Neither may happen.
    const secondLoad = await loadPage()
    expect(secondLoad.getState().totalScore).toBe(850)
    expect(data.get(TOTAL_KEY)).toBe('850')
  })

  it('treats a saved total of 0 as set, so a brand new player is not seeded later', async () => {
    // New player: nothing saved. The seed is 0 + 0, saved as "0".
    const data = stubStorage()
    const firstLoad = await loadPage()
    expect(firstLoad.getState().totalScore).toBe(0)
    expect(data.get(TOTAL_KEY)).toBe('0')

    // Somehow a best appears without passing through the store (say, another
    // tab on an older build). The saved "0" still wins; no seed is added.
    data.set(CLASSIC_KEY, '200')
    const secondLoad = await loadPage()
    expect(secondLoad.getState().totalScore).toBe(0)
  })

  it('reseeds when the saved total is corrupted, since it reads as not set (AC-18)', async () => {
    const data = stubStorage({ [CLASSIC_KEY]: '300', [SYNTAX_KEY]: '150', [TOTAL_KEY]: 'garbage' })
    const load = await loadPage()
    expect(load.getState().totalScore).toBe(450)
    expect(data.get(TOTAL_KEY)).toBe('450')
  })

  it('never writes either best score key while seeding', async () => {
    const data = stubStorage({ [CLASSIC_KEY]: '300', [SYNTAX_KEY]: '150' })
    await loadPage()
    expect(data.get(CLASSIC_KEY)).toBe('300')
    expect(data.get(SYNTAX_KEY)).toBe('150')
  })

  it('works in memory when storage is blocked, without throwing', async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    })
    const load = await loadPage()
    expect(load.getState().totalScore).toBe(0)
    load.getState().startGame()
    load.getState().endGame(70)
    expect(load.getState().totalScore).toBe(70)
  })
})

describe('total score growth (spec 0004, AC-17)', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('adds every finished run from both modes', async () => {
    const data = stubStorage()
    const store = await loadPage()

    store.getState().startGame()
    store.getState().endGame(120)
    store.getState().startSyntaxGame()
    store.getState().endSyntaxGame(80, STATS, null)

    expect(store.getState().totalScore).toBe(200)
    expect(data.get(TOTAL_KEY)).toBe('200')
  })

  it('adds runs that did not beat the best score too', async () => {
    stubStorage({ [CLASSIC_KEY]: '500', [TOTAL_KEY]: '500' })
    const store = await loadPage()

    store.getState().startGame()
    store.getState().endGame(30)

    expect(store.getState().bestScore).toBe(500)
    expect(store.getState().totalScore).toBe(530)
  })

  it('adds nothing for a run quit from the pause menu', async () => {
    const data = stubStorage({ [TOTAL_KEY]: '100' })
    const store = await loadPage()

    store.getState().startGame()
    store.getState().setScore(90)
    store.getState().pauseGame()
    store.getState().resetToMenu()

    expect(store.getState().totalScore).toBe(100)
    expect(data.get(TOTAL_KEY)).toBe('100')
  })
})
