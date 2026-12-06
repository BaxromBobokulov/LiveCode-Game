import type { BookProgress, LibraryBadge, LibraryBadges, LibraryProgress, TypingTotals } from '../engine/types'
import type { QueuedScore } from './scoreQueue'

const BEST_SCORE_KEY = 'livecode-game-bestscore'

/**
 * Reads the saved best score. Returns 0 when nothing is saved, when the saved
 * value is not a usable number, or when localStorage is not available at all
 * (private browsing, blocked storage, or a test running outside a browser).
 */
export function getBestScore(): number {
  try {
    const stored = Number(localStorage.getItem(BEST_SCORE_KEY))
    return Number.isFinite(stored) && stored > 0 ? Math.floor(stored) : 0
  } catch {
    return 0
  }
}

/** Saves the best score. A failed save is ignored: the game still works without it. */
export function setBestScore(score: number): void {
  try {
    localStorage.setItem(BEST_SCORE_KEY, String(score))
  } catch {
    // Storage is full or blocked. The score stays in memory for this visit.
  }
}

// --- Syntax Rush (spec 0002) ---
// Its own key, so the Classic best score above is never touched by it.

const SYNTAX_BEST_SCORE_KEY = 'livecode-game-bestscore-syntax'

/** Reads the saved Syntax Rush best score. Same rules as getBestScore: never throws, bad values read as 0. */
export function getSyntaxBestScore(): number {
  try {
    const stored = Number(localStorage.getItem(SYNTAX_BEST_SCORE_KEY))
    return Number.isFinite(stored) && stored > 0 ? Math.floor(stored) : 0
  } catch {
    return 0
  }
}

/** Saves the Syntax Rush best score. A failed save is ignored. */
export function setSyntaxBestScore(score: number): void {
  try {
    localStorage.setItem(SYNTAX_BEST_SCORE_KEY, String(score))
  } catch {
    // Storage is full or blocked. The score stays in memory for this visit.
  }
}

// --- Total score (spec 0004) ---
// Every finished run's score added up, both modes together. Its own key, so
// neither best score key is ever written by it.

const TOTAL_SCORE_KEY = 'livecode-game-total-score'

/**
 * Reads the saved total score, or null when it is not set: missing, empty,
 * not a number, negative, or storage blocked. Unlike the best scores, a saved
 * 0 is a real value here, so a player with no points yet is not seeded again.
 */
export function getTotalScore(): number | null {
  try {
    const raw = localStorage.getItem(TOTAL_SCORE_KEY)
    if (raw === null || raw.trim() === '') return null
    const stored = Number(raw)
    return Number.isFinite(stored) && stored >= 0 ? Math.floor(stored) : null
  } catch {
    return null
  }
}

/** Saves the total score. A failed save is ignored. */
export function setTotalScore(total: number): void {
  try {
    localStorage.setItem(TOTAL_SCORE_KEY, String(total))
  } catch {
    // Storage is full or blocked. The total stays in memory for this visit.
  }
}

/**
 * The total to start a visit with (spec 0004, AC-19). When a total is saved,
 * it is returned as is and `seed` is ignored. When none is saved (the first
 * visit after this feature shipped), `seed` is saved once and returned, so
 * every later visit reads the saved value and never adds the seed again.
 */
export function loadTotalScore(seed: number): number {
  const saved = getTotalScore()
  if (saved !== null) return saved
  setTotalScore(seed)
  return seed
}

// --- Word Rush best WPM (spec 0005, AC-21) ---
// Passages differ in length, so Word Rush keeps its best WPM, not a best score.

const WORD_BEST_WPM_KEY = 'livecode-game-best-wpm-word'

/** Reads the saved Word Rush best WPM. Same rules as getBestScore: never throws, bad values read as 0. */
export function getWordBestWpm(): number {
  try {
    const stored = Number(localStorage.getItem(WORD_BEST_WPM_KEY))
    return Number.isFinite(stored) && stored > 0 ? Math.floor(stored) : 0
  } catch {
    return 0
  }
}

/** Saves the Word Rush best WPM. A failed save is ignored. */
export function setWordBestWpm(wpm: number): void {
  try {
    localStorage.setItem(WORD_BEST_WPM_KEY, String(wpm))
  } catch {
    // Storage is full or blocked. The best stays in memory for this visit.
  }
}

// --- Typing totals (spec 0005, AC-22) ---
// Running sums behind Avg WPM and Avg Accuracy, Syntax Rush and Word Rush
// together. One key, four numbers, so it never grows. Never seeded: no past
// typing stats were ever saved.

