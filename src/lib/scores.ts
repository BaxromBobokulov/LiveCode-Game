// Scores, leaderboard and stats over Supabase (spec 0009). Nothing here
// throws: a failed submit is queued or dropped (AC-11), a failed read
// returns { ok: false } for the screen to show its error state.

import { SUPABASE_STORAGE_KEY, getSupabase } from './supabase'
import { getScoreQueue, hasStoredItem, setScoreQueue } from './storage'
import {
  enqueue,
  insertOutcome,
  removeEntry,
  sendable,
  toQueued,
  type DbGameMode,
  type InsertOutcome,
  type QueuedScore,
  type RunScore,
} from './scoreQueue'

/** The auth facts a submit needs. Passed in by the caller so this file never imports a store. */
export type SubmitAuth = { status: string; userId: string | null }

function newId(): string {
  return crypto.randomUUID()
}

/** One insert. Any thrown error or missing client counts as "retry later". */
async function sendEntry(entry: QueuedScore): Promise<InsertOutcome> {
  try {
    const supabase = await getSupabase()
    if (!supabase) return 'retry'
    const { error, status } = await supabase.from('scores').insert({
      id: entry.id,
      game_mode: entry.gameMode,
      score: entry.score,
      wpm: entry.wpm,
      accuracy: entry.accuracy,
    })
    return insertOutcome(error, status)
  } catch {
    return 'retry'
  }
}

function addToQueue(entry: QueuedScore): void {
  setScoreQueue(enqueue(getScoreQueue(), entry))
}

/**
 * Sends a finished run's score (AC-10). Fire and forget: returns at once.
 * Signed in: sent now, queued when it is worth retrying. Supabase failed to
 * load but a session is saved on this device: queued for later. Anything
 * else (signed out, accounts off, still loading): nothing is sent.
 */
export function submitRun(run: RunScore, auth: SubmitAuth): void {
  if (auth.status === 'signedIn' && auth.userId) {
    const entry = toQueued(run, auth.userId, newId())
    if (!entry) return
    void sendEntry(entry).then((outcome) => {
      if (outcome === 'retry') addToQueue(entry)
    })
    return
  }
  if (auth.status === 'unavailable' && hasStoredItem(SUPABASE_STORAGE_KEY)) {
    const entry = toQueued(run, null, newId())
    if (entry) addToQueue(entry)
  }
}

let flushing = false

/**
 * Sends this user's queued scores (AC-11): one flush at a time, one row per
 * request, oldest first. Each entry leaves the queue after its own success
 * or a permanent refusal; the first "retry" stops the flush until next time.
 */
export async function flushScoreQueue(userId: string): Promise<void> {
  if (flushing) return
  flushing = true
  try {
    for (const entry of sendable(getScoreQueue(), userId)) {
      const outcome = await sendEntry(entry)
      if (outcome === 'retry') break
      // Read again: a run may have queued another score while this one was sending.
      setScoreQueue(removeEntry(getScoreQueue(), entry.id))
    }
  } finally {
    flushing = false
  }
}

// --- Reads ---

export type Result<T> = { ok: true; value: T } | { ok: false }

export type LeaderRow = { rank: number; userId: string; name: string; score: number }

/** Top players per mode shown on the leaderboard (AC-13). */
export const LEADERBOARD_SIZE = 20

const toNumber = (value: unknown): number => (typeof value === 'number' ? value : Number(value) || 0)

/** The top 20 players of one mode, one row each (AC-13, AC-14). */
export async function fetchLeaderboard(mode: DbGameMode): Promise<Result<LeaderRow[]>> {
  try {
    const supabase = await getSupabase()
    if (!supabase) return { ok: false }
    const { data, error } = await supabase
      .from('leaderboard')
      .select('rank,user_id,name,score')
      .eq('game_mode', mode)
      .order('score', { ascending: false })
      .order('name')
      .order('user_id')
      .limit(LEADERBOARD_SIZE)
    if (error || !data) return { ok: false }
    return {
      ok: true,
      value: data.map((row) => ({
        rank: toNumber(row.rank),
        userId: String(row.user_id),
        name: String(row.name),
        score: toNumber(row.score),
      })),
    }
  } catch {
    return { ok: false }
  }
}

/** This player's rank and score in one mode, or null when they have none (AC-15). */
export async function fetchMyRank(mode: DbGameMode, userId: string): Promise<Result<{ rank: number; score: number } | null>> {
  try {
    const supabase = await getSupabase()
    if (!supabase) return { ok: false }
    const { data, error } = await supabase
      .from('leaderboard')
      .select('rank,score')
      .eq('game_mode', mode)
      .eq('user_id', userId)
      .maybeSingle()
    if (error) return { ok: false }
    return { ok: true, value: data ? { rank: toNumber(data.rank), score: toNumber(data.score) } : null }
  } catch {
    return { ok: false }
  }
}

/** One mode on the Your stats cards (Stats v1). */
export type ModeStats = { gameMode: DbGameMode; best: number; runs: number; lastPlayedAt: string; rank: number }

/** One run in Recent activity (Stats v1). */
export type RecentRun = { id: string; gameMode: DbGameMode; score: number; createdAt: string }

export type MyStats = { memberSince: string | null; modes: ModeStats[]; recent: RecentRun[] }

/** Recent activity length (Stats v1). */
export const RECENT_RUNS = 10

/** Everything the Your stats section shows (Stats v1, confirmed 2026-12-06). Three small reads, run together. */
export async function fetchMyStats(userId: string): Promise<Result<MyStats>> {
  try {
    const supabase = await getSupabase()
    if (!supabase) return { ok: false }
    const [profile, modes, recent] = await Promise.all([
      supabase.from('profiles').select('created_at').eq('id', userId).maybeSingle(),
      supabase.from('leaderboard').select('game_mode,score,runs,last_played_at,rank').eq('user_id', userId),
      supabase
        .from('scores')
        .select('id,game_mode,score,created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(RECENT_RUNS),
    ])
    if (profile.error || modes.error || recent.error) return { ok: false }
    return {
      ok: true,
      value: {
        memberSince: profile.data ? String(profile.data.created_at) : null,
        modes: (modes.data ?? []).map((row) => ({
          gameMode: row.game_mode as DbGameMode,
          best: toNumber(row.score),
          runs: toNumber(row.runs),
          lastPlayedAt: String(row.last_played_at),
          rank: toNumber(row.rank),
        })),
        recent: (recent.data ?? []).map((row) => ({
          id: String(row.id),
          gameMode: row.game_mode as DbGameMode,
          score: toNumber(row.score),
          createdAt: String(row.created_at),
        })),
      },
    }
  } catch {
    return { ok: false }
  }
}
