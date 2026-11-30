import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { TypingStats, WordRunSummary } from '../engine/types'

// Word Rush and the typing totals in the store (spec 0005).
//
// The store reads localStorage once, when its module is first imported, like
// a real page load. Each test resets the module cache and imports it again.

const BEST_WPM_KEY = 'livecode-game-best-wpm-word'
const TOTALS_KEY = 'livecode-game-typing-totals'
const TOTAL_SCORE_KEY = 'livecode-game-total-score'

const STATS: TypingStats = { wpm: 40, accuracy: 95 }

function stubStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  })
  return data
}

async function loadPage() {
  vi.resetModules()
  const { useGameStore } = await import('./gameStore')
  return useGameStore
}

/** A finished passage: 100 correct characters in 60 s, 110 keys of which 100 right. */
const summary = (passageId: string, overrides: Partial<WordRunSummary> = {}): WordRunSummary => ({
  passageId,
  correctChars: 100,
  correctKeys: 100,
  totalKeys: 110,
  seconds: 60,
  ...overrides,
})

describe('Word Rush in the store (spec 0005)', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('startWordGame() starts a word run on a passage in one update, and never repeats the last passage', async () => {
    stubStorage()
    const store = await loadPage()
    const listener = vi.fn()
    store.subscribe(listener)

    store.getState().startWordGame()
    expect(listener).toHaveBeenCalledTimes(1)
    const first = store.getState()
    expect(first).toMatchObject({ status: 'playing', mode: 'word', score: 0, lastWordResult: null })
    expect(first.passageId).not.toBeNull()

    let previous = first.passageId
    for (let i = 0; i < 50; i++) {
      store.getState().resetToMenu()
      store.getState().startWordGame()
      expect(store.getState().passageId).not.toBe(previous)
      previous = store.getState().passageId
    }
  })

  it('endWordGame() shows the result and adds rounded points to Total Score', async () => {
    const data = stubStorage({ [TOTAL_SCORE_KEY]: '50' })
    const store = await loadPage()
    store.getState().startWordGame()
    const passageId = store.getState().passageId!
    store.getState().endWordGame(summary(passageId, { correctChars: 273 }))

    const state = store.getState()
    expect(state.status).toBe('gameover')
    expect(state.score).toBe(109) // 273 x 0.4 = 109.2
    expect(state.totalScore).toBe(159)
    expect(data.get(TOTAL_SCORE_KEY)).toBe('159')
    expect(state.lastWordResult).toEqual({
      wpm: Math.round(273 / 5),
      accuracy: 90, // floor(100 x 100 / 110)
      seconds: 60,
      points: 109,
      bestWpm: Math.round(273 / 5),
      isNewBest: true,
      passageId,
    })
  })

  it('saves the best WPM only when it is beaten', async () => {
    const data = stubStorage({ [BEST_WPM_KEY]: '20' })
    const store = await loadPage()
    expect(store.getState().wordBestWpm).toBe(20)

    // 100 chars in 60 s = 20 WPM: a tie is not a new best.
    store.getState().startWordGame()
    store.getState().endWordGame(summary(store.getState().passageId!))
    expect(store.getState().lastWordResult).toMatchObject({ wpm: 20, isNewBest: false, bestWpm: 20 })
    expect(data.get(BEST_WPM_KEY)).toBe('20')

    // 100 chars in 30 s = 40 WPM.
    store.getState().startWordGame()
    store.getState().endWordGame(summary(store.getState().passageId!, { seconds: 30 }))
    expect(store.getState().lastWordResult).toMatchObject({ wpm: 40, isNewBest: true, bestWpm: 40 })
    expect(store.getState().wordBestWpm).toBe(40)
    expect(data.get(BEST_WPM_KEY)).toBe('40')

    // A slower run keeps 40 as the best.
    store.getState().startWordGame()
    store.getState().endWordGame(summary(store.getState().passageId!, { seconds: 120 }))
    expect(store.getState().lastWordResult).toMatchObject({ wpm: 10, isNewBest: false, bestWpm: 40 })
    expect(data.get(BEST_WPM_KEY)).toBe('40')
  })

  it('adds a finished passage to the typing totals', async () => {
    const data = stubStorage()
    const store = await loadPage()
    store.getState().startWordGame()
    store.getState().endWordGame(summary(store.getState().passageId!))
    expect(store.getState().typingTotals).toEqual({ wpmChars: 100, seconds: 60, correctKeys: 100, totalKeys: 110 })
    expect(JSON.parse(data.get(TOTALS_KEY)!)).toEqual({ wpmChars: 100, seconds: 60, correctKeys: 100, totalKeys: 110 })
  })

  it('a second endWordGame() for the same run changes nothing', async () => {
    stubStorage()
    const store = await loadPage()
    store.getState().startWordGame()
    const passageId = store.getState().passageId!
    store.getState().endWordGame(summary(passageId))
    const after = store.getState()
    store.getState().endWordGame(summary(passageId))
    expect(store.getState().totalScore).toBe(after.totalScore)
    expect(store.getState().typingTotals).toEqual(after.typingTotals)
  })

  it('a run quit from pause adds nothing anywhere', async () => {
    const data = stubStorage()
    const store = await loadPage()
    store.getState().startWordGame()
    store.getState().pauseGame()
    store.getState().resetToMenu()
    const state = store.getState()
    expect(state.totalScore).toBe(0)
    expect(state.wordBestWpm).toBe(0)
    expect(state.typingTotals).toEqual({ wpmChars: 0, seconds: 0, correctKeys: 0, totalKeys: 0 })
    expect(data.has(BEST_WPM_KEY)).toBe(false)
    expect(data.has(TOTALS_KEY)).toBe(false)
  })

  it('starts other modes cleanly after a word run', async () => {
    stubStorage()
    const store = await loadPage()
    store.getState().startWordGame()
    store.getState().resetToMenu()
    store.getState().startGame()
    expect(store.getState().mode).toBe('classic')
    store.getState().resetToMenu()
    store.getState().startSyntaxGame()
    expect(store.getState().mode).toBe('syntax')
  })
})