const TYPING_TOTALS_KEY = 'livecode-game-typing-totals'

const ZERO_TOTALS: TypingTotals = { wpmChars: 0, seconds: 0, correctKeys: 0, totalKeys: 0 }

const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0

/**
 * Reads the saved typing totals. Valid only when it is a JSON object whose
 * four fields are all finite numbers of 0 or more; anything else (missing,
 * not JSON, a missing or bad field, blocked storage) reads as all zeros.
 * Extra fields are ignored. `seconds` may be a decimal.
 */
export function getTypingTotals(): TypingTotals {
  try {
    const raw = localStorage.getItem(TYPING_TOTALS_KEY)
    if (raw === null) return ZERO_TOTALS
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return ZERO_TOTALS
    const { wpmChars, seconds, correctKeys, totalKeys } = parsed as Record<string, unknown>
    if (!isCount(wpmChars) || !isCount(seconds) || !isCount(correctKeys) || !isCount(totalKeys)) return ZERO_TOTALS
    return { wpmChars, seconds, correctKeys, totalKeys }
  } catch {
    return ZERO_TOTALS
  }
}

/** Saves the typing totals. A failed save is ignored. */
export function setTypingTotals(totals: TypingTotals): void {
  try {
    const { wpmChars, seconds, correctKeys, totalKeys } = totals
    localStorage.setItem(TYPING_TOTALS_KEY, JSON.stringify({ wpmChars, seconds, correctKeys, totalKeys }))
  } catch {
    // Storage is full or blocked. The totals stay in memory for this visit.
  }
}

// --- Library (spec 0006, AC-23) ---
// Two JSON keys: books in progress (exact place, typed text, counters) and
// badges. Each entry is checked on its own; a bad one is dropped, the rest kept.

const LIBRARY_KEY = 'livecode-game-library'
const LIBRARY_BADGES_KEY = 'livecode-game-library-badges'

const isWhole = (value: unknown): value is number => isCount(value) && Number.isInteger(value)

const asTotals = (value: unknown): TypingTotals | null => {
  if (typeof value !== 'object' || value === null) return null
  const { wpmChars, seconds, correctKeys, totalKeys } = value as Record<string, unknown>
  if (!isCount(wpmChars) || !isCount(seconds) || !isCount(correctKeys) || !isCount(totalKeys)) return null
  return { wpmChars, seconds, correctKeys, totalKeys }
}

const asBookProgress = (value: unknown): BookProgress | null => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null
  const v = value as Record<string, unknown>
  const totals = asTotals(v.totals)
  if (typeof v.chapterId !== 'string' || v.chapterId === '' || typeof v.typed !== 'string') return null
  if (!isWhole(v.length) || !isWhole(v.correctKeys) || !isWhole(v.totalKeys) || !isWhole(v.bestCorrect)) return null
  if (!isCount(v.seconds) || v.correctKeys > v.totalKeys || !totals) return null
  return {
    chapterId: v.chapterId,
    length: v.length,
    typed: v.typed,
    correctKeys: v.correctKeys,
    totalKeys: v.totalKeys,
    seconds: v.seconds,
    bestCorrect: v.bestCorrect,
    totals,
  }
}

const asBadge = (value: unknown): LibraryBadge | null => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null
  const { earnedAt, wpm, accuracy } = value as Record<string, unknown>
  if (typeof earnedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(earnedAt)) return null
  if (!isCount(wpm) || !isCount(accuracy)) return null
  return { earnedAt, wpm, accuracy }
}

/** Reads a JSON object of entries, keeping only the ones `check` accepts. Anything unusable reads as {}. */
function readRecord<T>(key: string, check: (value: unknown) => T | null): Record<string, T> {
  try {
    const raw = localStorage.getItem(key)
    if (raw === null) return {}
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {}
    const result: Record<string, T> = {}
    for (const [id, value] of Object.entries(parsed)) {
      if (id === '__proto__') continue
      const entry = check(value)
      if (entry) result[id] = entry
    }
    return result
  } catch {
    return {}
  }
}

function writeRecord(key: string, value: object): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage is full or blocked. The store keeps the values in memory for this visit.
  }
}

/** Books in progress. Never throws; bad entries are dropped. */
export function getLibraryProgress(): LibraryProgress {
  return readRecord(LIBRARY_KEY, asBookProgress)
}

/** Saves books in progress. A failed write is ignored. */
export function setLibraryProgress(progress: LibraryProgress): void {
  writeRecord(LIBRARY_KEY, progress)
}

