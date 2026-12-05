import { describe, expect, it } from 'vitest'
import type { Book, ChapterMeta } from '../constants/books'
import { LIBRARY_MAX_CHAPTER_CHARS } from '../constants/game'
import {
  abandonBook,
  applySave,
  BREAK_MISTAKE,
  bookProgressChars,
  bookState,
  booksFinished,
  canStartBook,
  chapterAction,
  chapterPercent,
  chapterStatuses,
  chapterText,
  chapterToOpen,
  classifyBreakKey,
  earnBadge,
  finishChapter,
  inProgressIds,
  layoutRules,
  libraryTextProblems,
  localDateString,
  paragraphBreaks,
  paragraphStarts,
  placeholderChapters,
  resumeChapter,
  sourceParagraphs,
  startBook,
} from './library'
import type { BookProgress, ChapterSnapshot, LibraryProgress, WordKeyInput } from './types'
import { classifyWordKey, WORD_RUSH_KEY_RULES } from './wordRush'

// Library rules (spec 0006, AC-25). Plain data in, plain data out.

const ZERO = { wpmChars: 0, seconds: 0, correctKeys: 0, totalKeys: 0 }

/** A test chapter: its metadata plus its text, which a real book only has after a load. */
type TestChapter = ChapterMeta & { paragraphs: string[] }

/** A chapter of one paragraph, `length` characters of "a". */
const chapterOf = (id: string, length: number): TestChapter => ({ id, title: id, length, paragraphs: ['a'.repeat(length)] })

const makeBook = (id: string, chapters: TestChapter[] = [chapterOf('c1', 100), chapterOf('c2', 100), chapterOf('c3', 100)]): Book => ({
  id,
  title: id,
  author: 'Someone',
  language: 'en',
  color: 'accent',
  chapters: chapters.map(({ id: chapterId, title, length }) => ({ id: chapterId, title, length })),
  loadChapter: (chapterId) => {
    const found = chapters.find((chapter) => chapter.id === chapterId)
    return found ? Promise.resolve(found.paragraphs) : Promise.reject(new Error(chapterId))
  },
})

const BOOK_A = makeBook('a')
const BOOKS4 = [BOOK_A, makeBook('b'), makeBook('c'), makeBook('d')]

const entryAt = (chapter: ChapterMeta, overrides: Partial<BookProgress> = {}): BookProgress => ({
  chapterId: chapter.id,
  length: chapter.length,
  typed: '',
  correctKeys: 0,
  totalKeys: 0,
  seconds: 0,
  bestCorrect: 0,
  totals: ZERO,
  ...overrides,
})

const snap = (typed: string, correctKeys: number, totalKeys: number, seconds: number): ChapterSnapshot => ({
  typed,
  correctKeys,
  totalKeys,
  seconds,
})

describe('libraryTextProblems (AC-2)', () => {
  it('accepts plain text and the apostrophe in uz and en', () => {
    expect(libraryTextProblems("Bu o'zbekcha matn, to'g'ri.", 'uz')).toEqual([])
    expect(libraryTextProblems("It's fine - really; yes!", 'en')).toEqual([])
  })

  it('rejects the apostrophe and Latin letters in ru', () => {
    expect(libraryTextProblems('Это текст.', 'ru')).toEqual([])
    expect(libraryTextProblems("Это' текст.", 'ru')).not.toEqual([])
    expect(libraryTextProblems('Это text.', 'ru')).not.toEqual([])
  })

  it('rejects quotes, guillemets, dashes, the modifier letter apostrophe, ellipsis and line breaks', () => {
    for (const bad of ['"', '«', '»', '“', '—', '–', 'ʻ', 'ʼ', '`', '…']) {
      expect(libraryTextProblems(`Some ${bad} text`, 'uz')).not.toEqual([])
    }
    expect(libraryTextProblems('Two\nlines', 'en')).toContain('line break')
  })

  it("rejects the oʻ form written with U+02BB, so curators rewrite it as o'", () => {
    expect(libraryTextProblems('Oʻtkan kunlar', 'uz')).not.toEqual([])
    expect(libraryTextProblems("O'tkan kunlar", 'uz')).toEqual([])
  })

  it('rejects empty text, edge spaces and double spaces', () => {
    expect(libraryTextProblems('', 'en')).toEqual(['empty'])
    expect(libraryTextProblems(' lead', 'en')).not.toEqual([])
    expect(libraryTextProblems('trail ', 'en')).not.toEqual([])
    expect(libraryTextProblems('two  spaces', 'en')).toContain('two spaces in a row')
  })

  it('a chapter over the limit is caught by length (the books test checks chapterText)', () => {
    const long = chapterOf('long', LIBRARY_MAX_CHAPTER_CHARS + 1)
    expect(chapterText(long.paragraphs).length).toBeGreaterThan(LIBRARY_MAX_CHAPTER_CHARS)
  })
})