describe('typing totals across both typing modes (spec 0005, AC-22, AC-23)', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('starts from zeros for an existing player and never seeds', async () => {
    const data = stubStorage({ 'livecode-game-bestscore-syntax': '300', [TOTAL_SCORE_KEY]: '900' })
    const store = await loadPage()
    expect(store.getState().typingTotals).toEqual({ wpmChars: 0, seconds: 0, correctKeys: 0, totalKeys: 0 })
    expect(data.has(TOTALS_KEY)).toBe(false)
  })

  it('loads saved totals on a later visit', async () => {
    stubStorage({ [TOTALS_KEY]: '{"wpmChars":50,"seconds":30,"correctKeys":50,"totalKeys":55}' })
    const store = await loadPage()
    expect(store.getState().typingTotals).toEqual({ wpmChars: 50, seconds: 30, correctKeys: 50, totalKeys: 55 })
  })

  it('endSyntaxGame() adds its run, and adds nothing for null', async () => {
    const data = stubStorage()
    const store = await loadPage()
    store.getState().startSyntaxGame()
    store.getState().endSyntaxGame(30, STATS, null)
    expect(store.getState().typingTotals).toEqual({ wpmChars: 0, seconds: 0, correctKeys: 0, totalKeys: 0 })
    expect(data.has(TOTALS_KEY)).toBe(false)

    store.getState().startSyntaxGame()
    store.getState().endSyntaxGame(30, STATS, { wpmChars: 40, seconds: 20.5, correctKeys: 40, totalKeys: 44 })
    expect(store.getState().typingTotals).toEqual({ wpmChars: 40, seconds: 20.5, correctKeys: 40, totalKeys: 44 })
  })

  it('sums Syntax Rush and Word Rush runs together', async () => {
    stubStorage()
    const store = await loadPage()
    store.getState().startSyntaxGame()
    store.getState().endSyntaxGame(30, STATS, { wpmChars: 40, seconds: 20, correctKeys: 40, totalKeys: 44 })
    store.getState().startWordGame()
    store.getState().endWordGame(summary(store.getState().passageId!))
    expect(store.getState().typingTotals).toEqual({ wpmChars: 140, seconds: 80, correctKeys: 140, totalKeys: 154 })
  })
})
