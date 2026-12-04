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
import type { ChapterSnapshot, LibraryBadges, LibraryProgress, LibraryResult } from '../engine/types'
import { getLibraryBadges, getLibraryProgress, setLibraryBadges, setLibraryProgress } from '../lib/storage'
import { findBook, BOOKS } from '../constants/books'
import {
  abandonBook as removeBook,
  applySave,
  canStartBook,
  chapterPercent,
  chapterText,
  earnBadge,
  finishChapter,
  localDateString,
  resumeChapter,
  startBook,
} from '../engine/library'
import { correctChars } from '../engine/wordRush'
import { averageAccuracy, averageWpm } from '../engine/progress'
import { trackLibraryBookAbandoned, trackLibraryBookFinished, trackLibraryGameOver } from '../lib/analytics'

/**
 * Saves Library progress or badges, dropping entries for books no longer in
 * BOOKS (spec 0006, AC-16): they are kept in storage until the next write.
 */
function knownOnly<T>(record: Record<string, T>): Record<string, T> {
  return Object.fromEntries(Object.entries(record).filter(([id]) => findBook(id)))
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
  /** The last finished chapter, for the results screen. */
  lastLibraryResult: LibraryResult | null
  /**
   * Starts or continues a book. Adds it to progress when it is not there yet.
   * Returns false (and changes nothing) for an unknown id or when 3 other books are in progress.
   */
  startLibraryGame: (bookId: string) => boolean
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
  },

  resetToMenu: () => set({ status: 'menu', score: 0 }),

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
  },

  // --- Library (spec 0006) ---
  library: getLibraryProgress(),
  libraryBadges: getLibraryBadges(),
  libraryBookId: null,
  lastLibraryResult: null,

  startLibraryGame: (bookId) => {
    const book = findBook(bookId)
    if (!book || !canStartBook(get().library, bookId, BOOKS)) return false
    const library = startBook(get().library, book)
    if (library !== get().library) setLibraryProgress(knownOnly(library))
    const { chapter, resume } = resumeChapter(library[bookId], book)
    // One set call, so no render ever sees 'playing' together with the old mode or book.
    set({ status: 'playing', mode: 'library', score: 0, libraryBookId: bookId, lastLibraryResult: null, library })
    trackGameStart('library', { book_id: bookId, chapter_id: chapter.id, resumed: resume.typed.length > 0 })
    return true
  },

  saveLibraryProgress: (snapshot) => {
    const { status, mode, libraryBookId, library } = get()
    if (mode !== 'library' || (status !== 'playing' && status !== 'paused') || !libraryBookId) return
    const book = findBook(libraryBookId)
    const entry = library[libraryBookId]
    if (!book || !entry) return
    const saved = applySave(entry, book, snapshot)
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
    const { libraryBookId, library, libraryBadges } = get()
    const book = findBook(libraryBookId)
    const entry = libraryBookId ? library[libraryBookId] : undefined
    if (!book || !entry) return

    // Results come from the saved chapter values, across every session of the chapter.
    const { chapter, index } = resumeChapter(entry, book)
    const correct = correctChars(chapterText(chapter), entry.typed)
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
    }
    set({ status: 'gameover', score: points, lastLibraryResult: result, library: progress, libraryBadges: badges })
    trackLibraryGameOver(result)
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
    const percent = chapterPercent(resume.typed.length, chapterText(chapter).length)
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
