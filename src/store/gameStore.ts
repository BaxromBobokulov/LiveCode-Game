import { create } from 'zustand'
import type { GameStatus } from '../engine/types'
import { getBestScore, setBestScore } from '../lib/storage'
import type { GameMode, TypingStats } from '../engine/types'
import { getSyntaxBestScore, setSyntaxBestScore } from '../lib/storage'
import { SYNTAX_LIVES } from '../constants/game'
import { trackGameOver, trackGameStart } from '../lib/analytics'
import { loadTotalScore, setTotalScore } from '../lib/storage'
import type { TypingRun, TypingTotals, WordResult, WordRunSummary } from '../engine/types'
import { getTypingTotals, getWordBestWpm, setTypingTotals, setWordBestWpm } from '../lib/storage'
import { trackWordGameOver } from '../lib/analytics'
import { PASSAGES } from '../constants/passages'
import { pickPassage, wordRushPoints, wordRushStats } from '../engine/wordRush'
import { addTypingRun } from '../engine/progress'
import { clearProgress } from '../lib/storage'
import type { BookProgress, ChapterSnapshot, LibraryBadges, LibraryProgress, LibraryResult } from '../engine/types'
import { getLibraryBadges, getLibraryProgress, setLibraryBadges, setLibraryProgress } from '../lib/storage'
import { findBook, BOOKS, type Book } from '../constants/books'
import {
  abandonBook as removeBook,
  applySave,
  canStartBook,
  chapterAction,
  chapterPercent,
  chapterText,
  chapterToOpen,
  earnBadge,
  finishChapter,
  localDateString,
  resumeChapter,
  startBook,
} from '../engine/library'
import { correctChars } from '../engine/wordRush'
import { averageAccuracy, averageWpm } from '../engine/progress'
import { trackLibraryBookAbandoned, trackLibraryBookFinished, trackLibraryGameOver } from '../lib/analytics'
import { trackLibraryChapterLoadFailed } from '../lib/analytics'
import { submitRun } from '../lib/scores'
import type { RunScore } from '../lib/scoreQueue'
import { useAuthStore } from './authStore'

/**
 * Sends a finished run to the leaderboard when the player is signed in (spec
 * 0009, AC-10). Fire and forget: the results screen never waits for it.
 */
function submitToLeaderboard(run: RunScore): void {
  const { status, userId } = useAuthStore.getState()
  submitRun(run, { status, userId })
}

/**
 * Saves Library progress or badges, dropping entries for books no longer in
 * BOOKS (spec 0006, AC-16): they are kept in storage until the next write.
 */
function knownOnly<T>(record: Record<string, T>): Record<string, T> {
  return Object.fromEntries(Object.entries(record).filter(([id]) => findBook(id)))
}

/**
 * The loaded text of the entry's current chapter, or null when the loaded
 * chapter is missing or is another chapter (spec 0007, AC-11). A run never
 * loads text itself; it only uses what `startLibraryGame` loaded. `entry` is
 * the book's saved entry, or the replay's own state (spec 0008).
 */
function loadedChapterText(loaded: LibraryChapter | null, entry: BookProgress, book: Book): string | null {
  if (!loaded || loaded.bookId !== book.id) return null
  if (resumeChapter(entry, book).chapter.id !== loaded.chapterId) return null
  return chapterText(loaded.paragraphs)
}

/** The state a replay starts from: the chapter, nothing typed, zero totals (spec 0008, AC-13). */
function replayStart(chapter: { id: string; length: number }): BookProgress {
  const zero = { wpmChars: 0, seconds: 0, correctKeys: 0, totalKeys: 0 }
  return { chapterId: chapter.id, length: chapter.length, typed: '', correctKeys: 0, totalKeys: 0, seconds: 0, bestCorrect: 0, totals: zero }
}

// Both best scores are read once, when the store is created. The total score
// seed (spec 0004, AC-19) needs them before the store object exists.
const initialBestScore = getBestScore()
const initialSyntaxBestScore = getSyntaxBestScore()

/** Adds a finished run to the total and saves it. A run worth 0 changes nothing, so it skips the write. */
function addToTotal(total: number, runScore: number): number {
  if (runScore <= 0) return total
  const next = total + runScore
  setTotalScore(next)
  return next
}

/** Adds a finished typing run to the Your Progress totals and saves them (spec 0005, AC-23). */
function addToTyping(totals: TypingTotals, run: TypingRun): TypingTotals {
  const next = addTypingRun(totals, run)
  setTypingTotals(next)
  return next
}

/** The loaded text of the chapter a Library run is typing (spec 0007). */
export type LibraryChapter = { bookId: string; chapterId: string; paragraphs: readonly string[] }

