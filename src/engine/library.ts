import { LIBRARY_MAX_IN_PROGRESS } from '../constants/game'
import type { Book, BookContent, ChapterMeta } from '../constants/books'
import { joinParagraphs } from './bookText'
export { sourceParagraphs } from './bookText'
import { addTypingRun, averageAccuracy, averageWpm } from './progress'
import type {
  BookProgress,
  ChapterSnapshot,
  KeyRules,
  LibraryBadges,
  LibraryProgress,
  TypingRun,
  TypingTotals,
  WordKeyClass,
  WordKeyInput,
} from './types'
import { classifyWordKey, correctChars, wordRushPoints } from './wordRush'

// Library (spec 0006): type whole books, chapter by chapter, and stop at any
// character. The exact place is saved and resumed later.
//
// Everything here is plain data in, plain data out: no DOM, no React, no
// storage. The store (gameStore.ts) calls these and saves the results.
//
// The key idea for saving: the screen sends absolute snapshots of the chapter
// (what is typed, the key counters, the active seconds). `applySave` compares
// a snapshot with what is saved and banks only the growth, so the same
// snapshot sent twice changes nothing.

type Language = Book['language']

const ZERO_TOTALS: TypingTotals = { wpmChars: 0, seconds: 0, correctKeys: 0, totalKeys: 0 }
const EMPTY_SNAPSHOT: ChapterSnapshot = { typed: '', correctKeys: 0, totalKeys: 0, seconds: 0 }

const has = (record: object, key: string) => Object.prototype.hasOwnProperty.call(record, key)

// --- Text (AC-1, AC-2, AC-26) ---