describe('chapterText and paragraphStarts (AC-26)', () => {
  const paragraphs = ['Ab cd.', 'Ef.']
  it('joins paragraphs with one space and starts at 0', () => {
    expect(chapterText(paragraphs)).toBe('Ab cd. Ef.')
    expect(paragraphStarts(paragraphs)).toEqual([0, 7])
  })
})

describe('sourceParagraphs (AC-2)', () => {
  it('splits lines, drops empty lines and scene breaks', () => {
    expect(sourceParagraphs('Birinchi.\n\n * * *\nIkkinchi.')).toEqual(['Birinchi.', 'Ikkinchi.'])
  })

  it('removes quote marks, brackets and the dialogue dash; other dashes become a hyphen', () => {
    const raw = '— Salom, — dedi u «Otabek» (kulib) “ha”.'
    expect(sourceParagraphs(raw)).toEqual(['Salom, - dedi u Otabek kulib ha.'])
  })

  it('turns non breaking spaces into spaces and tidies spaces before punctuation', () => {
    expect(sourceParagraphs('bir ikki  uch ( izoh ) .')).toEqual(['bir ikki uch izoh.'])
  })

  it('keeps letters and the plain apostrophe', () => {
    expect(sourceParagraphs("o'g'il ma'no")).toEqual(["o'g'il ma'no"])
  })
})

describe('placeholderChapters (spec 0007, AC-15)', () => {
  it('makes chapter-N ids whose loaded paragraphs pass the language rules and match the length', async () => {
    for (const language of ['en', 'uz', 'ru'] as const) {
      const { chapters, loadChapter } = placeholderChapters(language === 'ru' ? 'Книга' : 'Book', language, 3, 4)
      expect(chapters.map((c) => c.id)).toEqual(['chapter-1', 'chapter-2', 'chapter-3'])
      for (const chapter of chapters) {
        const paragraphs = await loadChapter(chapter.id)
        expect(paragraphs).toHaveLength(4)
        expect(chapterText(paragraphs).length).toBe(chapter.length)
        for (const paragraph of paragraphs) expect(libraryTextProblems(paragraph, language)).toEqual([])
      }
    }
  })

  it('rejects an unknown chapter id', async () => {
    await expect(placeholderChapters('Book', 'en', 1, 1).loadChapter('nope')).rejects.toThrow()
  })
})

describe('chapterToOpen (spec 0007)', () => {
  it('is the first chapter for a book not in progress, and the saved chapter otherwise', () => {
    expect(chapterToOpen({}, BOOK_A).id).toBe('c1')
    expect(chapterToOpen({ a: entryAt(BOOK_A.chapters[1]) }, BOOK_A).id).toBe('c2')
  })
})

describe('layoutRules (AC-12) and WORD_RUSH_KEY_RULES (AC-11)', () => {
  it('uz and en turn apostrophe look alikes into the plain apostrophe', () => {
    for (const char of ['ʻ', 'ʼ', '‘', '’', '`']) {
      expect(layoutRules('uz').normalize(char)).toBe("'")
      expect(layoutRules('en').normalize(char)).toBe("'")
    }
  })

  it('flags the wrong layout per language', () => {
    expect(layoutRules('ru').mismatch('a')).toBe(true)
    expect(layoutRules('ru').mismatch('ж')).toBe(false)
    expect(layoutRules('en').mismatch('ж')).toBe(true)
    expect(layoutRules('uz').mismatch('a')).toBe(false)
    expect(layoutRules('uz').hint).toBe('Switch to an English or Uzbek Latin keyboard layout')
    expect(layoutRules('ru').hint).toBe('Switch to a Russian keyboard layout')
  })

  it('Word Rush changes nothing', () => {
    expect(WORD_RUSH_KEY_RULES.normalize('’')).toBe('’')
    expect(WORD_RUSH_KEY_RULES.mismatch('’')).toBe(true)
    expect(WORD_RUSH_KEY_RULES.hint).toBe('Switch to an English keyboard layout')
  })
})

