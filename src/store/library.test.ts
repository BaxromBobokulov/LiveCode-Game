import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BOOKS, findBook, type Book } from '../constants/books'
import { chapterText } from '../engine/library'
import type { ChapterSnapshot } from '../engine/types'

// Library in the store (spec 0006): starting, saving, resuming, finishing and
// abandoning books. The store reads localStorage once, when its module is
// first imported, like a real page load; each test loads a fresh "page".

const { trackLoadFailed } = vi.hoisted(() => ({ trackLoadFailed: vi.fn() }))
vi.mock('../lib/analytics', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/analytics')>()),
  trackLibraryChapterLoadFailed: (...args: unknown[]) => trackLoadFailed(...args),
}))

const LIBRARY_KEY = 'livecode-game-library'
const BADGES_KEY = 'livecode-game-library-badges'
const TOTAL_KEY = 'livecode-game-total-score'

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

/** A chapter's typing text, loaded the way the game loads it (spec 0007). */
const textOf = async (bookId: string, chapterId: string) => chapterText(await findBook(bookId)!.loadChapter(chapterId))
const firstChapterText = (bookId: string) => textOf(bookId, findBook(bookId)!.chapters[0].id)

/** An all correct snapshot of the first `n` characters of `text`. */
const typedSnap = (text: string, n: number, seconds: number): ChapterSnapshot => ({
  typed: text.slice(0, n),
  correctKeys: n,
  totalKeys: n,
  seconds,
})