/** What `startLibraryGame` did (spec 0007, AC-7 to AC-10). */
export type LibraryStartResult = 'started' | 'blocked' | 'failed'

type GameStore = {
  status: GameStatus
  score: number
  bestScore: number
  startGame: () => void
  /** Updates the live score during a run. Called when a point is gained, not every frame. */
  setScore: (score: number) => void
  /** Freezes a run in place. Does nothing unless a run is playing. */
  pauseGame: () => void
  /** Continues a paused run from where it stopped. Does nothing unless paused. */
  resumeGame: () => void
  endGame: (finalScore: number) => void
  resetToMenu: () => void

  // --- Syntax Rush (spec 0002) ---
  // `mode` is only read while status is playing, paused or gameover.
  // resetToMenu leaves these as they are; the next start overwrites them.
  mode: GameMode
  syntaxBestScore: number
  /** Lives left in the current Syntax Rush run. */
  lives: number
  /** Bugs destroyed in a row in the current Syntax Rush run. */
  combo: number
  /** WPM and accuracy of the last finished Syntax Rush run. */
  lastStats: TypingStats | null
  startSyntaxGame: () => void
  /** Updates lives. Does nothing if the value is unchanged. */
  setLives: (lives: number) => void
  /** Updates the combo. Does nothing if unchanged, so mashing wrong keys at 0 notifies nobody. */
  setCombo: (combo: number) => void
  /**
   * Ends a Syntax Rush run. `run` is its share of the typing totals (spec
   * 0005, AC-23), or null when no key was counted, which adds nothing.
   */
  endSyntaxGame: (finalScore: number, stats: TypingStats, run: TypingRun | null) => void

  // --- Dashboard progress (spec 0004) ---
  /** Every finished run's score added up, all modes. Grows only at Game Over; a quit run adds nothing. */
  totalScore: number

  // --- Word Rush (spec 0005) ---
  /** The passage of the current run, or of the last one. Drives the no repeat rule. */
  passageId: string | null
  wordBestWpm: number
  /** The last finished Word Rush run, for the results screen. */
  lastWordResult: WordResult | null
  /** Running typing sums behind Avg WPM and Avg Accuracy, Syntax Rush and Word Rush together. */
  typingTotals: TypingTotals
  /** Starts a run on a new passage, never the one just before. */
  startWordGame: () => void
  /** Ends a Word Rush run: stats, points, best WPM and typing totals. Called once per passage. */
  endWordGame: (summary: WordRunSummary) => void

  // --- Library (spec 0006) ---
  /** Books in progress: exact place, typed text, counters. Read once, when the store is created. */
  library: LibraryProgress
  libraryBadges: LibraryBadges
  /** The book of the current or last Library run. */
  libraryBookId: string | null
  /**
   * The text of the chapter being typed (spec 0007, AC-11). Set when a run
   * starts, cleared when it ends. Saves and the chapter end use only this.
   */
  libraryChapter: LibraryChapter | null
  /** The book whose chapter is loading, or null. Only one load at a time (spec 0007, AC-8). */
  libraryOpening: string | null
  /** The last finished chapter, for the results screen. */
  lastLibraryResult: LibraryResult | null
  /**
   * The replay being typed (spec 0008, AC-13, AC-14): the chapter's state, in
   * memory only, never saved to storage. Null during a saved read and between runs.
   */
  libraryReplay: BookProgress | null
  /**
   * Starts or continues a book (spec 0007, AC-7). Loads the chapter first;
   * only then adds the book to progress (when it is not there yet) and starts
   * the run. `'blocked'`: unknown id, no free slot, a load already running, or
   * the state changed while loading. `'failed'`: the chapter could not be
   * loaded. Both leave everything unchanged. `attempt` (1, 2, ...) is the
   * caller's count of tries for this chapter, sent with a failure.
   */
  startLibraryGame: (bookId: string, options?: { chapterId?: string; attempt?: number }) => Promise<LibraryStartResult>
  /** Saves the current chapter's snapshot and banks its growth. Safe to call twice with the same snapshot. */
  saveLibraryProgress: (snapshot: ChapterSnapshot) => void
  /** The chapter's last key: saves, then shows results and moves on (next chapter, or the book is finished). */
  endLibraryGame: (snapshot: ChapterSnapshot) => void
  /** Drops a book in progress. Points, averages and any badge stay. */
  abandonBook: (bookId: string) => void

  // --- Settings ---
  /**
   * Wipes all progress (bests, total, typing totals) in storage and in memory,
   * so the dashboard shows zeros at once. Only called after the player
   * confirms in Settings. Leaves the sound setting alone.
   */
  resetProgress: () => void
}

