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

  // --- Settings ---
  resetProgress: () => {
    clearProgress()
    set({ bestScore: 0, syntaxBestScore: 0, wordBestWpm: 0, totalScore: 0,
      typingTotals: { wpmChars: 0, seconds: 0, correctKeys: 0, totalKeys: 0 },
    })
  },
}))
