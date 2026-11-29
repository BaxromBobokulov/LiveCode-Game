import { create } from 'zustand'
import type { GameStatus } from '../engine/types'
import { getBestScore, setBestScore } from '../lib/storage'
import type { GameMode, TypingStats } from '../engine/types'
import { getSyntaxBestScore, setSyntaxBestScore } from '../lib/storage'
import { SYNTAX_LIVES } from '../constants/game'
import { trackGameOver, trackGameStart } from '../lib/analytics'
import { loadTotalScore, setTotalScore } from '../lib/storage'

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
  endSyntaxGame: (finalScore: number, stats: TypingStats) => void

  // --- Dashboard progress (spec 0004) ---
  /** Every finished run's score added up, both modes. Grows only at Game Over; a quit run adds nothing. */
  totalScore: number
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

  endSyntaxGame: (finalScore, stats) => {
    const isNewBest = finalScore > get().syntaxBestScore
    if (isNewBest) setSyntaxBestScore(finalScore)
    set({
      status: 'gameover',
      score: finalScore,
      lastStats: stats,
      totalScore: addToTotal(get().totalScore, finalScore),
      ...(isNewBest && { syntaxBestScore: finalScore }),
    })
    trackGameOver('syntax', finalScore, stats)
  },

  // --- Dashboard progress (spec 0004) ---
  // First visit after this shipped: start from both best scores, saved once.
  // Every later visit reads the saved total and ignores this seed.
  totalScore: loadTotalScore(initialBestScore + initialSyntaxBestScore),
}))