describe('paragraph breaks take Enter, not Space (AC-26)', () => {
  const key = (k: string, extra: Partial<WordKeyInput> = {}): WordKeyInput => ({
    key: k,
    code: k === ' ' ? 'Space' : k,
    repeat: false,
    ctrlKey: false,
    altKey: false,
    metaKey: false,
    shiftKey: false,
    isComposing: false,
    ...extra,
  })

  it('finds the joining space before every later paragraph', () => {
    const paragraphs = ['One two.', 'Three.', 'Four five.']
    const breaks = paragraphBreaks(paragraphStarts(paragraphs))
    expect([...breaks]).toEqual([8, 15])
    for (const i of breaks) expect(chapterText(paragraphs)[i]).toBe(' ')
    // One paragraph (Word Rush) has none.
    expect(paragraphBreaks([0]).size).toBe(0)
  })

  it('Enter types the joining space, so it matches the text', () => {
    expect(classifyBreakKey(key('Enter'))).toEqual({ kind: 'typed', char: ' ', nonAscii: false })
  })

  it('Space types BREAK_MISTAKE, which never matches the text', () => {
    expect(classifyBreakKey(key(' '))).toEqual({ kind: 'typed', char: BREAK_MISTAKE, nonAscii: false })
    expect(BREAK_MISTAKE).not.toBe(' ')
    expect(libraryTextProblems(`a${BREAK_MISTAKE}b`, 'en')).not.toEqual([])
  })

  it('a held Enter is blocked, and Enter with Ctrl, Alt or Meta or while composing is left alone', () => {
    expect(classifyBreakKey(key('Enter', { repeat: true }))).toEqual({ kind: 'block' })
    expect(classifyBreakKey(key('Enter', { ctrlKey: true })).kind).toBe('ignore')
    expect(classifyBreakKey(key('Enter', { altKey: true })).kind).toBe('ignore')
    expect(classifyBreakKey(key('Enter', { metaKey: true })).kind).toBe('ignore')
    expect(classifyBreakKey(key('Enter', { isComposing: true })).kind).toBe('ignore')
  })

  it('every other key means what it means anywhere else', () => {
    for (const input of [key('a'), key('Backspace'), key('Backspace', { ctrlKey: true }), key('Tab'), key('Escape'), key('a', { repeat: true })]) {
      expect(classifyBreakKey(input)).toEqual(classifyWordKey(input))
    }
  })

  it('outside a break, Enter stays ignored, as in Word Rush', () => {
    expect(classifyWordKey(key('Enter')).kind).toBe('ignore')
  })
})

describe('the 3 book limit (AC-8, AC-16)', () => {
  const three: LibraryProgress = {
    a: entryAt(BOOK_A.chapters[0]),
    b: entryAt(BOOK_A.chapters[0]),
    c: entryAt(BOOK_A.chapters[0]),
  }

  it('refuses a 4th book but lets the 3 continue', () => {
    expect(canStartBook(three, 'd', BOOKS4)).toBe(false)
    expect(canStartBook(three, 'a', BOOKS4)).toBe(true)
  })

  it('does not count a saved id that is not a known book', () => {
    const withGhost = { a: three.a, b: three.b, ghost: three.c }
    expect(inProgressIds(withGhost, BOOKS4)).toEqual(['a', 'b'])
    expect(canStartBook(withGhost, 'd', BOOKS4)).toBe(true)
  })

  it('refuses an unknown book', () => {
    expect(canStartBook({}, 'nope', BOOKS4)).toBe(false)
  })
})