/** Characters a paragraph may use, per language (AC-2). */
const ALLOWED: Record<Language, RegExp> = {
  en: /^[A-Za-z0-9 .,?!:;'-]$/,
  uz: /^[A-Za-z0-9 .,?!:;'-]$/,
  ru: /^[А-Яа-яЁё0-9 .,?!:;-]$/,
}

/**
 * What is wrong with one paragraph for its language (AC-2). An empty list
 * means it is fine. Checks: not empty, no space at either end, no two spaces
 * in a row, no line break, and only the language's allowed characters.
 */
export function libraryTextProblems(text: string, language: Language): string[] {
  if (text.length === 0) return ['empty']
  const problems: string[] = []
  if (text !== text.trim()) problems.push('space or line break at the start or end')
  if (text.includes('  ')) problems.push('two spaces in a row')
  if (/[\r\n]/.test(text)) problems.push('line break')
  const bad = new Set([...text].filter((char) => char !== '\n' && char !== '\r' && !ALLOWED[language].test(char)))
  for (const char of bad) {
    problems.push(`character not allowed: "${char}" (U+${char.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')})`)
  }
  return problems
}

/** The text typed for a chapter: its paragraphs joined by one space. */
export function chapterText(paragraphs: readonly string[]): string {
  return joinParagraphs(paragraphs)
}

/** Where each paragraph starts in `chapterText(paragraphs)`. Always starts with 0. */
export function paragraphStarts(paragraphs: readonly string[]): number[] {
  const starts: number[] = []
  let at = 0
  for (const paragraph of paragraphs) {
    starts.push(at)
    at += paragraph.length + 1
  }
  return starts
}

/** Original stand in text until a book's real chapters are added (spec 0006, *Placeholder text*). */
const PLACEHOLDER: Record<Language, { chapterTitle: (c: number) => string; paragraph: (title: string, c: number, p: number) => string }> = {
  en: {
    chapterTitle: (c) => `Chapter ${c}`,
    paragraph: (title, c, p) =>
      `Placeholder paragraph ${p} of chapter ${c} for ${title}. The real chapter text will replace this later. Until then, type these words to test saving, resuming and the badge.`,
  },
  uz: {
    chapterTitle: (c) => `${c}-bob`,
    paragraph: (title, c, p) =>
      `Bu ${title} kitobining ${c}-bobidagi ${p}-xatboshi uchun vaqtinchalik matn. Haqiqiy matn keyinroq qo'shiladi. Hozircha shu so'zlarni yozib, saqlash va davom ettirishni sinab ko'ring.`,
  },
  ru: {
    chapterTitle: (c) => `Глава ${c}`,
    paragraph: (title, c, p) =>
      `Это временный абзац ${p} главы ${c} книги ${title}. Настоящий текст появится позже. А пока напечатайте эти слова, чтобы проверить сохранение и продолжение.`,
  },
}

/**
 * `chapters` placeholder chapters of `paragraphs` paragraphs each, ids `chapter-1`
 * and up, in the same shape as a real book (spec 0007, AC-15). The loader
 * resolves at once: placeholder text is tiny and needs no chunk of its own.
 */
export function placeholderChapters(title: string, language: Language, chapters: number, paragraphs: number): BookContent {
  const template = PLACEHOLDER[language]
  const texts = new Map<string, readonly string[]>()
  const metas: ChapterMeta[] = Array.from({ length: chapters }, (_, ci) => {
    const id = `chapter-${ci + 1}`
    const chapterParagraphs = Array.from({ length: paragraphs }, (_, pi) => template.paragraph(title, ci + 1, pi + 1))
    texts.set(id, chapterParagraphs)
    return { id, title: template.chapterTitle(ci + 1), length: chapterText(chapterParagraphs).length }
  })
  const loadChapter = (chapterId: string) => {
    const found = texts.get(chapterId)
    return found ? Promise.resolve(found) : Promise.reject(new Error(`Unknown chapter: ${chapterId}`))
  }
  return { chapters: metas, loadChapter }
}

// --- Keys (AC-12) ---

/** Apostrophe look alikes a phone or a Uzbek layout may type. All become the plain `'`. */
const APOSTROPHES = new Set(['’', '‘', 'ʻ', 'ʼ', '`'])

/** How typed keys are treated for a book's language (AC-12). */
export function layoutRules(language: Language): KeyRules {
  if (language === 'ru') {
    return {
      normalize: (char) => char,
      mismatch: (char) => /^[A-Za-z]$/.test(char),
      hint: 'Switch to a Russian keyboard layout',
    }
  }
  return {
    normalize: (char) => (APOSTROPHES.has(char) ? "'" : char),
    mismatch: (char) => char.charCodeAt(0) > 127,
    hint: language === 'uz' ? 'Switch to an English or Uzbek Latin keyboard layout' : 'Switch to an English keyboard layout',
  }
}

/**
 * Stands in for Space typed at a paragraph break, so it counts as a mistake
 * (AC-26). Book text never holds a line break (AC-2), so it can never match.
 */
export const BREAK_MISTAKE = '\n'

/** Where the joining space of each paragraph break sits in `chapterText`: just before every later paragraph. */
export function paragraphBreaks(starts: readonly number[]): Set<number> {
  return new Set(starts.slice(1).map((start) => start - 1))
}

/**
 * What a key means at a paragraph break, the joining space drawn as `↵`
 * (AC-26). Enter types the joining space, so it counts as correct (a held
 * Enter's repeats are blocked; Enter with Ctrl, Alt or Meta is left alone).
 * Space types BREAK_MISTAKE, so it counts as wrong. Every other key means what
 * `classifyWordKey` says. The text and saves keep the joining space, so a
 * break typed before this rule still counts as correct.
 */
export function classifyBreakKey(input: WordKeyInput): WordKeyClass {
  const { key, repeat, ctrlKey, altKey, metaKey, isComposing } = input
  if (key === 'Enter' && !isComposing && !ctrlKey && !altKey && !metaKey) {
    return repeat ? { kind: 'block' } : { kind: 'typed', char: ' ', nonAscii: false }
  }
  const keyClass = classifyWordKey(input)
  return keyClass.kind === 'typed' && keyClass.char === ' ' ? { ...keyClass, char: BREAK_MISTAKE } : keyClass
}

// --- Books in progress and the 3 book limit (AC-8, AC-16) ---

/** Ids of the books in progress, known books only, in `books` order. */
export function inProgressIds(progress: LibraryProgress, books: readonly Book[]): string[] {
  return books.filter((book) => has(progress, book.id)).map((book) => book.id)
}

/** True when this book may be started or continued: it is already in progress, or a slot is free. */
export function canStartBook(progress: LibraryProgress, bookId: string, books: readonly Book[]): boolean {
  if (!books.some((book) => book.id === bookId)) return false
  if (has(progress, bookId)) return true
  return inProgressIds(progress, books).length < LIBRARY_MAX_IN_PROGRESS
}

/** Whether a book is being read, finished (has a badge), or both (reading it again). */
export function bookState(
  bookId: string,
  progress: LibraryProgress,
  badges: LibraryBadges,
): { reading: boolean; finished: boolean } {
  return { reading: has(progress, bookId), finished: has(badges, bookId) }
}

/** A fresh entry at the start of `chapter`, keeping the book's totals. */
function freshEntry(chapter: ChapterMeta, totals: TypingTotals): BookProgress {
  return {
    chapterId: chapter.id,
    length: chapter.length,
    typed: '',
    correctKeys: 0,
    totalKeys: 0,
    seconds: 0,
    bestCorrect: 0,
    totals,
  }
}

/** Adds the book at its first chapter, nothing typed, zero totals. No change if it is already in progress. */
export function startBook(progress: LibraryProgress, book: Book): LibraryProgress {
  if (has(progress, book.id)) return progress
  return { ...progress, [book.id]: freshEntry(book.chapters[0], ZERO_TOTALS) }
}

/** Removes the book's progress. No change when it is not in progress. */
export function abandonBook(progress: LibraryProgress, bookId: string): LibraryProgress {
  if (!has(progress, bookId)) return progress
  const next = { ...progress }
  delete next[bookId]
  return next
}

// --- Resuming (AC-16) ---

/**
 * The entry's chapter values, trusted only when they still match the content.
 * Unknown chapter: the first chapter, from zero. Edited chapter (the saved
 * length differs, or more is typed than the text holds): that chapter, from zero.
 */
function chapterBaseline(entry: BookProgress, book: Book): { chapter: ChapterMeta; index: number; valid: boolean } {
  const found = book.chapters.findIndex((chapter) => chapter.id === entry.chapterId)
  if (found === -1) return { chapter: book.chapters[0], index: 0, valid: false }
  const chapter = book.chapters[found]
  const valid = entry.length === chapter.length && entry.typed.length <= chapter.length
  return { chapter, index: found, valid }
}

/** Where to continue the book: the chapter, its index, and the saved state to start from. */
export function resumeChapter(
  entry: BookProgress,
  book: Book,
): { chapter: ChapterMeta; index: number; resume: ChapterSnapshot } {
  const { chapter, index, valid } = chapterBaseline(entry, book)
  const resume = valid
    ? { typed: entry.typed, correctKeys: entry.correctKeys, totalKeys: entry.totalKeys, seconds: entry.seconds }
    : EMPTY_SNAPSHOT
  return { chapter, index, resume }
}

/**
 * The chapter that Start, Continue, Read again or Next chapter opens for this
 * book (spec 0007): the saved place, or the first chapter when the book is not
 * in progress. Metadata only, so it can run before any text is loaded.
 */
export function chapterToOpen(progress: LibraryProgress, book: Book): ChapterMeta {
  return resumeChapter(startBook(progress, book)[book.id], book).chapter
}

// --- Chapter list (spec 0008) ---

/** A chapter on the book's chapter list (spec 0008, AC-1). */
export type ChapterStatus = 'done' | 'current' | 'locked'

/** What pressing a chapter on the list does (spec 0008, AC-2). */
export type ChapterAction = 'resume' | 'start' | 'replay' | 'locked'

/**
 * One status per chapter, in order (spec 0008, AC-1). Nothing about this is
 * stored: a player only ever moves forward, so the saved chapter is the
 * farthest one reached. Chapters before it are done, it is current, and
 * chapters after it are locked, unless the book has its badge, which opens
 * every chapter. A stale saved chapter counts as chapter 1, like resuming does.
 */
export function chapterStatuses(progress: LibraryProgress, badges: LibraryBadges, book: Book): ChapterStatus[] {
  const finished = has(badges, book.id)
  const current = has(progress, book.id) ? resumeChapter(progress[book.id], book).index : finished ? -1 : 0
  return book.chapters.map((_, i) => (i < current ? 'done' : i === current ? 'current' : finished ? 'done' : 'locked'))
}

/** What pressing this chapter does (spec 0008, AC-2). An unknown chapter is `'locked'`. */
export function chapterAction(progress: LibraryProgress, badges: LibraryBadges, book: Book, chapterId: string): ChapterAction {
  const index = book.chapters.findIndex((chapter) => chapter.id === chapterId)
  if (index === -1) return 'locked'
  const status = chapterStatuses(progress, badges, book)[index]
  if (status === 'done') return 'replay'
  if (status === 'locked') return 'locked'
  return has(progress, book.id) ? 'resume' : 'start'
}

// --- Saving (AC-14) ---

/**
 * Applies one snapshot of `chapter` to the book's entry, and works out what it
 * adds. Points are banked up to the most correct characters ever saved for
 * this chapter, so deleting and typing again earns nothing twice. Every delta
 * is 0 or more, and the same snapshot twice gives 0 the second time.
 *
 * `text` is the loaded text of the chapter `resumeChapter(entry, book)` points
 * to (spec 0007): the caller loads it, this function never does.
 */
export function applySave(
  entry: BookProgress,
  book: Book,
  text: string,
  snapshot: ChapterSnapshot,
): { entry: BookProgress; pointsGained: number; run: TypingRun } {
  const { chapter, valid } = chapterBaseline(entry, book)
  // A stale entry (unknown or edited chapter) counts from zero, keeping the book's totals.
  const base = valid ? entry : freshEntry(chapter, entry.totals)
  const typed = snapshot.typed.slice(0, text.length)

  const newBest = Math.max(base.bestCorrect, correctChars(text, typed))
  const correctKeys = Math.max(base.correctKeys, snapshot.correctKeys)
  const totalKeys = Math.max(base.totalKeys, snapshot.totalKeys, correctKeys)
  const seconds = Math.max(base.seconds, snapshot.seconds)

  const run: TypingRun = {
    wpmChars: newBest - base.bestCorrect,
    seconds: seconds - base.seconds,
    correctKeys: correctKeys - base.correctKeys,
    totalKeys: totalKeys - base.totalKeys,
  }
  const pointsGained = wordRushPoints(newBest) - wordRushPoints(base.bestCorrect)

  return {
    entry: {
      chapterId: chapter.id,
      length: chapter.length,
      typed,
      correctKeys,
      totalKeys,
      seconds,
      bestCorrect: newBest,
      totals: addTypingRun(base.totals, run),
    },
    pointsGained,
    run,
  }
}

// --- Finishing (AC-15) ---

/**
 * Moves the book past its current chapter: to the next chapter with nothing
 * typed, or, after the last one, removes the entry (the book is finished).
 */
export function finishChapter(progress: LibraryProgress, book: Book): { progress: LibraryProgress; finished: boolean } {
  if (!has(progress, book.id)) return { progress, finished: false }
  const entry = progress[book.id]
  const { index } = chapterBaseline(entry, book)
  const next = book.chapters[index + 1]
  if (!next) return { progress: abandonBook(progress, book.id), finished: true }
  return { progress: { ...progress, [book.id]: freshEntry(next, entry.totals) }, finished: false }
}

/** Adds the book's badge, unless it already has one (the first badge is kept). */
export function earnBadge(
  badges: LibraryBadges,
  bookId: string,
  date: string,
  totals: TypingTotals,
): { badges: LibraryBadges; isNew: boolean } {
  if (has(badges, bookId)) return { badges, isNew: false }
  const badge = { earnedAt: date, wpm: averageWpm(totals) ?? 0, accuracy: averageAccuracy(totals) ?? 0 }
  return { badges: { ...badges, [bookId]: badge }, isNew: true }
}

/** Badges held for books in the list. */
export function booksFinished(badges: LibraryBadges, books: readonly Book[]): number {
  return books.filter((book) => has(badges, book.id)).length
}

/** Characters done across the whole book (finished chapters plus the typed part), and the book's total. */
export function bookProgressChars(entry: BookProgress | undefined, book: Book): { done: number; total: number } {
  const lengths = book.chapters.map((chapter) => chapter.length)
  const total = lengths.reduce((sum, length) => sum + length, 0)
  if (!entry) return { done: 0, total }
  const { index, resume } = resumeChapter(entry, book)
  const before = lengths.slice(0, index).reduce((sum, length) => sum + length, 0)
  return { done: before + resume.typed.length, total }
}

/** The chapter percent shown on a book row: whole percent typed, rounded down. */
export function chapterPercent(typedLength: number, chapterLength: number): number {
  return chapterLength === 0 ? 0 : Math.floor((100 * typedLength) / chapterLength)
}

/** The local date as `YYYY-MM-DD`, never UTC. */
export function localDateString(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}
