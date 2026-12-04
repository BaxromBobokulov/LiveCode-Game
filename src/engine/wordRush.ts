import { WORD_POINTS_PER_CHAR } from '../constants/game'
import type { Passage } from '../constants/passages'
import type { KeyRules, WordKeyClass, WordKeyInput, WordRunState } from './types'

// Word Rush (spec 0005): a typing test. You type a passage from the first
// character to the last. Mistakes never block you, Backspace works without
// limit, and the run ends the moment every position is filled, right or wrong.
//
// Everything here is plain data in, plain data out: no DOM, no React.
// WordRushScreen.tsx calls these on every key.

// --- Passages (AC-6) ---

/**
 * Picks the passage for a new run, evenly at random, never `previousId` (the
 * run just before), so the same passage never comes twice in a row. With a
 * single passage there is nothing else to pick, so it is returned.
 */
export function pickPassage(
  passages: readonly Passage[],
  previousId: string | null,
  random: () => number = Math.random,
): Passage {
  const others = passages.filter((passage) => passage.id !== previousId)
  const choices = others.length > 0 ? others : passages
  return choices[Math.floor(random() * choices.length)]
}

// --- Keys (AC-11, AC-14) ---

/**
 * What a key press means (AC-11):
 * - typed: one character to place (Space included), counted.
 * - backspace: Backspace alone or with Shift. Held down repeats are allowed.
 * - deleteWord: Backspace with Ctrl or Alt (either or both, any platform), no Meta.
 * - block: prevented but not counted. A held key's repeats, and Tab (so focus
 *   never wanders to the pause button, where Enter would press it).
 * - ignore: left alone. Escape (pause is handled by the screen), Enter,
 *   arrows, modifiers alone, Dead, Process, composing keys, Meta combos, and
 *   Ctrl combos other than Backspace. AltGr reports Ctrl and Alt together and
 *   still types.
 */
export function classifyWordKey(input: WordKeyInput): WordKeyClass {
  const { key, repeat, ctrlKey, altKey, metaKey, isComposing } = input
  if (isComposing) return { kind: 'ignore' }

  if (key === 'Backspace') {
    if (metaKey) return { kind: 'ignore' }
    return ctrlKey || altKey ? { kind: 'deleteWord' } : { kind: 'backspace' }
  }
  // Ctrl+Tab and similar belong to the browser.
  if (key === 'Tab') return ctrlKey || altKey || metaKey ? { kind: 'ignore' } : { kind: 'block' }

  if (key.length !== 1) return { kind: 'ignore' }
  if (metaKey) return { kind: 'ignore' }
  if (ctrlKey && !altKey) return { kind: 'ignore' }
  if (repeat) return { kind: 'block' }
  return { kind: 'typed', char: key, nonAscii: key.charCodeAt(0) > 127 }
}

/**
 * Word Rush's key rules for the shared typing screen (spec 0006, AC-11):
 * nothing is changed, and any character above code 127 means the keyboard
 * layout is probably not English.
 */
export const WORD_RUSH_KEY_RULES: KeyRules = {
  normalize: (char) => char,
  mismatch: (char) => char.charCodeAt(0) > 127,
  hint: 'Switch to an English keyboard layout',
}

// --- Typing (AC-12, AC-13, AC-15) ---

/** A fresh run: nothing typed, no keys counted. */
export const EMPTY_RUN: WordRunState = { typed: '', correctKeys: 0, totalKeys: 0 }

/**
 * Places one typed character at the next position. Counts it, and counts it
 * as correct only when it equals the passage character there exactly (case
 * sensitive). A wrong character moves on just like a right one. Once every
 * position is filled, nothing changes.
 */
export function addChar(state: WordRunState, passage: string, char: string): WordRunState {
  if (state.typed.length >= passage.length) return state
  const isCorrect = passage[state.typed.length] === char
  return {
    typed: state.typed + char,
    correctKeys: state.correctKeys + (isCorrect ? 1 : 0),
    totalKeys: state.totalKeys + 1,
  }
}

/**
 * Removes the last typed character. Any distance back is fine, even into
 * correct earlier words. The counters stay: they count presses, not what is
 * on screen, so a fixed mistake still lowers accuracy.
 */
export function backspace(state: WordRunState): WordRunState {
  if (state.typed.length === 0) return state
  return { ...state, typed: state.typed.slice(0, -1) }
}

/**
 * Ctrl+Backspace (Alt+Backspace on a Mac): first drops any spaces at the end,
 * then everything back to the start of that word. `the cat` becomes `the `,
 * and `the ` becomes the empty string. Counters stay, as with backspace.
 */
export function deleteWord(state: WordRunState): WordRunState {
  if (state.typed.length === 0) return state
  const trimmed = state.typed.replace(/ +$/, '')
  return { ...state, typed: trimmed.slice(0, trimmed.lastIndexOf(' ') + 1) }
}

/** True once every position of the passage is filled, right or wrong. The run ends here. */
export function isFinished(state: WordRunState, passage: string): boolean {
  return state.typed.length >= passage.length
}