describe('startBook, abandonBook, bookState', () => {
  it('adds the book at its first chapter, empty, once', () => {
    const progress = startBook({}, BOOK_A)
    expect(progress.a).toEqual(entryAt(BOOK_A.chapters[0]))
    expect(startBook(progress, BOOK_A)).toBe(progress)
  })

  it('abandon removes only that entry; a missing one changes nothing', () => {
    const progress = startBook(startBook({}, BOOK_A), BOOKS4[1])
    expect(Object.keys(abandonBook(progress, 'a'))).toEqual(['b'])
    expect(abandonBook(progress, 'zzz')).toBe(progress)
  })

  it('reading and finished can both be true (reading again)', () => {
    const badges = { a: { earnedAt: '2026-12-04', wpm: 40, accuracy: 95 } }
    expect(bookState('a', startBook({}, BOOK_A), badges)).toEqual({ reading: true, finished: true })
    expect(bookState('a', {}, {})).toEqual({ reading: false, finished: false })
  })
})

describe('resumeChapter (AC-16)', () => {
  it('resumes the saved place exactly', () => {
    const entry = entryAt(BOOK_A.chapters[1], { typed: 'aab', correctKeys: 2, totalKeys: 3, seconds: 4.5 })
    const { chapter, index, resume } = resumeChapter(entry, BOOK_A)
    expect(chapter.id).toBe('c2')
    expect(index).toBe(1)
    expect(resume).toEqual({ typed: 'aab', correctKeys: 2, totalKeys: 3, seconds: 4.5 })
  })

  it('an unknown chapter id gives the first chapter, empty', () => {
    const entry = entryAt(BOOK_A.chapters[1], { chapterId: 'gone', typed: 'aaa', totalKeys: 3, correctKeys: 3 })
    const { chapter, resume } = resumeChapter(entry, BOOK_A)
    expect(chapter.id).toBe('c1')
    expect(resume.typed).toBe('')
  })

  it('an edited chapter (length differs, or more typed than the text) restarts empty and zeroed', () => {
    const edited = entryAt(BOOK_A.chapters[1], { length: 90, typed: 'aaa', correctKeys: 3, totalKeys: 3, seconds: 9 })
    expect(resumeChapter(edited, BOOK_A)).toMatchObject({ index: 1, resume: { typed: '', correctKeys: 0, totalKeys: 0, seconds: 0 } })
    const tooLong = entryAt(BOOK_A.chapters[1], { typed: 'a'.repeat(101) })
    expect(resumeChapter(tooLong, BOOK_A).resume.typed).toBe('')
  })

  it('a fallback never marks the book finished', () => {
    const progress = { a: entryAt(BOOK_A.chapters[0], { chapterId: 'gone' }) }
    expect(finishChapter(progress, BOOK_A).finished).toBe(false)
  })
})

describe('applySave (AC-14)', () => {
  const chapter = BOOK_A.chapters[0]
  const TEXT = 'a'.repeat(100)

  it('banks round(50 x 0.4) = 20 for 50 correct characters, and 0 for the same snapshot again', () => {
    const first = applySave(entryAt(chapter), BOOK_A, TEXT, snap('a'.repeat(50), 50, 50, 30))
    expect(first.pointsGained).toBe(20)
    expect(first.run).toEqual({ wpmChars: 50, seconds: 30, correctKeys: 50, totalKeys: 50 })
    expect(first.entry.bestCorrect).toBe(50)
    expect(first.entry.totals).toEqual({ wpmChars: 50, seconds: 30, correctKeys: 50, totalKeys: 50 })

    const again = applySave(first.entry, BOOK_A, TEXT, snap('a'.repeat(50), 50, 50, 30))
    expect(again.pointsGained).toBe(0)
    expect(again.run).toEqual(ZERO)
    expect(again.entry).toEqual(first.entry)
  })

  it('deleting 10 and typing them again earns no points, but the keys still count', () => {
    const first = applySave(entryAt(chapter), BOOK_A, TEXT, snap('a'.repeat(50), 50, 50, 30))
    const retyped = applySave(first.entry, BOOK_A, TEXT, snap('a'.repeat(50), 60, 60, 35))
    expect(retyped.pointsGained).toBe(0)
    expect(retyped.run.wpmChars).toBe(0)
    expect(retyped.run.totalKeys).toBe(10)
    expect(retyped.run.seconds).toBe(5)

    const further = applySave(retyped.entry, BOOK_A, TEXT, snap('a'.repeat(60), 70, 70, 40))
    expect(further.pointsGained).toBe(4)
  })

  it('never gives a negative delta, even for a snapshot smaller than what is saved', () => {
    const saved = entryAt(chapter, { typed: 'a'.repeat(20), correctKeys: 20, totalKeys: 25, seconds: 10, bestCorrect: 20 })
    const smaller = applySave(saved, BOOK_A, TEXT, snap('a'.repeat(5), 5, 5, 2))
    expect(smaller.run).toEqual(ZERO)
    expect(smaller.pointsGained).toBe(0)
    expect(smaller.entry.seconds).toBe(10)
    expect(smaller.entry.totalKeys).toBe(25)
    expect(smaller.entry.typed).toBe('a'.repeat(5))
  })

  it('wrong characters count as keys, not as correct characters', () => {
    const saved = applySave(entryAt(chapter), BOOK_A, TEXT, snap('aab', 2, 3, 1))
    expect(saved.entry.bestCorrect).toBe(2)
    expect(saved.run.totalKeys).toBe(3)
  })

  it('a stale entry counts from zero and keeps the book totals', () => {
    const stale = entryAt(chapter, { length: 1, bestCorrect: 90, seconds: 99, totals: { wpmChars: 7, seconds: 7, correctKeys: 7, totalKeys: 7 } })
    const saved = applySave(stale, BOOK_A, TEXT, snap('aaaa', 4, 4, 2))
    expect(saved.run).toEqual({ wpmChars: 4, seconds: 2, correctKeys: 4, totalKeys: 4 })
    expect(saved.entry.length).toBe(100)
    expect(saved.entry.totals).toEqual({ wpmChars: 11, seconds: 9, correctKeys: 11, totalKeys: 11 })
  })
})