describe('Library in the store (spec 0006)', () => {
  beforeEach(() => vi.resetModules())
  afterEach(() => vi.unstubAllGlobals())

  it('saves, banks once, quits, and resumes at the exact place after a reload', async () => {
    const data = stubStorage({ [TOTAL_KEY]: '0' })
    const store = await loadPage()
    const text = await firstChapterText('otkan-kunlar')

    expect(await store.getState().startLibraryGame('otkan-kunlar')).toBe('started')
    expect(store.getState()).toMatchObject({ status: 'playing', mode: 'library', libraryBookId: 'otkan-kunlar' })

    // 50 correct characters: round(50 x 0.4) = 20 points, banked now.
    store.getState().saveLibraryProgress(typedSnap(text, 50, 30))
    store.getState().saveLibraryProgress(typedSnap(text, 50, 30)) // the same snapshot again
    expect(store.getState().totalScore).toBe(20)
    expect(store.getState().typingTotals).toEqual({ wpmChars: 50, seconds: 30, correctKeys: 50, totalKeys: 50 })

    // Save and Quit: pause (saves the same snapshot), save again, back to the menu.
    store.getState().pauseGame()
    store.getState().saveLibraryProgress(typedSnap(text, 50, 30))
    store.getState().resetToMenu()
    expect(store.getState().totalScore).toBe(20)
    expect(data.get(TOTAL_KEY)).toBe('20')

    // A new page load: the place is there, exactly.
    const reloaded = await loadPage()
    expect(reloaded.getState().library['otkan-kunlar']).toMatchObject({
      chapterId: 'bob-01',
      typed: text.slice(0, 50),
      seconds: 30,
      bestCorrect: 50,
    })
    expect(await reloaded.getState().startLibraryGame('otkan-kunlar')).toBe('started')
    expect(reloaded.getState().totalScore).toBe(20)
    expect(JSON.parse(data.get(LIBRARY_KEY)!)['otkan-kunlar'].typed).toBe(text.slice(0, 50))
  })

  it('ignores saves outside a Library run', async () => {
    stubStorage()
    const store = await loadPage()
    store.getState().saveLibraryProgress(typedSnap('x'.repeat(10), 10, 5))
    expect(store.getState().library).toEqual({})
    store.getState().startWordGame()
    store.getState().saveLibraryProgress(typedSnap('x'.repeat(10), 10, 5))
    expect(store.getState().library).toEqual({})
  })

  it('refuses a 4th book; abandoning frees a slot and keeps points and badges', async () => {
    const badge = { earnedAt: '2026-12-01', wpm: 40, accuracy: 90 }
    const data = stubStorage({ [BADGES_KEY]: JSON.stringify({ 'study-in-scarlet': badge }) })
    const store = await loadPage()
    const [a, b, c, d] = BOOKS.map((book) => book.id)

    for (const id of [a, b, c]) {
      expect(await store.getState().startLibraryGame(id)).toBe('started')
      store.getState().saveLibraryProgress(typedSnap(await firstChapterText(id), 10, 5))
      store.getState().resetToMenu()
    }
    const pointsBefore = store.getState().totalScore
    expect(pointsBefore).toBe(12)

    expect(await store.getState().startLibraryGame(d)).toBe('blocked')
    expect(store.getState().status).toBe('menu')
    expect(store.getState().library[d]).toBeUndefined()
    // Continuing one of the 3 is never limited.
    expect(await store.getState().startLibraryGame(a)).toBe('started')
    store.getState().resetToMenu()

    store.getState().abandonBook(b)
    expect(store.getState().library[b]).toBeUndefined()
    expect(JSON.parse(data.get(LIBRARY_KEY)!)[b]).toBeUndefined()
    expect(store.getState().totalScore).toBe(pointsBefore)
    expect(store.getState().libraryBadges['study-in-scarlet']).toEqual(badge)

    expect(await store.getState().startLibraryGame(d)).toBe('started')
  })

  it('finishes chapters across sessions, then the book: results, next chapter, badge, freed slot', async () => {
    const data = stubStorage({ [TOTAL_KEY]: '0' })
    const store = await loadPage()
    const book = findBook('christmas-carol')!

    // Chapter 1 over two sessions.
    const text1 = await textOf(book.id, book.chapters[0].id)
    await store.getState().startLibraryGame(book.id)
    store.getState().saveLibraryProgress(typedSnap(text1, 40, 20))
    store.getState().resetToMenu()
    await store.getState().startLibraryGame(book.id)
    store.getState().endLibraryGame(typedSnap(text1, text1.length, 60))

    let result = store.getState().lastLibraryResult!
    expect(store.getState().status).toBe('gameover')
    expect(result).toMatchObject({ chapterId: 'chapter-1', chapterIndex: 0, chapterCount: 3, bookFinished: false, seconds: 60 })
    expect(result.points).toBe(Math.round(text1.length * 0.4))
    // Total Score equals the chapter's points exactly: nothing banked twice.
    expect(store.getState().totalScore).toBe(result.points)
    expect(store.getState().library[book.id]).toMatchObject({ chapterId: 'chapter-2', typed: '', bestCorrect: 0 })

    // Chapters 2 and 3 ("Next chapter").
    for (const chapter of book.chapters.slice(1)) {
      expect(await store.getState().startLibraryGame(book.id)).toBe('started')
      const text = await textOf(book.id, chapter.id)
      store.getState().endLibraryGame(typedSnap(text, text.length, 60))
    }
    result = store.getState().lastLibraryResult!
    expect(result).toMatchObject({ chapterId: 'chapter-3', bookFinished: true, badgeIsNew: true })
    expect(store.getState().library[book.id]).toBeUndefined()
    const badge = store.getState().libraryBadges[book.id]
    expect(badge.earnedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(badge.accuracy).toBe(100)
    expect(JSON.parse(data.get(BADGES_KEY)!)[book.id]).toEqual(badge)

    // Read again and finish again: the first badge is kept.
    for (const chapter of book.chapters) {
      await store.getState().startLibraryGame(book.id)
      const text = await textOf(book.id, chapter.id)
      store.getState().endLibraryGame(typedSnap(text, text.length, 30))
    }
    expect(store.getState().lastLibraryResult).toMatchObject({ bookFinished: true, badgeIsNew: false })
    expect(store.getState().libraryBadges[book.id]).toEqual(badge)
  })

  it('a second endLibraryGame for the same run changes nothing', async () => {
    stubStorage()
    const store = await loadPage()
    const text = await firstChapterText('christmas-carol')
    await store.getState().startLibraryGame('christmas-carol')
    store.getState().endLibraryGame(typedSnap(text, text.length, 60))
    const after = store.getState()
    store.getState().endLibraryGame(typedSnap(text, text.length, 60))
    expect(store.getState().totalScore).toBe(after.totalScore)
    expect(store.getState().library).toBe(after.library)
  })

  it('ignores saved progress for books that are not in the list, and drops it on the next write', async () => {
    const ghost = {
      chapterId: 'x',
      length: 10,
      typed: '',
      correctKeys: 0,
      totalKeys: 0,
      seconds: 0,
      bestCorrect: 0,
      totals: { wpmChars: 0, seconds: 0, correctKeys: 0, totalKeys: 0 },
    }
    const data = stubStorage({ [LIBRARY_KEY]: JSON.stringify({ a1: ghost, a2: ghost, a3: ghost }) })
    const store = await loadPage()
    expect(data.has(LIBRARY_KEY)).toBe(true)
    expect(await store.getState().startLibraryGame('otkan-kunlar')).toBe('started')
    expect(Object.keys(JSON.parse(data.get(LIBRARY_KEY)!))).toEqual(['otkan-kunlar'])
  })

  it('Reset Progress clears Library progress and badges', async () => {
    const data = stubStorage({ [BADGES_KEY]: JSON.stringify({ 'otkan-kunlar': { earnedAt: '2026-12-01', wpm: 1, accuracy: 1 } }) })
    const store = await loadPage()
    await store.getState().startLibraryGame('christmas-carol')
    store.getState().resetToMenu()
    store.getState().resetProgress()
    expect(store.getState().library).toEqual({})
    expect(store.getState().libraryBadges).toEqual({})
    expect(data.has(LIBRARY_KEY)).toBe(false)
    expect(data.has(BADGES_KEY)).toBe(false)
  })
})

describe('Loading chapter text on demand (spec 0007)', () => {
  beforeEach(() => {
    vi.resetModules()
    trackLoadFailed.mockClear()
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  /** A fresh page plus the same `Book` object its store uses, so its loader can be spied on. */
  async function loadPageWithBook(bookId: string) {
    const store = await loadPage()
    const books = await import('../constants/books')
    return { store, book: books.findBook(bookId)! }
  }

  /** A promise the test resolves or rejects by hand, to hold a load open. */
  function deferred<T>() {
    let resolve!: (value: T) => void
    let reject!: (error: Error) => void
    const promise = new Promise<T>((res, rej) => {
      resolve = res
      reject = rej
    })
    return { promise, resolve, reject }
  }

  /** Makes `book`'s loader wait for the test on `chapterId`, and load normally otherwise. */
  function holdChapter(book: Book, chapterId: string) {
    const real = book.loadChapter
    const held = deferred<readonly string[]>()
    const spy = vi.spyOn(book, 'loadChapter').mockImplementation((id) => (id === chapterId ? held.promise : real(id)))
    return { held, spy, real }
  }

  it('starts with the loaded text in libraryChapter, and clears it when the run ends', async () => {
    stubStorage()
    const { store, book } = await loadPageWithBook('christmas-carol')
    expect(await store.getState().startLibraryGame(book.id)).toBe('started')
    const paragraphs = await book.loadChapter('chapter-1')
    expect(store.getState().libraryChapter).toEqual({ bookId: book.id, chapterId: 'chapter-1', paragraphs })
    expect(store.getState().libraryOpening).toBeNull()

    store.getState().resetToMenu()
    expect(store.getState().libraryChapter).toBeNull()

    await store.getState().startLibraryGame(book.id)
    const text = await textOf(book.id, 'chapter-1')
    store.getState().endLibraryGame(typedSnap(text, text.length, 30))
    expect(store.getState().status).toBe('gameover')
    expect(store.getState().libraryChapter).toBeNull()
  })

  it('a failed load returns failed and changes nothing: no slot, no run, no save; the failure is tracked', async () => {
    const data = stubStorage()
    const { store, book } = await loadPageWithBook('christmas-carol')
    vi.spyOn(book, 'loadChapter').mockRejectedValue(new Error('offline'))

    expect(await store.getState().startLibraryGame(book.id)).toBe('failed')
    expect(store.getState()).toMatchObject({ status: 'menu', library: {}, libraryOpening: null, libraryChapter: null })
    expect(data.has(LIBRARY_KEY)).toBe(false)
    expect(trackLoadFailed).toHaveBeenCalledWith(book.id, 'chapter-1', 1)

    // The caller's try count is passed through.
    expect(await store.getState().startLibraryGame(book.id, { attempt: 2 })).toBe('failed')
    expect(trackLoadFailed).toHaveBeenLastCalledWith(book.id, 'chapter-1', 2)
  })

  it('shows the book as opening while it loads, and a second press does nothing', async () => {
    stubStorage()
    const { store, book } = await loadPageWithBook('christmas-carol')
    const { held, spy } = holdChapter(book, 'chapter-1')

    const first = store.getState().startLibraryGame(book.id)
    expect(store.getState().libraryOpening).toBe(book.id)
    expect(await store.getState().startLibraryGame(book.id)).toBe('blocked')
    expect(await store.getState().startLibraryGame('study-in-scarlet')).toBe('blocked')

    held.resolve(['One paragraph that is long enough for this test.'])
    expect(await first).toBe('started')
    expect(spy.mock.calls.filter(([id]) => id === 'chapter-1')).toHaveLength(1)
  })

  it('starts nothing when another run began while the chapter was loading', async () => {
    stubStorage()
    const { store, book } = await loadPageWithBook('christmas-carol')
    const { held } = holdChapter(book, 'chapter-1')

    const pending = store.getState().startLibraryGame(book.id)
    store.getState().startWordGame()
    held.resolve(['Some text.'])
    expect(await pending).toBe('blocked')
    expect(store.getState()).toMatchObject({ mode: 'word', status: 'playing', library: {}, libraryChapter: null })
  })

  it('starts nothing when the book was abandoned while its chapter was loading', async () => {
    stubStorage()
    const { store, book } = await loadPageWithBook('christmas-carol')
    // Get the book to chapter 2, then go back to the menu.
    await store.getState().startLibraryGame(book.id)
    const text = await textOf(book.id, 'chapter-1')
    store.getState().endLibraryGame(typedSnap(text, text.length, 30))
    store.getState().resetToMenu()

    const { held } = holdChapter(book, 'chapter-2')
    const pending = store.getState().startLibraryGame(book.id)
    store.getState().abandonBook(book.id)
    held.resolve(['Chapter two text.'])
    expect(await pending).toBe('blocked')
    expect(store.getState().status).toBe('menu')
    expect(store.getState().library[book.id]).toBeUndefined()
  })

  it('prefetches the next chapter, and a failed prefetch changes nothing', async () => {
    stubStorage()
    const { store, book } = await loadPageWithBook('christmas-carol')
    const real = book.loadChapter
    const spy = vi.spyOn(book, 'loadChapter').mockImplementation((id) => (id === 'chapter-2' ? Promise.reject(new Error('offline')) : real(id)))

    expect(await store.getState().startLibraryGame(book.id)).toBe('started')
    expect(spy).toHaveBeenCalledWith('chapter-2')
    await Promise.resolve()
    expect(store.getState()).toMatchObject({ status: 'playing', mode: 'library' })
    expect(trackLoadFailed).not.toHaveBeenCalled()
  })

  it('saves nothing when the loaded text is missing or belongs to another chapter', async () => {
    const data = stubStorage()
    const { store, book } = await loadPageWithBook('christmas-carol')
    await store.getState().startLibraryGame(book.id)
    const text = await textOf(book.id, 'chapter-1')
    const before = data.get(LIBRARY_KEY)

    store.setState({ libraryChapter: { bookId: book.id, chapterId: 'chapter-2', paragraphs: ['Wrong chapter.'] } })
    store.getState().saveLibraryProgress(typedSnap(text, 20, 10))
    store.setState({ libraryChapter: null })
    store.getState().saveLibraryProgress(typedSnap(text, 20, 10))
    expect(data.get(LIBRARY_KEY)).toBe(before)
    expect(store.getState().totalScore).toBe(0)
  })
})
