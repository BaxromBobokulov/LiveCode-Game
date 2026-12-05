// @vitest-environment jsdom
//
// Screen level tests for Library (spec 0006), on the shared TypingScreen,
// inside React StrictMode, driven by real keydown events on window.

import { act, createElement, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LIBRARY_SAVE_MS } from '../../constants/game'

const trackLibraryGameOver = vi.fn()
vi.mock('../../lib/analytics', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/analytics')>()),
  trackLibraryGameOver: (...args: unknown[]) => trackLibraryGameOver(...args),
}))

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const BOOK_ID = 'christmas-carol'
let now = 0
let root: Root
let container: HTMLDivElement
let store: typeof import('../../store/gameStore').useGameStore
let text: string

function press(key: string) {
  window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
}

function typeText(value: string) {
  act(() => {
    for (const char of value) press(char)
  })
}

const saved = () => store.getState().library[BOOK_ID]

/** A fresh page: modules, store and screen, with whatever is in localStorage. */
async function openPage() {
  vi.resetModules()
  const storeModule = await import('../../store/gameStore')
  const { LibraryScreen } = await import('./LibraryScreen')
  const { findBook } = await import('../../constants/books')
  const { chapterText } = await import('../../engine/library')
  store = storeModule.useGameStore
  await store.getState().startLibraryGame(BOOK_ID)
  const book = findBook(BOOK_ID)!
  text = chapterText(await book.loadChapter(book.chapters[0].id))

  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(createElement(StrictMode, null, createElement(LibraryScreen)))
  })
}

function closePage() {
  act(() => root.unmount())
  container.remove()
}

beforeEach(async () => {
  trackLibraryGameOver.mockClear()
  localStorage.clear()
  now = 0
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] })
  await openPage()
})

afterEach(() => {
  closePage()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

const progressValue = () => container.querySelector('[role=progressbar]')?.getAttribute('aria-valuenow')
const hintText = () => container.querySelector('[aria-live=polite]')?.textContent

describe('LibraryScreen saving (AC-14)', () => {
  it('shows the label and "Start typing" for a new chapter', () => {
    expect(container.textContent).toContain('A Christmas Carol · Chapter 1 (1 of 3)')
    expect(hintText()).toBe('Start typing')
    expect(progressValue()).toBe('0')
  })

  it('saves every LIBRARY_SAVE_MS while playing, only when something changed', () => {
    now = 1_000
    typeText(text.slice(0, 20))
    expect(saved().typed).toBe('')

    now = 6_000
    act(() => vi.advanceTimersByTime(LIBRARY_SAVE_MS))
    expect(saved()).toMatchObject({ typed: text.slice(0, 20), correctKeys: 20, totalKeys: 20, seconds: 5 })
    expect(store.getState().totalScore).toBe(8)
  })

  it('saves on pause, and Save and Quit saves and goes back to the menu', () => {
    typeText(text.slice(0, 10))
    act(() => press('Escape'))
    expect(saved().typed).toBe(text.slice(0, 10))

    const quit = [...container.querySelectorAll('button')].find((b) => b.textContent?.includes('Save and Quit'))!
    act(() => quit.click())
    expect(store.getState().status).toBe('menu')
    expect(trackLibraryGameOver).not.toHaveBeenCalled()
  })

  it('saves on pagehide', () => {
    typeText(text.slice(0, 7))
    act(() => {
      window.dispatchEvent(new Event('pagehide'))
    })
    expect(saved().typed).toBe(text.slice(0, 7))
  })
})

describe('LibraryScreen resume (AC-13, AC-27)', () => {
  it('reopens with the typed text and a mistake on screen, and Backspace reaches the mistake', async () => {
    now = 0
    typeText(text.slice(0, 5))
    typeText('#') // a mistake at position 5
    now = 4_000
    act(() => press('Escape')) // saves
    closePage()

    // A new page load: Continue.
    store.getState().resetToMenu()
    await openPage()
    expect(progressValue()).toBe('6')
    expect(hintText()).toBe('Continue typing')
    expect(container.querySelector('.text-danger')?.textContent).toBe(text[5])

    act(() => press('Backspace'))
    expect(progressValue()).toBe('5')
    expect(hintText()).toBe('')
  })

  it('finishes the chapter across two sessions with the combined time, once', async () => {
    now = 0
    typeText(text.slice(0, 30))
    now = 10_000
    act(() => press('Escape'))
    closePage()
    store.getState().resetToMenu()

    await openPage()
    now = 100_000
    typeText(text.slice(30, -1))
    now = 110_000
    act(() => {
      press(text.at(-1)!)
      press('x')
    })

    const result = store.getState().lastLibraryResult!
    expect(store.getState().status).toBe('gameover')
    expect(trackLibraryGameOver).toHaveBeenCalledTimes(1)
    expect(result.seconds).toBe(20) // 10 s in each session
    expect(result.points).toBe(Math.round(text.length * 0.4))
    expect(store.getState().totalScore).toBe(result.points)
    expect(saved()).toMatchObject({ chapterId: 'chapter-2', typed: '' })
  })
})

describe('LibraryScreen paragraphs (AC-26)', () => {
  it('renders each paragraph as a block, with the joining space shown as ↵', () => {
    const box = container.querySelector('[aria-hidden].font-mono')!
    expect(box.children).toHaveLength(4)
    expect(box.textContent?.match(/↵/g)).toHaveLength(3)
  })
})

describe('LibraryScreen replay (spec 0008, AC-14)', () => {
  it('starts a done chapter empty, quits with "Quit to Chapters", banks points, and keeps the saved place', async () => {
    // Finish chapter 1 in the saved read, so the place moves to chapter 2.
    typeText(text)
    expect(store.getState().status).toBe('gameover')
    expect(saved()).toMatchObject({ chapterId: 'chapter-2', typed: '' })
    const pointsBefore = store.getState().totalScore
    closePage()

    // Replay chapter 1.
    expect(await store.getState().startLibraryGame(BOOK_ID, { chapterId: 'chapter-1' })).toBe('started')
    const { LibraryScreen } = await import('./LibraryScreen')
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    act(() => {
      root.render(createElement(StrictMode, null, createElement(LibraryScreen)))
    })
    expect(container.textContent).toContain('Chapter 1 (1 of 3)')
    expect(hintText()).toBe('Start typing')

    typeText(text.slice(0, 25))
    act(() => press('Escape'))
    const quit = [...container.querySelectorAll('button')].find((b) => b.textContent?.includes('Quit to Chapters'))!
    expect(container.textContent).not.toContain('Save and Quit')
    act(() => quit.click())

    expect(store.getState().status).toBe('menu')
    expect(store.getState().totalScore).toBe(pointsBefore + 10)
    expect(saved()).toMatchObject({ chapterId: 'chapter-2', typed: '' })
    expect(store.getState().libraryReplay).toBeNull()
  })
})
