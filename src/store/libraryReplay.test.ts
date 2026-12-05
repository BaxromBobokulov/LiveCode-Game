import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BOOKS, findBook } from '../constants/books'
import { chapterText, inProgressIds } from '../engine/library'
import type { BookProgress, ChapterSnapshot } from '../engine/types'

// Replays in the store (spec 0008, AC-13 to AC-15, AC-18): a done chapter is
// typed again without touching the saved place, the reading slots or the
// badge, and still banks points. Each test loads a fresh "page", like
// library.test.ts, so what the store reads from localStorage is real.

const LIBRARY_KEY = 'livecode-game-library'
const BADGES_KEY = 'livecode-game-library-badges'
const TOTAL_KEY = 'livecode-game-total-score'

const BOOK = 'christmas-carol'
const BADGE = { earnedAt: '2026-11-01', wpm: 40, accuracy: 90 }

function stubStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  })
  return data
}

async function loadPage() {
  vi.resetModules()
  const { useGameStore } = await import('./gameStore')
  return useGameStore
}

const textOf = async (bookId: string, chapterId: string) => chapterText(await findBook(bookId)!.loadChapter(chapterId))

const typedSnap = (text: string, n: number, seconds: number): ChapterSnapshot => ({
  typed: text.slice(0, n),
  correctKeys: n,
  totalKeys: n,
  seconds,
})

/** A saved place `typed` characters into `chapterId`, as storage holds it. */
async function savedPlace(bookId: string, chapterId: string, typed: number): Promise<BookProgress> {
  const chapter = findBook(bookId)!.chapters.find((c) => c.id === chapterId)!
  const text = await textOf(bookId, chapterId)
  return {
    chapterId,
    length: chapter.length,
    typed: text.slice(0, typed),
    correctKeys: typed,
    totalKeys: typed,
    seconds: 12,
    bestCorrect: typed,
    totals: { wpmChars: 300, seconds: 90, correctKeys: 300, totalKeys: 310 },
  }
}