// --- What the screen shows (AC-7, AC-8) ---

export type CharState = 'pending' | 'correct' | 'wrong'

/** The state of every passage character: typed right, typed wrong, or not reached yet. */
export function charStates(passage: string, typed: string): CharState[] {
  return Array.from(passage, (char, i) => (i >= typed.length ? 'pending' : typed[i] === char ? 'correct' : 'wrong'))
}

/**
 * The word the caret is in, as `[start, end)` positions, for the subtle word
 * highlight. With the caret on a space it is the next word. At the very end
 * it is empty (`start === end`).
 */
export function currentWordRange(passage: string, caret: number): [number, number] {
  if (caret >= passage.length) return [passage.length, passage.length]
  const start = passage[caret] === ' ' ? caret + 1 : passage.lastIndexOf(' ', caret) + 1
  const space = passage.indexOf(' ', start)
  return [start, space === -1 ? passage.length : space]
}

// --- Results (AC-16, AC-17, AC-18) ---

/** Positions where the typed text equals the passage. Drives WPM and points. */
export function correctChars(passage: string, typed: string): number {
  let count = 0
  for (let i = 0; i < typed.length && i < passage.length; i++) {
    if (typed[i] === passage[i]) count += 1
  }
  return count
}

/**
 * WPM and accuracy for the results screen (AC-17).
 * WPM is net: characters correct at the finish, 5 to a word, over active
 * minutes; 0 when the run took under 1 s. Accuracy counts key presses,
 * fixed mistakes included, rounded down, so 100 means no wrong key at all.
 */
export function wordRushStats(
  correct: number,
  correctKeys: number,
  totalKeys: number,
  seconds: number,
): { wpm: number; accuracy: number } {
  const wpm = seconds < 1 ? 0 : Math.round(correct / 5 / (seconds / 60))
  // A finished passage always has at least one key; the guard keeps this total.
  const accuracy = totalKeys === 0 ? 0 : Math.floor((100 * correctKeys) / totalKeys)
  return { wpm, accuracy }
}

/** Total Score points for a finished passage: correct characters times the rate, rounded to a whole point. */
export function wordRushPoints(correct: number): number {
  return Math.round(correct * WORD_POINTS_PER_CHAR)
}

// --- Active time (AC-16) ---

/**
 * Active typing time, kept as plain timestamps (from performance.now(), in
 * ms). It starts at the first typed key. Pauses only count once it has
 * started, so a pause before the first key subtracts nothing.
 */
export type RunClock = {
  startedAt: number | null
  /** When the current pause began, or null while not paused. */
  pausedAt: number | null
  /** Every finished pause after the start, added up, in ms. */
  pausedTotal: number
}

export const NEW_CLOCK: RunClock = { startedAt: null, pausedAt: null, pausedTotal: 0 }

/** Starts the clock at the first typed key. Later calls change nothing. */
export function startClock(clock: RunClock, now: number): RunClock {
  return clock.startedAt === null ? { ...clock, startedAt: now } : clock
}

/** Marks a pause. Ignored before the first key and while already paused. */
export function pauseClock(clock: RunClock, now: number): RunClock {
  if (clock.startedAt === null || clock.pausedAt !== null) return clock
  return { ...clock, pausedAt: now }
}

/** Ends a pause and adds its length. Ignored when not paused. */
export function resumeClock(clock: RunClock, now: number): RunClock {
  if (clock.pausedAt === null) return clock
  return { ...clock, pausedAt: null, pausedTotal: clock.pausedTotal + (now - clock.pausedAt) }
}

/** Active seconds so far: from the first key to `now`, minus pauses. Never negative. */
export function clockSeconds(clock: RunClock, now: number): number {
  if (clock.startedAt === null) return 0
  const openPause = clock.pausedAt === null ? 0 : now - clock.pausedAt
  return Math.max(0, (now - clock.startedAt - clock.pausedTotal - openPause) / 1000)
}

// --- Passage scrolling (AC-9) ---

/**
 * Where the passage box should scroll so the caret's line is fully in view,
 * or null when it already is. Works in whole lines of `lineHeight` px (the
 * real line box, not one character's height), so a line is never cut in half.
 *
 * `caretTop` and `caretHeight` are the caret character's box inside the
 * passage. An inline character sits a little below its line's top (half of
 * the extra line spacing), so its middle decides which line it is on.
 * When the line is out of view it becomes the second visible line, keeping
 * one full line of context above; on the first line the box goes to the top.
 */
export function passageScrollTarget(
  caretTop: number,
  caretHeight: number,
  lineHeight: number,
  scrollTop: number,
  viewHeight: number,
): number | null {
  if (lineHeight <= 0) return null
  const line = Math.floor((caretTop + caretHeight / 2) / lineHeight)
  const lineTop = line * lineHeight
  // A little slack, so subpixel line heights (24 px x 1.7 = 40.8 px) never count as cut off.
  const inView = lineTop >= scrollTop - 1 && lineTop + lineHeight <= scrollTop + viewHeight + 1
  if (inView) return null
  return Math.max(0, (line - 1) * lineHeight)
}
