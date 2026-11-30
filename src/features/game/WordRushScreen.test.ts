// @vitest-environment jsdom
//
// Screen level tests for Word Rush (spec 0005). These render the real
// WordRushScreen in a DOM, inside React StrictMode (which mounts effects
// twice in dev), and drive it with real keydown events on window, so the
// finish once wiring (AC-16b) and the pause clock (AC-16) are tested through
// the component, not only through the engine and store underneath it.
//
// Only this file uses a DOM (jsdom); every other test runs in plain Node.

import { act, createElement, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Count game_over calls without sending anything. The rest of analytics stays real (a no op without a key).
const trackWordGameOver = vi.fn()
vi.mock('../../lib/analytics', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/analytics')>()),
  trackWordGameOver: (...args: unknown[]) => trackWordGameOver(...args),
}))

// Tell React this is a test environment, so act() flushes renders and effects.
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

/** The clock the screen reads through performance.now(), in ms. Tests move it by hand. */
let now = 0

let root: Root
let container: HTMLDivElement
let store: typeof import('../../store/gameStore').useGameStore
let passage: string

/** One keydown on window, the way the browser sends it. */
function press(key: string, extra: KeyboardEventInit = {}) {
  window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...extra }))
}

/** Types every character of `text`, one keydown each, inside one act. */
function typeText(text: string) {
  act(() => {
    for (const char of text) press(char)
  })
}

beforeEach(async () => {
  vi.resetModules()
  trackWordGameOver.mockClear()
  localStorage.clear()
  now = 0
  vi.spyOn(performance, 'now').mockImplementation(() => now)

  // A fresh store and screen for every test, like a fresh page load.
  const storeModule = await import('../../store/gameStore')
  const { WordRushScreen } = await import('./WordRushScreen')
  const { PASSAGES } = await import('../../constants/passages')
  store = storeModule.useGameStore

  store.getState().startWordGame()
  passage = PASSAGES.find((p) => p.id === store.getState().passageId)!.text

  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(createElement(StrictMode, null, createElement(WordRushScreen)))
  })
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  vi.restoreAllMocks()
})

describe('WordRushScreen finishes a passage once (AC-16b, AC-18)', () => {
  it('renders the passage in StrictMode and starts empty', () => {
    expect(container.querySelector('p.sr-only')?.textContent).toBe(passage)
    expect(container.querySelector('[role=progressbar]')?.getAttribute('aria-valuenow')).toBe('0')
  })

  it('calls game over exactly once, even when the finishing key and more keys arrive in one burst', () => {
    typeText(passage.slice(0, -1))
    expect(store.getState().status).toBe('playing')

    now = 30_000
    // The finishing key, the same key again, and a spray of extra keys, all
    // before React gets a chance to render: only the first may count.
    act(() => {
      press(passage.at(-1)!)
      press(passage.at(-1)!)
      for (let i = 0; i < 20; i++) press('x')
    })

    const state = store.getState()
    expect(state.status).toBe('gameover')
    expect(trackWordGameOver).toHaveBeenCalledTimes(1)

    // Points went into Total Score once: 0.4 per correct character, rounded.
    const points = Math.round(passage.length * 0.4)
    expect(state.lastWordResult?.points).toBe(points)
    expect(state.score).toBe(points)
    expect(state.totalScore).toBe(points)

    // The typing totals counted the passage once, and none of the extra keys.
    expect(state.typingTotals).toEqual({
      wpmChars: passage.length,
      seconds: 30,
      correctKeys: passage.length,
      totalKeys: passage.length,
    })
    expect(JSON.parse(localStorage.getItem('livecode-game-typing-totals')!).totalKeys).toBe(passage.length)
    expect(localStorage.getItem('livecode-game-total-score')).toBe(String(points))
  })

  it('ignores keys after the finish across separate renders too', () => {
    now = 1_000
    typeText(passage)
    const after = store.getState()
    expect(trackWordGameOver).toHaveBeenCalledTimes(1)

    typeText('more keys after the end')
    act(() => press('Backspace'))
    expect(trackWordGameOver).toHaveBeenCalledTimes(1)
    expect(store.getState().totalScore).toBe(after.totalScore)
    expect(store.getState().typingTotals).toEqual(after.typingTotals)
  })

  it('counts a fixed mistake against accuracy but not against the finish', () => {
    now = 0
    typeText(passage.slice(0, 5))
    act(() => press('#'))
    act(() => press('Backspace'))
    now = 60_000
    typeText(passage.slice(5))
    const result = store.getState().lastWordResult!
    expect(trackWordGameOver).toHaveBeenCalledTimes(1)
    expect(store.getState().typingTotals.totalKeys).toBe(passage.length + 1)
    expect(result.accuracy).toBe(Math.floor((100 * passage.length) / (passage.length + 1)))
  })
})

describe('WordRushScreen pause clock (AC-16, AC-19)', () => {
  it('leaves a mid passage pause out of the active time (Esc to pause, Esc to resume)', () => {
    now = 1_000
    typeText(passage.slice(0, 10)) // the first key starts the clock at 1 s

    now = 3_000
    act(() => press('Escape'))
    expect(store.getState().status).toBe('paused')

    // Keys while paused do nothing.
    typeText('zzz')
    expect(container.querySelector('[role=progressbar]')?.getAttribute('aria-valuenow')).toBe('10')

    now = 13_000 // 10 s paused
    act(() => press('Escape'))
    expect(store.getState().status).toBe('playing')

    now = 15_000
    typeText(passage.slice(10))

    // 1 s to 3 s, then 13 s to 15 s: 4 s active. The 10 s pause is not counted.
    expect(store.getState().lastWordResult?.seconds).toBe(4)
  })

  it('subtracts nothing for a pause before the first key, so time is never negative', () => {
    now = 0
    act(() => store.getState().pauseGame())
    now = 10_000
    act(() => store.getState().resumeGame())

    now = 10_000
    typeText(passage.slice(0, -1))
    now = 12_000
    typeText(passage.slice(-1))

    expect(store.getState().lastWordResult?.seconds).toBe(2)
  })

  it('counts every pause after the first key, from any source (Esc, the store, window blur)', () => {
    now = 0
    typeText(passage.slice(0, 3))

    now = 1_000
    act(() => press('Escape')) // pause 1: 5 s
    now = 6_000
    act(() => press('Escape'))

    now = 7_000
    act(() => store.getState().pauseGame()) // pause 2: 3 s, the pause button's path
    now = 10_000
    act(() => store.getState().resumeGame())

    now = 11_000
    act(() => {
      window.dispatchEvent(new Event('blur')) // pause 3: 9 s, losing window focus
    })
    expect(store.getState().status).toBe('paused')
    now = 20_000
    act(() => store.getState().resumeGame())

    now = 21_000
    typeText(passage.slice(3))

    // 21 s of wall time minus 5 + 3 + 9 = 17 s of pauses: 4 s active.
    expect(store.getState().lastWordResult?.seconds).toBe(4)
  })
})