describe('Library replays in the store (spec 0008)', () => {
  beforeEach(() => vi.resetModules())
  afterEach(() => vi.unstubAllGlobals())

  it('a replay leaves the saved place and storage untouched, and banks points', async () => {
    const place = await savedPlace(BOOK, 'chapter-3', 20)
    const saved = JSON.stringify({ [BOOK]: place })
    const data = stubStorage({ [LIBRARY_KEY]: saved, [TOTAL_KEY]: '0' })
    const store = await loadPage()
    const before = store.getState().library

    expect(await store.getState().startLibraryGame(BOOK, { chapterId: 'chapter-1' })).toBe('started')
    expect(store.getState()).toMatchObject({ status: 'playing', mode: 'library', libraryBookId: BOOK })
    expect(store.getState().libraryReplay).toMatchObject({ chapterId: 'chapter-1', typed: '' })
    expect(store.getState().libraryChapter?.chapterId).toBe('chapter-1')

    // 50 correct characters: round(50 x 0.4) = 20 points, banked now, like a saved read.
    const text = await textOf(BOOK, 'chapter-1')
    store.getState().saveLibraryProgress(typedSnap(text, 50, 30))
    store.getState().saveLibraryProgress(typedSnap(text, 50, 30)) // the same snapshot again
    expect(store.getState().totalScore).toBe(20)
    expect(store.getState().typingTotals).toMatchObject({ wpmChars: 50, seconds: 30 })
    expect(store.getState().library).toBe(before)
    expect(data.get(LIBRARY_KEY)).toBe(saved)

    // The chapter ends: results only, with the whole chapter's points.
    store.getState().endLibraryGame(typedSnap(text, text.length, 120))
    const result = store.getState().lastLibraryResult!
    expect(result).toMatchObject({ replay: true, bookFinished: false, badgeIsNew: false, chapterIndex: 0 })
    expect(store.getState().totalScore).toBe(result.points)
    expect(store.getState()).toMatchObject({ status: 'gameover', libraryReplay: null, libraryChapter: null })
    expect(store.getState().library).toEqual({ [BOOK]: place })
    expect(data.get(LIBRARY_KEY)).toBe(saved)
    expect(data.has(BADGES_KEY)).toBe(false)

    // The saved place still resumes exactly where it was.
    store.getState().resetToMenu()
    expect(await store.getState().startLibraryGame(BOOK)).toBe('started')
    expect(store.getState().libraryChapter?.chapterId).toBe('chapter-3')
    expect(store.getState().libraryReplay).toBeNull()
    expect(store.getState().library[BOOK].typed).toBe(place.typed)
  })

  it('quitting a replay keeps the points banked so far and drops the replay', async () => {
    const place = await savedPlace(BOOK, 'chapter-2', 10)
    const saved = JSON.stringify({ [BOOK]: place })
    const data = stubStorage({ [LIBRARY_KEY]: saved, [TOTAL_KEY]: '0' })
    const store = await loadPage()

    await store.getState().startLibraryGame(BOOK, { chapterId: 'chapter-1' })
    const text = await textOf(BOOK, 'chapter-1')
    store.getState().pauseGame()
    store.getState().saveLibraryProgress(typedSnap(text, 25, 15))
    store.getState().resetToMenu()

    expect(store.getState().totalScore).toBe(10)
    expect(data.get(TOTAL_KEY)).toBe('10')
    expect(store.getState().libraryReplay).toBeNull()
    expect(data.get(LIBRARY_KEY)).toBe(saved)
  })

  it('a replay takes no slot: it starts with 3 books in progress, and creates no entry', async () => {
    const [a, b, c] = BOOKS.map((book) => book.id).filter((id) => id !== BOOK)
    const progress = {
      [a]: await savedPlace(a, findBook(a)!.chapters[0].id, 0),
      [b]: await savedPlace(b, findBook(b)!.chapters[0].id, 0),
      [c]: await savedPlace(c, findBook(c)!.chapters[0].id, 0),
    }
    stubStorage({ [LIBRARY_KEY]: JSON.stringify(progress), [BADGES_KEY]: JSON.stringify({ [BOOK]: BADGE }) })
    const store = await loadPage()

    // A saved Read again would need a 4th slot: refused.
    expect(await store.getState().startLibraryGame(BOOK)).toBe('blocked')
    // A replay of the finished book does not.
    expect(await store.getState().startLibraryGame(BOOK, { chapterId: 'chapter-2' })).toBe('started')
    expect(store.getState().library[BOOK]).toBeUndefined()
    expect(inProgressIds(store.getState().library, BOOKS)).toHaveLength(3)
  })

  it('replaying the last chapter of a finished book never finishes it or changes the badge', async () => {
    const data = stubStorage({ [BADGES_KEY]: JSON.stringify({ [BOOK]: BADGE }) })
    const store = await loadPage()
    const last = findBook(BOOK)!.chapters.at(-1)!

    expect(await store.getState().startLibraryGame(BOOK, { chapterId: last.id })).toBe('started')
    const text = await textOf(BOOK, last.id)
    store.getState().endLibraryGame(typedSnap(text, text.length, 60))

    expect(store.getState().lastLibraryResult).toMatchObject({ replay: true, bookFinished: false, badgeIsNew: false })
    expect(store.getState().libraryBadges[BOOK]).toEqual(BADGE)
    expect(JSON.parse(data.get(BADGES_KEY)!)).toEqual({ [BOOK]: BADGE })
    expect(store.getState().library).toEqual({})
  })

  it('a locked chapter refuses to start and loads nothing', async () => {
    stubStorage()
    const store = await loadPage()
    const book = findBook(BOOK)!
    const load = vi.spyOn(book, 'loadChapter')

    expect(await store.getState().startLibraryGame(BOOK, { chapterId: 'chapter-2' })).toBe('blocked')
    expect(await store.getState().startLibraryGame(BOOK, { chapterId: 'no-such-chapter' })).toBe('blocked')
    expect(load).not.toHaveBeenCalled()
    expect(store.getState().status).not.toBe('playing')
  })

  it('pressing the current chapter is the saved read, not a replay', async () => {
    const place = await savedPlace(BOOK, 'chapter-2', 15)
    stubStorage({ [LIBRARY_KEY]: JSON.stringify({ [BOOK]: place }) })
    const store = await loadPage()

    expect(await store.getState().startLibraryGame(BOOK, { chapterId: 'chapter-2' })).toBe('started')
    expect(store.getState().libraryReplay).toBeNull()
    expect(store.getState().libraryChapter?.chapterId).toBe('chapter-2')
  })

  it('a replay starts nothing when the book was abandoned while its chapter loaded', async () => {
    const place = await savedPlace(BOOK, 'chapter-3', 0)
    stubStorage({ [LIBRARY_KEY]: JSON.stringify({ [BOOK]: place }) })
    const store = await loadPage()
    const book = findBook(BOOK)!
    const real = book.loadChapter
    let release: () => void = () => {}
    vi.spyOn(book, 'loadChapter').mockImplementation(
      (id) => new Promise((resolve) => (release = () => resolve(real(id)))),
    )

    const pending = store.getState().startLibraryGame(BOOK, { chapterId: 'chapter-1' })
    store.getState().abandonBook(BOOK) // chapter 1 is now the current chapter, not a done one
    release()
    expect(await pending).toBe('blocked')
    expect(store.getState().status).not.toBe('playing')
  })
})
