import { LEVEL_SIZE } from '../constants/game'
import type { TypingRun, TypingTotals } from './types'

// Level math for the dashboard's Your Progress panel (spec 0004, AC-20).
// The total is every finished run's score added up, across both modes.

/** Level for a total score: 0 to 499 is Level 1, 500 to 999 is Level 2, and so on. */
export function levelFor(total: number): number {
  return Math.floor(Math.max(0, total) / LEVEL_SIZE) + 1
}

/** Points earned inside the current level, from 0 up to LEVEL_SIZE minus 1. Fills the progress bar. */
export function levelProgress(total: number): number {
  return Math.max(0, total) % LEVEL_SIZE
}

// --- Typing averages (spec 0005, AC-24) ---
// Syntax Rush and Word Rush runs together, weighted by how much each run
// typed: the totals are running sums, so a 3 second run barely moves them.

/** The totals after one more finished typing run. */
export function addTypingRun(totals: TypingTotals, run: TypingRun): TypingTotals {
  return {
    wpmChars: totals.wpmChars + run.wpmChars,
    seconds: totals.seconds + run.seconds,
    correctKeys: totals.correctKeys + run.correctKeys,
    totalKeys: totals.totalKeys + run.totalKeys,
  }
}

/** Avg WPM over every typing run (5 characters = 1 word), or null while under 1 s has been typed. */
export function averageWpm(totals: TypingTotals): number | null {
  if (totals.seconds < 1) return null
  return Math.round(totals.wpmChars / 5 / (totals.seconds / 60))
}

/** Avg Accuracy in whole percent, rounded down, or null before any key was counted. */
export function averageAccuracy(totals: TypingTotals): number | null {
  if (totals.totalKeys === 0) return null
  return Math.floor((100 * totals.correctKeys) / totals.totalKeys)
}
