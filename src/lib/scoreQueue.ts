// Pure rules for submitting scores and the offline retry queue (spec 0009,
// AC-10, AC-11). No Supabase import, no storage: tested in plain Node.

import type { GameMode } from '../engine/types'

/** The game mode names in the database. The only bridge from `GameMode` is `dbMode` below. */
export type DbGameMode = 'classic' | 'syntax-rush' | 'word-rush' | 'library'

const DB_MODES: Record<GameMode, DbGameMode> = {
  classic: 'classic',
  syntax: 'syntax-rush',
  word: 'word-rush',
  library: 'library',
}

export function dbMode(mode: GameMode): DbGameMode {
  return DB_MODES[mode]
}

/** One score waiting to be sent. `userId` is null when it was queued without a known user (AC-10, `unavailable`). */
export type QueuedScore = {
  /** The row id, made once when the run ends, so a retry never creates a second row. */
  id: string
  userId: string | null
  gameMode: DbGameMode
  score: number
  wpm: number | null
  accuracy: number | null
}

/** Most scores the queue holds; the oldest is dropped past this (AC-11). */
export const SCORE_QUEUE_MAX = 20

/** The database limits (spec 0009 migration), applied before sending so a legal run never breaks a check. */
const SCORE_MAX = 1_000_000
const WPM_MAX = 400
const ACCURACY_MAX = 100

const clamp = (value: number, max: number) => Math.min(max, Math.max(0, Math.round(value)))
const clampOrNull = (value: number | null | undefined, max: number) =>
  value === null || value === undefined || !Number.isFinite(value) ? null : clamp(value, max)

/** A finished run, as the store hands it over. Word Rush passes its WPM as `score` (AC-10). */
export type RunScore = { mode: GameMode; score: number; wpm?: number | null; accuracy?: number | null }

/**
 * The row to send for a finished run, or null when there is nothing to send
 * (a score of 0 after rounding, AC-10). Values are rounded and clamped to
 * the database limits; Word Rush's score is a WPM, so it gets the WPM cap.
 */
export function toQueued(run: RunScore, userId: string | null, id: string): QueuedScore | null {
  if (!Number.isFinite(run.score)) return null
  const gameMode = dbMode(run.mode)
  const score = clamp(run.score, gameMode === 'word-rush' ? WPM_MAX : SCORE_MAX)
  if (score <= 0) return null
  return {
    id,
    userId,
    gameMode,
    score,
    wpm: clampOrNull(run.wpm, WPM_MAX),
    accuracy: clampOrNull(run.accuracy, ACCURACY_MAX),
  }
}

/** Adds an entry (replacing one with the same id), keeping only the newest SCORE_QUEUE_MAX. */
export function enqueue(queue: readonly QueuedScore[], entry: QueuedScore): QueuedScore[] {
  return [...queue.filter((e) => e.id !== entry.id), entry].slice(-SCORE_QUEUE_MAX)
}

/** The entries this signed in user may send: their own, plus any queued without a user. */
export function sendable(queue: readonly QueuedScore[], userId: string): QueuedScore[] {
  return queue.filter((e) => e.userId === null || e.userId === userId)
}

export function removeEntry(queue: readonly QueuedScore[], id: string): QueuedScore[] {
  return queue.filter((e) => e.id !== id)
}

/** What to do with a score after an insert attempt (AC-11). */
export type InsertOutcome = 'sent' | 'retry' | 'drop'

/**
 * Sorts an insert result. No error, or a duplicate id (`23505`), means the
 * row is there. A request that got no answer (status 0 or missing), a 401
 * or a 5xx is worth retrying. Anything else (a check, foreign key or RLS
 * refusal, bad input) will fail the same way every time, so it is dropped.
 */
export function insertOutcome(error: { code?: string } | null, status: number | undefined): InsertOutcome {
  if (!error) return 'sent'
  if (error.code === '23505') return 'sent'
  if (!status || status === 401 || status >= 500) return 'retry'
  return 'drop'
}