describe('finishChapter and earnBadge (AC-15)', () => {
  it('moves from chapter 2 of 3 to chapter 3, empty, keeping the totals', () => {
    const totals = { wpmChars: 100, seconds: 60, correctKeys: 100, totalKeys: 110 }
    const progress = { a: entryAt(BOOK_A.chapters[1], { typed: 'a'.repeat(100), bestCorrect: 100, totals }) }
    const { progress: next, finished } = finishChapter(progress, BOOK_A)
    expect(finished).toBe(false)
    expect(next.a).toEqual(entryAt(BOOK_A.chapters[2], { totals }))
  })

  it('removes the entry after the last chapter and reports finished', () => {
    const progress = { a: entryAt(BOOK_A.chapters[2]), b: entryAt(BOOK_A.chapters[0]) }
    const { progress: next, finished } = finishChapter(progress, BOOK_A)
    expect(finished).toBe(true)
    expect(Object.keys(next)).toEqual(['b'])
  })

  it('earns a badge from the book totals once, and keeps the first one', () => {
    const totals = { wpmChars: 500, seconds: 60, correctKeys: 95, totalKeys: 100 }
    const first = earnBadge({}, 'a', '2026-12-04', totals)
    expect(first.isNew).toBe(true)
    expect(first.badges.a).toEqual({ earnedAt: '2026-12-04', wpm: 100, accuracy: 95 })

    const second = earnBadge(first.badges, 'a', '2027-01-01', ZERO)
    expect(second.isNew).toBe(false)
    expect(second.badges).toBe(first.badges)
  })

  it('a badge with no typing at all stores 0, not null', () => {
    expect(earnBadge({}, 'a', '2026-12-04', ZERO).badges.a).toEqual({ earnedAt: '2026-12-04', wpm: 0, accuracy: 0 })
  })

  it('localDateString uses the local day, never UTC', () => {
    expect(localDateString(new Date(2026, 11, 4, 23, 30))).toBe('2026-12-04')
    expect(localDateString(new Date(2026, 0, 1, 0, 5))).toBe('2026-01-01')
  })
})

describe('booksFinished, bookProgressChars, chapterPercent (AC-6, AC-22)', () => {
  it('counts badges for known books only', () => {
    const badge = { earnedAt: '2026-12-04', wpm: 1, accuracy: 1 }
    expect(booksFinished({ a: badge, ghost: badge }, BOOKS4)).toBe(1)
  })

  it('counts finished chapters plus what is typed in the current one', () => {
    const entry = entryAt(BOOK_A.chapters[1], { typed: 'a'.repeat(25) })
    expect(bookProgressChars(entry, BOOK_A)).toEqual({ done: 125, total: 300 })
    expect(bookProgressChars(undefined, BOOK_A)).toEqual({ done: 0, total: 300 })
  })

  it('rounds the chapter percent down', () => {
    expect(chapterPercent(1, 3)).toBe(33)
    expect(chapterPercent(0, 0)).toBe(0)
  })
})