/** Library badges. Never throws; bad entries are dropped. */
export function getLibraryBadges(): LibraryBadges {
  return readRecord(LIBRARY_BADGES_KEY, asBadge)
}

/** Saves the badges. A failed write is ignored. */
export function setLibraryBadges(badges: LibraryBadges): void {
  writeRecord(LIBRARY_BADGES_KEY, badges)
}

// --- Settings: sound on/off ---
// A preference, not progress: clearProgress below never touches it.

const SOUND_KEY = 'livecode-game-sound'

/**
 * Reads whether sound is on. Only a saved "off" turns it off; anything else
 * (never set, an unknown value, blocked storage) reads as on, so players who
 * never opened Settings keep hearing the blips they heard before.
 */
export function getSoundOn(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) !== 'off'
  } catch {
    return true
  }
}

/** Saves the sound setting. A failed save is ignored: it still applies for this visit. */
export function setSoundOn(on: boolean): void {
  try {
    localStorage.setItem(SOUND_KEY, on ? 'on' : 'off')
  } catch {
    // Storage is full or blocked.
  }
}

// --- Score queue (spec 0009, AC-11) ---
// Scores that failed to reach the leaderboard, waiting to be sent again.
// Pending account data, not device progress: clearProgress never touches it.

const SCORE_QUEUE_KEY = 'livecode-game-score-queue'
const DB_GAME_MODES: readonly string[] = ['classic', 'syntax-rush', 'word-rush', 'library']

const isSmallOrNull = (value: unknown): value is number | null => value === null || isWhole(value)

const asQueuedScore = (value: unknown): QueuedScore | null => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null
  const v = value as Record<string, unknown>
  if (typeof v.id !== 'string' || v.id === '') return null
  if (v.userId !== null && typeof v.userId !== 'string') return null
  if (typeof v.gameMode !== 'string' || !DB_GAME_MODES.includes(v.gameMode)) return null
  if (!isWhole(v.score) || !isSmallOrNull(v.wpm) || !isSmallOrNull(v.accuracy)) return null
  return {
    id: v.id,
    userId: v.userId,
    gameMode: v.gameMode as QueuedScore['gameMode'],
    score: v.score,
    wpm: v.wpm,
    accuracy: v.accuracy,
  }
}

/** The queued scores. Never throws; bad entries are dropped. */
export function getScoreQueue(): QueuedScore[] {
  try {
    const raw = localStorage.getItem(SCORE_QUEUE_KEY)
    if (raw === null) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.map(asQueuedScore).filter((entry): entry is QueuedScore => entry !== null)
  } catch {
    return []
  }
}

/** Saves the queue (removes the key when empty). A failed write is ignored. */
export function setScoreQueue(queue: readonly QueuedScore[]): void {
  try {
    if (queue.length === 0) localStorage.removeItem(SCORE_QUEUE_KEY)
    else localStorage.setItem(SCORE_QUEUE_KEY, JSON.stringify(queue))
  } catch {
    // Storage is full or blocked. The score is lost for the leaderboard only.
  }
}

/** True when any value is saved under `key`. Used to see a saved Supabase session without loading Supabase. */
export function hasStoredItem(key: string): boolean {
  try {
    return localStorage.getItem(key) !== null
  } catch {
    return false
  }
}

/** Removes one key. Never throws. */
export function removeStoredItem(key: string): void {
  try {
    localStorage.removeItem(key)
  } catch {
    // Blocked storage: nothing to remove.
  }
}

// --- Reset progress (Settings) ---

/** Every progress key: the bests of all three modes, the typing totals and Library. The total is handled apart. */
const PROGRESS_KEYS_TO_REMOVE = [
  BEST_SCORE_KEY,
  SYNTAX_BEST_SCORE_KEY,
  WORD_BEST_WPM_KEY,
  TYPING_TOTALS_KEY,
  LIBRARY_KEY,
  LIBRARY_BADGES_KEY,
]

/**
 * Wipes this device's progress. Only ever called after the player confirms
 * Reset Progress in Settings, never on load. Never throws; each key is tried
 * on its own so one blocked key does not stop the rest.
 *
 * The total is written as "0", not removed: a missing total means "seed me
 * from the best scores" (spec 0004, AC-19), and a saved 0 means "set, and
 * empty". The sound setting is not progress and is left alone.
 */
export function clearProgress(): void {
  for (const key of PROGRESS_KEYS_TO_REMOVE) {
    try {
      localStorage.removeItem(key)
    } catch {
      // Blocked storage. The store's in memory values are reset anyway.
    }
  }
  setTotalScore(0)
}
