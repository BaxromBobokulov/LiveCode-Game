import { LEVEL_SIZE } from '../constants/game'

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
