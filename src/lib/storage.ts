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
