export type GameStatus = 'menu' | 'playing' | 'paused' | 'gameover'

/** Anything positioned in the game world (mascot, obstacles). Plain data, no methods. */
export type Entity = {
  x: number
  /** Top edge, in px. Screen coordinates: y grows downward. */
  y: number
  /** Vertical velocity in px/s (positive = moving down). */
  vy: number
  width: number
  height: number
  /** True while standing on the ground. Set by applyVelocity, read by jump. */
  onGround: boolean
}

/**
 * A raised, flat section of ground the mascot can jump onto and run along.
 * Stored as a height above the base ground line (not an absolute y), so it
 * stays correct when the canvas resizes and the ground line moves.
 */
export type Platform = {
  /** Left edge, in px. */
  x: number
  width: number
  /** How far the platform's top sits above the base ground, in px (positive is up). */
  rise: number
}

/** A ground obstacle the mascot must jump over. A plain axis-aligned box. */
export type Obstacle = {
  /** Left edge, in px. */
  x: number
  /** Top edge, in px. */
  y: number
  width: number
  height: number
}

// --- Syntax Rush (spec 0002) ---

/** Which game mode a run belongs to. `word` is Word Rush (spec 0005), `library` is Library (spec 0006). */
export type GameMode = 'classic' | 'syntax' | 'word' | 'library'

/** A Syntax Rush obstacle: a bug box carrying one character to type. */
export type SymbolObstacle = Obstacle & {
  /** Counter unique within a run, so a resolved key can name which bug to remove. */
  id: number
  /**
   * What is shown above the bug: one character (a lowercase letter or a code
   * symbol), or a whole word of 2 to 8 lowercase letters (spec 0003).
   */
  symbol: string
  /** Letters of a word already typed. Always 0 for a single character and for a word nobody has started. */
  typed: number
}

/** What a typed character did to the obstacles (spec 0003, AC-8). Each obstacle list is a new array. */
export type TypeResult =
  | { kind: 'miss' }
  | { kind: 'progress'; obstacles: SymbolObstacle[] }
  | { kind: 'destroyed'; obstacle: SymbolObstacle; obstacles: SymbolObstacle[] }

/** The typing results shown on the Syntax Rush Game Over screen. */
export type TypingStats = {
  wpm: number
  /** Whole percent, or null when no counted key was pressed. */
  accuracy: number | null
}

/** The KeyboardEvent fields the engine needs, copied out so it needs no DOM type. */
export type KeyInput = {
  key: string
  code: string
  repeat: boolean
  ctrlKey: boolean
  altKey: boolean
  metaKey: boolean
  isComposing: boolean
}

/**
 * What a key press means in Syntax Rush:
 * ignore (left alone), block (prevented but not counted), or typed (a character to match).
 */
export type KeyClass =
  | { kind: 'ignore' }
  | { kind: 'block' }
  | { kind: 'typed'; char: string; nonLatin: boolean }

// --- Word Rush (spec 0005) and typing totals ---

/**
 * One finished typing run's share of the Your Progress averages, and also the
 * shape of the running totals themselves (the sum of every run).
 */
export type TypingRun = {
  /** Characters that count toward WPM (5 characters = 1 word). */
  wpmChars: number
  /** Active typing time in seconds, pauses excluded. May be a decimal. */
  seconds: number
  /** Key presses that matched. */
  correctKeys: number
  /** Every counted key press, right or wrong. */
  totalKeys: number
}

/** The running totals behind Avg WPM and Avg Accuracy. Same fields as one run, summed. */
export type TypingTotals = TypingRun

/** The run state of a Word Rush passage while it is being typed. Never in the store. */
export type WordRunState = {
  /** What the player has typed so far. Never longer than the passage. */
  typed: string
  /** Typed key presses that matched the passage character at their position. */
  correctKeys: number
  /** Every typed key press. Backspace does not lower it. */
  totalKeys: number
}

/**
 * What a key press means in Word Rush (spec 0005, AC-11):
 * typed (a character to place), backspace, deleteWord, block (prevented but
 * not counted), or ignore (left alone).
 */
export type WordKeyClass =
  | { kind: 'ignore' }
  | { kind: 'block' }
  | { kind: 'backspace' }
  | { kind: 'deleteWord' }
  | { kind: 'typed'; char: string; nonAscii: boolean }

/** The KeyboardEvent fields Word Rush needs. Adds Shift to the Syntax Rush fields. */
export type WordKeyInput = KeyInput & { shiftKey: boolean }

/** What the Word Rush screen hands the store when a passage is finished. */
export type WordRunSummary = {
  passageId: string
  /** Positions where the final typed text equals the passage. */
  correctChars: number
  correctKeys: number
  totalKeys: number
  /** Active seconds, pauses after the first key excluded. */
  seconds: number
}

/**
 * How a typing screen treats typed characters (spec 0006, AC-11, AC-12).
 * `normalize` runs on every typed character before it is placed;
 * `mismatch` says the keyboard layout is probably wrong (shows `hint` once).
 */
export type KeyRules = {
  normalize: (char: string) => string
  mismatch: (char: string) => boolean
  hint: string
}

// --- Library (spec 0006) ---

/**
 * Absolute values for the chapter being typed, from the screen to the store.
 * The store compares them with what is saved and banks only the growth.
 */
export type ChapterSnapshot = {
  typed: string
  correctKeys: number
  totalKeys: number
  /** Active seconds over every session of this chapter. */
  seconds: number
}

/** One book in progress (AC-23). An entry exists only while the book is being read. */
export type BookProgress = {
  chapterId: string
  /** The chapter text length when last saved; a different length means the text was edited. */
  length: number
  typed: string
  correctKeys: number
  totalKeys: number
  seconds: number
  /** The most correct characters ever saved for this chapter. Points are banked up to it. */
  bestCorrect: number
  /** Typing totals for the whole book, behind the badge's WPM and accuracy. */
  totals: TypingTotals
}

export type LibraryProgress = Record<string, BookProgress>

export type LibraryBadge = {
  /** Local date, `YYYY-MM-DD`. */
  earnedAt: string
  wpm: number
  accuracy: number
}

export type LibraryBadges = Record<string, LibraryBadge>

/** A finished chapter, for the results screen and analytics. */
export type LibraryResult = {
  bookId: string
  chapterId: string
  chapterIndex: number
  chapterCount: number
  wpm: number
  accuracy: number
  seconds: number
  points: number
  bookFinished: boolean
  badgeIsNew: boolean
  /** A replay of a done chapter (spec 0008, AC-15): never finishes the book or earns a badge. */
  replay: boolean
}

/** A finished Word Rush run, as the results screen and analytics show it. */
export type WordResult = {
  wpm: number
  /** Whole percent. */
  accuracy: number
  seconds: number
  points: number
  /** The best WPM after this run. Equals `wpm` on a new best. */
  bestWpm: number
  isNewBest: boolean
  passageId: string
}