export const useGameStore = create<GameStore>()((set, get) => ({
  status: 'menu',
  score: 0,
  // Read once, when the store is created, so the menu shows it right away.
  bestScore: initialBestScore,

  startGame: () => {
    set({ status: 'playing', score: 0, mode: 'classic' })
    trackGameStart('classic')
  },

  setScore: (score) => set({ score }),

  pauseGame: () => {
    if (get().status === 'playing') set({ status: 'paused' })
  },

  resumeGame: () => {
    if (get().status === 'paused') set({ status: 'playing' })
  },

  endGame: (finalScore) => {
    const isNewBest = finalScore > get().bestScore
    // Only write to storage when the record is actually beaten.
    if (isNewBest) setBestScore(finalScore)
    set({
      status: 'gameover',
      score: finalScore,
      totalScore: addToTotal(get().totalScore, finalScore),
      ...(isNewBest && { bestScore: finalScore }),
    })
    trackGameOver('classic', finalScore)
    submitToLeaderboard({ mode: 'classic', score: finalScore })
  },

  resetToMenu: () => set({ status: 'menu', score: 0, libraryChapter: null, libraryReplay: null }),

  // --- Syntax Rush (spec 0002) ---
  mode: 'classic',
  syntaxBestScore: initialSyntaxBestScore,
  lives: SYNTAX_LIVES,
  combo: 0,
  lastStats: null,

  // One set call, so no render ever sees 'playing' together with the old mode.
  startSyntaxGame: () => {
    set({ status: 'playing', mode: 'syntax', score: 0, lives: SYNTAX_LIVES, combo: 0, lastStats: null })
    trackGameStart('syntax')
  },

  setLives: (lives) => {
    if (get().lives !== lives) set({ lives })
  },

  setCombo: (combo) => {
    if (get().combo !== combo) set({ combo })
  },

  endSyntaxGame: (finalScore, stats, run) => {
    const isNewBest = finalScore > get().syntaxBestScore
    if (isNewBest) setSyntaxBestScore(finalScore)
    set({
      status: 'gameover',
      score: finalScore,
      lastStats: stats,
      totalScore: addToTotal(get().totalScore, finalScore),
      ...(isNewBest && { syntaxBestScore: finalScore }),
      ...(run && { typingTotals: addToTyping(get().typingTotals, run) }),
    })
    trackGameOver('syntax', finalScore, stats)
    submitToLeaderboard({ mode: 'syntax', score: finalScore, wpm: stats.wpm, accuracy: stats.accuracy })
  },

  // --- Dashboard progress (spec 0004) ---
  // First visit after this shipped: start from both best scores, saved once.
  // Every later visit reads the saved total and ignores this seed.
  totalScore: loadTotalScore(initialBestScore + initialSyntaxBestScore),

  // --- Word Rush (spec 0005) ---
  passageId: null,
  wordBestWpm: getWordBestWpm(),
  lastWordResult: null,
  // Read once, never seeded: existing players start from zeros and see "–".
  typingTotals: getTypingTotals(),

  // One set call, so no render ever sees 'playing' together with the old mode or passage.
  startWordGame: () => {
    const passage = pickPassage(PASSAGES, get().passageId)
    set({ status: 'playing', mode: 'word', score: 0, passageId: passage.id, lastWordResult: null })
    trackGameStart('word')
  },

  endWordGame: (summary) => {
    // A second call for the same run (it can only come from a bug) must not add the points twice.
    if (get().status !== 'playing' || get().mode !== 'word') return
    const { correctChars, correctKeys, totalKeys, seconds, passageId } = summary
    const { wpm, accuracy } = wordRushStats(correctChars, correctKeys, totalKeys, seconds)
    const points = wordRushPoints(correctChars)
    const isNewBest = wpm > get().wordBestWpm
    if (isNewBest) setWordBestWpm(wpm)
    const result: WordResult = {
      wpm,
      accuracy,
      seconds,
      points,
      bestWpm: Math.max(wpm, get().wordBestWpm),
      isNewBest,
      passageId,
    }
    set({
      status: 'gameover',
      score: points,
      lastWordResult: result,
      totalScore: addToTotal(get().totalScore, points),
      typingTotals: addToTyping(get().typingTotals, { wpmChars: correctChars, seconds, correctKeys, totalKeys }),
      ...(isNewBest && { wordBestWpm: wpm }),
    })
    trackWordGameOver(result)
    // Word Rush ranks by WPM (spec 0009, AC-10): the score sent is the WPM.
    submitToLeaderboard({ mode: 'word', score: wpm, wpm, accuracy })
  },

  // --- Library (spec 0006) ---
  library: getLibraryProgress(),
  libraryBadges: getLibraryBadges(),
  libraryBookId: null,
  libraryChapter: null,
  libraryOpening: null,
  lastLibraryResult: null,
  libraryReplay: null,

  startLibraryGame: async (bookId, { chapterId, attempt = 1 } = {}) => {
    const book = findBook(bookId)
    if (!book || get().libraryOpening) return 'blocked'
    // A done chapter opens as a replay (spec 0008, AC-13): no slot, and the saved place is never touched.
    const actionNow = () => (chapterId ? chapterAction(get().library, get().libraryBadges, book, chapterId) : null)
    const action = actionNow()
    if (action === 'locked') return 'blocked'
    const replay = action === 'replay'
    if (!replay && !canStartBook(get().library, bookId, BOOKS)) return 'blocked'
    // The chapter to type, from metadata only: the replayed chapter, or else the
    // saved place, or chapter 1 for a new book.
    const chapter = replay ? book.chapters.find((c) => c.id === chapterId)! : chapterToOpen(get().library, book)
    const statusBefore = get().status

    // Load before anything changes, so a failed load uses no slot and starts no run (spec 0007, AC-7).
    set({ libraryOpening: bookId })
    let paragraphs: readonly string[]
    try {
      paragraphs = await book.loadChapter(chapter.id)
    } catch {
      set({ libraryOpening: null })
      trackLibraryChapterLoadFailed(bookId, chapter.id, attempt)
      return 'failed'
    }
    set({ libraryOpening: null })

    // Something changed while loading (another run started, the book was abandoned
    // or progress reset): the loaded text may no longer fit, so start nothing (AC-10).
    if (get().status !== statusBefore || actionNow() !== action) return 'blocked'
    if (replay) {
      set({
        status: 'playing',
        mode: 'library',
        score: 0,
        libraryBookId: bookId,
        libraryChapter: { bookId, chapterId: chapter.id, paragraphs },
        lastLibraryResult: null,
        libraryReplay: replayStart(chapter),
      })
      trackGameStart('library', { book_id: bookId, chapter_id: chapter.id, resumed: false, replay: true })
      const after = book.chapters[book.chapters.indexOf(chapter) + 1]
      if (after) book.loadChapter(after.id).catch(() => {})
      return 'started'
    }
    if (!canStartBook(get().library, bookId, BOOKS)) return 'blocked'
    if (chapterToOpen(get().library, book).id !== chapter.id) return 'blocked'

    const library = startBook(get().library, book)
    if (library !== get().library) setLibraryProgress(knownOnly(library))
    const { index, resume } = resumeChapter(library[bookId], book)
    // One set call, so no render ever sees 'playing' together with the old mode, book or text.
    set({
      status: 'playing',
      mode: 'library',
      score: 0,
      libraryBookId: bookId,
      libraryChapter: { bookId, chapterId: chapter.id, paragraphs },
      lastLibraryResult: null,
      libraryReplay: null,
      library,
    })
    trackGameStart('library', { book_id: bookId, chapter_id: chapter.id, resumed: resume.typed.length > 0, replay: false })

    // Fetch the next chapter quietly, so Next chapter opens at once (AC-12). A failure here is ignored.
    const next = book.chapters[index + 1]
    if (next) book.loadChapter(next.id).catch(() => {})
    return 'started'
  },

  saveLibraryProgress: (snapshot) => {
    const { status, mode, libraryBookId, library, libraryReplay } = get()
    if (mode !== 'library' || (status !== 'playing' && status !== 'paused') || !libraryBookId) return
    const book = findBook(libraryBookId)

    // A replay (spec 0008, AC-14): bank points and averages, keep its place in memory only.
    if (libraryReplay) {
      if (!book) return
      const text = loadedChapterText(get().libraryChapter, libraryReplay, book)
      if (text === null) return
      const { entry: next, run, pointsGained } = applySave(libraryReplay, book, text, snapshot)
      const grew = run.wpmChars > 0 || run.seconds > 0 || run.correctKeys > 0 || run.totalKeys > 0
      set({
        libraryReplay: next,
        totalScore: addToTotal(get().totalScore, pointsGained),
        ...(grew && { typingTotals: addToTyping(get().typingTotals, run) }),
      })
      return
    }

    const entry = library[libraryBookId]
    if (!book || !entry) return
    const text = loadedChapterText(get().libraryChapter, entry, book)
    if (text === null) return
    const saved = applySave(entry, book, text, snapshot)
    const { run, pointsGained } = saved
    const grew = run.wpmChars > 0 || run.seconds > 0 || run.correctKeys > 0 || run.totalKeys > 0
    const moved = saved.entry.typed !== entry.typed || saved.entry.chapterId !== entry.chapterId || saved.entry.length !== entry.length
    // The same snapshot again: nothing to write.
    if (!grew && !moved && pointsGained === 0) return
    const nextLibrary = { ...library, [libraryBookId]: saved.entry }
    setLibraryProgress(knownOnly(nextLibrary))
    set({
      library: nextLibrary,
      totalScore: addToTotal(get().totalScore, pointsGained),
      ...(grew && { typingTotals: addToTyping(get().typingTotals, run) }),
    })
  },

  endLibraryGame: (snapshot) => {
    if (get().status !== 'playing' || get().mode !== 'library') return
    get().saveLibraryProgress(snapshot)

    // A replay ends (spec 0008, AC-15): results only. The saved place, the slots and the badge stay as they were.
    const replay = get().libraryReplay
    if (replay) {
      const book = findBook(get().libraryBookId)
      if (!book) return
      const text = loadedChapterText(get().libraryChapter, replay, book)
      if (text === null) return
      const { chapter, index } = resumeChapter(replay, book)
      const correct = correctChars(text, replay.typed)
      const { wpm, accuracy } = wordRushStats(correct, replay.correctKeys, replay.totalKeys, replay.seconds)
      const result: LibraryResult = {
        bookId: book.id,
        chapterId: chapter.id,
        chapterIndex: index,
        chapterCount: book.chapters.length,
        wpm,
        accuracy,
        seconds: replay.seconds,
        points: wordRushPoints(correct),
        bookFinished: false,
        badgeIsNew: false,
        replay: true,
      }
      set({ status: 'gameover', score: result.points, lastLibraryResult: result, libraryChapter: null, libraryReplay: null })
      trackLibraryGameOver(result)
      return
    }

    const { libraryBookId, library, libraryBadges } = get()
    const book = findBook(libraryBookId)
    const entry = libraryBookId ? library[libraryBookId] : undefined
    if (!book || !entry) return

    // Results come from the saved chapter values, across every session of the chapter.
    const { chapter, index } = resumeChapter(entry, book)
    const text = loadedChapterText(get().libraryChapter, entry, book)
    if (text === null) return
    const correct = correctChars(text, entry.typed)
    const { wpm, accuracy } = wordRushStats(correct, entry.correctKeys, entry.totalKeys, entry.seconds)
    const points = wordRushPoints(correct)

    const { progress, finished } = finishChapter(library, book)
    setLibraryProgress(knownOnly(progress))
    let badges = libraryBadges
    let badgeIsNew = false
    if (finished) {
      const earned = earnBadge(libraryBadges, book.id, localDateString(new Date()), entry.totals)
      badges = earned.badges
      badgeIsNew = earned.isNew
      if (badgeIsNew) setLibraryBadges(knownOnly(badges))
    }

    const result: LibraryResult = {
      bookId: book.id,
      chapterId: chapter.id,
      chapterIndex: index,
      chapterCount: book.chapters.length,
      wpm,
      accuracy,
      seconds: entry.seconds,
      points,
      bookFinished: finished,
      badgeIsNew,
      replay: false,
    }
    set({ status: 'gameover', score: points, lastLibraryResult: result, library: progress, libraryBadges: badges, libraryChapter: null })
    trackLibraryGameOver(result)
    // Library ranks by chars read (spec 0009, AC-10): correct characters, not points. Replays return above.
    submitToLeaderboard({ mode: 'library', score: correct })
    if (finished) {
      trackLibraryBookFinished(book.id, averageWpm(entry.totals) ?? 0, averageAccuracy(entry.totals) ?? 0, badgeIsNew)
    }
  },

  abandonBook: (bookId) => {
    const { library } = get()
    const book = findBook(bookId)
    const entry = library[bookId]
    if (!book || !entry || !Object.prototype.hasOwnProperty.call(library, bookId)) return
    const { chapter, resume } = resumeChapter(entry, book)
    const percent = chapterPercent(resume.typed.length, chapter.length)
    const next = removeBook(library, bookId)
    setLibraryProgress(knownOnly(next))
    set({ library: next })
    trackLibraryBookAbandoned(bookId, chapter.id, percent)
  },

  // --- Settings ---
  resetProgress: () => {
    clearProgress()
    set({ bestScore: 0, syntaxBestScore: 0, wordBestWpm: 0, totalScore: 0,
      typingTotals: { wpmChars: 0, seconds: 0, correctKeys: 0, totalKeys: 0 },
      library: {},
      libraryBadges: {},
    })
  },
}))