describe('chapterStatuses and chapterAction (spec 0008, AC-1, AC-2)', () => {
  const badge = { earnedAt: '2026-12-04', wpm: 40, accuracy: 95 }
  const [c1, c2, c3] = BOOK_A.chapters
  const reading = (chapter: ChapterMeta, typed = ''): LibraryProgress => ({ a: entryAt(chapter, { typed }) })

  it('a new book: chapter 1 is current, the rest are locked', () => {
    expect(chapterStatuses({}, {}, BOOK_A)).toEqual(['current', 'locked', 'locked'])
    expect(chapterAction({}, {}, BOOK_A, c1.id)).toBe('start')
    expect(chapterAction({}, {}, BOOK_A, c2.id)).toBe('locked')
  })

  it('in progress at chapter 1, with or without typed text', () => {
    expect(chapterStatuses(reading(c1), {}, BOOK_A)).toEqual(['current', 'locked', 'locked'])
    expect(chapterAction(reading(c1, 'aaa'), {}, BOOK_A, c1.id)).toBe('resume')
  })

  it('in the middle: done before the saved chapter, locked after it', () => {
    const progress = reading(c2, 'a'.repeat(10))
    expect(chapterStatuses(progress, {}, BOOK_A)).toEqual(['done', 'current', 'locked'])
    expect(chapterAction(progress, {}, BOOK_A, c1.id)).toBe('replay')
    expect(chapterAction(progress, {}, BOOK_A, c2.id)).toBe('resume')
    expect(chapterAction(progress, {}, BOOK_A, c3.id)).toBe('locked')
  })

  it('at the last chapter: everything before it is done', () => {
    expect(chapterStatuses(reading(c3), {}, BOOK_A)).toEqual(['done', 'done', 'current'])
  })

  it('scales to a long book: chapter 20 of 57', () => {
    const long = makeBook('long', Array.from({ length: 57 }, (_, i) => chapterOf(`bob-${i + 1}`, 100)))
    const statuses = chapterStatuses({ long: entryAt(long.chapters[19]) }, {}, long)
    expect(statuses.filter((s) => s === 'done')).toHaveLength(19)
    expect(statuses.indexOf('current')).toBe(19)
    expect(statuses.filter((s) => s === 'locked')).toHaveLength(37)
  })

  it('finished and not reading: every chapter is done and replays', () => {
    expect(chapterStatuses({}, { a: badge }, BOOK_A)).toEqual(['done', 'done', 'done'])
    expect(chapterAction({}, { a: badge }, BOOK_A, c1.id)).toBe('replay')
    expect(chapterAction({}, { a: badge }, BOOK_A, c3.id)).toBe('replay')
  })

  it('finished and reading again: the badge opens the chapters after the saved one', () => {
    const progress = reading(c2)
    expect(chapterStatuses(progress, { a: badge }, BOOK_A)).toEqual(['done', 'current', 'done'])
    expect(chapterAction(progress, { a: badge }, BOOK_A, c2.id)).toBe('resume')
    expect(chapterAction(progress, { a: badge }, BOOK_A, c3.id)).toBe('replay')
  })

  it('a stale saved chapter id counts as chapter 1, like resuming', () => {
    const progress = { a: entryAt({ id: 'gone', title: 'gone', length: 100 }) }
    expect(chapterStatuses(progress, {}, BOOK_A)).toEqual(['current', 'locked', 'locked'])
    expect(chapterAction(progress, {}, BOOK_A, c1.id)).toBe('resume')
  })

  it('another book in progress or finished changes nothing; an unknown chapter is locked', () => {
    expect(chapterStatuses({ b: entryAt(c3) }, { b: badge }, BOOK_A)).toEqual(['current', 'locked', 'locked'])
    expect(chapterAction({}, {}, BOOK_A, 'nope')).toBe('locked')
  })
})
