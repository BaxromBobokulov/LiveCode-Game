import { describe, expect, it } from 'vitest'
import { BOOKS, findBook } from './books'
import { LIBRARY_MAX_CHAPTER_CHARS } from './game'
import { applySave, chapterText, libraryTextProblems, resumeChapter, sourceParagraphs } from '../engine/library'
import greatGatsbyRaw from '../content/books/great-gatsby.json?raw'
import kechaVaKunduzRaw from '../content/books/kecha-va-kunduz.json?raw'
import otkanKunlarRaw from '../content/books/otkan-kunlar.json?raw'
import type { BookProgress } from '../engine/types'

// Every Library book, chapter and paragraph (spec 0006, AC-1, AC-2). Real
// text added later is checked by the same rules, so a character a player
// cannot type never ships.

const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/

describe('BOOKS (spec 0006, AC-2)', () => {
  it('has at least 5 books with unique kebab-case ids and unique colors', () => {
    expect(BOOKS.length).toBeGreaterThanOrEqual(5)
    const ids = BOOKS.map((book) => book.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(id).toMatch(KEBAB)
    const colors = BOOKS.map((book) => book.color)
    expect(new Set(colors).size).toBe(colors.length)
  })

  for (const book of BOOKS) {
    describe(`${book.id} (${book.language})`, () => {
      it('has at least 1 chapter, with unique non empty ids', () => {
        expect(book.chapters.length).toBeGreaterThanOrEqual(1)
        const ids = book.chapters.map((chapter) => chapter.id)
        for (const id of ids) expect(id).not.toBe('')
        expect(new Set(ids).size).toBe(ids.length)
      })

      for (const chapter of book.chapters) {
        it(`chapter ${chapter.id}: 100 to ${LIBRARY_MAX_CHAPTER_CHARS} characters, every paragraph typeable, length matches`, async () => {
          // Metadata carries no prose (spec 0007, AC-1); the text comes from the loader.
          expect(Object.keys(chapter).sort()).toEqual(['id', 'length', 'title'])
          const paragraphs = await book.loadChapter(chapter.id)
          expect(paragraphs.length).toBeGreaterThanOrEqual(1)
          const length = chapterText(paragraphs).length
          // Saves are checked against chapter.length, so it must be the loaded text's length (spec 0007, AC-6).
          expect(length).toBe(chapter.length)
          expect(length).toBeGreaterThanOrEqual(100)
          expect(length).toBeLessThanOrEqual(LIBRARY_MAX_CHAPTER_CHARS)
          for (const paragraph of paragraphs) {
            expect(libraryTextProblems(paragraph, book.language)).toEqual([])
          }
        })
      }
    })
  }
})

describe("O'tkan kunlar, the first real book", () => {
  const book = findBook('otkan-kunlar')!

  it('has all 57 numbered chapters, bob-01 to bob-57, in order, without the foreword', () => {
    expect(book.chapters).toHaveLength(57)
    expect(book.chapters.map((chapter) => chapter.id)).toEqual(
      Array.from({ length: 57 }, (_, i) => `bob-${String(i + 1).padStart(2, '0')}`),
    )
    expect(book.chapters[0].title).toBe("1. Otabek Yusufbek Hoji O'g'li")
    expect(book.chapters[24].title).toBe('25. Unutmaysizmi?..')
    expect(book.chapters[56].title).toBe('57. Xotima')
    expect(book.chapters.some((chapter) => chapter.id === 'yozguchidan')).toBe(false)
  })

  // Saves from the old 3 chapter starter set: same ids, short excerpts of
  // 633, 401 and 202 characters. The saved length no longer matches, so the
  // chapter restarts from its first character and the book's totals stay.
  const OLD_EXCERPTS = [
    { chapterId: 'bob-25', index: 24, length: 633 },
    { chapterId: 'bob-32', index: 31, length: 401 },
    { chapterId: 'bob-45', index: 44, length: 202 },
  ]
  for (const old of OLD_EXCERPTS) {
    it(`an old ${old.chapterId} save restarts that chapter from zero and keeps the totals`, async () => {
      const totals = { wpmChars: 300, seconds: 60, correctKeys: 300, totalKeys: 310 }
      const entry: BookProgress = {
        chapterId: old.chapterId,
        length: old.length,
        typed: 'x'.repeat(old.length - 1),
        correctKeys: 150,
        totalKeys: 160,
        seconds: 40,
        bestCorrect: 150,
        totals,
      }
      expect(book.chapters[old.index].length).not.toBe(old.length)
      const { chapter, index, resume } = resumeChapter(entry, book)
      expect(chapter.id).toBe(old.chapterId)
      expect(index).toBe(old.index)
      expect(resume).toEqual({ typed: '', correctKeys: 0, totalKeys: 0, seconds: 0 })

      const text = chapterText(await book.loadChapter(old.chapterId))
      const saved = applySave(entry, book, text, { typed: '', correctKeys: 0, totalKeys: 0, seconds: 0 })
      expect(saved.entry).toMatchObject({ chapterId: old.chapterId, typed: '', bestCorrect: 0, totals })
      expect(saved.entry.length).toBe(book.chapters[old.index].length)
      expect(saved.pointsGained).toBe(0)
    })
  }

  /** The whole book's text, every chapter loaded. */
  const allText = async () => (await Promise.all(book.chapters.map((chapter) => book.loadChapter(chapter.id)))).map(chapterText).join(' ')

  it("writes o', g' and the tutuq belgisi with the plain apostrophe, which the uz check accepts", async () => {
    const all = await allText()
    expect(all).toContain("o'")
    expect(all).toContain("g'")
    expect(all).toContain("ma'no")
    // The modifier letter (U+02BB) and curly apostrophes are not in the text.
    expect(all).not.toMatch(/[ʻʼ‘’]/)
  })

  it('is real text, not the placeholder template', async () => {
    expect(await allText()).not.toContain('vaqtinchalik matn')
  })

  // Saves made before spec 0007 stored lengths computed straight from the
  // source file. The plugin computes them the same way, so those saves resume
  // at the same character (spec 0007, AC-13).
  it('has the same chapter lengths as the source file gives, so earlier saves stay valid', () => {
    const source = JSON.parse(otkanKunlarRaw) as { chapters: { id: string; number: number | null; text: string }[] }
    const expected = source.chapters
      .filter((chapter) => chapter.number !== null)
      .map((chapter) => ({ id: chapter.id, length: chapterText(sourceParagraphs(chapter.text)).length }))
    expect(book.chapters.map(({ id, length }) => ({ id, length }))).toEqual(expected)
  })

  it('a save from before the split resumes at the same character', () => {
    const chapter = book.chapters[24]
    const entry: BookProgress = {
      chapterId: chapter.id,
      length: chapter.length,
      typed: 'x'.repeat(500),
      correctKeys: 480,
      totalKeys: 500,
      seconds: 300,
      bestCorrect: 480,
      totals: { wpmChars: 480, seconds: 300, correctKeys: 480, totalKeys: 500 },
    }
    expect(resumeChapter(entry, book)).toMatchObject({ index: 24, resume: { typed: 'x'.repeat(500), seconds: 300 } })
  })

  it('rejects an unknown chapter id', async () => {
    await expect(book.loadChapter('yozguchidan')).rejects.toThrow()
  })
})

describe("Kecha va kunduz, the second real book", () => {
  const book = findBook('kecha-va-kunduz')!
  const source = JSON.parse(kechaVaKunduzRaw) as { chapters: { id: string; number: number; title: string; text: string }[] }

  it('has its metadata and cover', () => {
    expect(book).toMatchObject({ title: 'Kecha va kunduz', author: "Abdulhamid Cho'lpon", language: 'uz' })
    expect(book.coverImage).toBeTruthy()
  })

  it('has all 20 source chapters, 1-bob to 20-bob', () => {
    expect(source.chapters.map((chapter) => chapter.title)).toEqual(Array.from({ length: 20 }, (_, i) => `${i + 1}-bob`))
  })

  // Chapters 5, 10 and 12 are over LIBRARY_MAX_CHAPTER_CHARS, so they come as parts.
  it('lists 25 chapters in order: the 20 source chapters, the long ones as parts', () => {
    const expected = source.chapters.flatMap((chapter) => {
      const parts = { 'bob-05': 2, 'bob-10': 4, 'bob-12': 2 }[chapter.id]
      if (!parts) return [{ id: chapter.id, title: chapter.title }]
      return Array.from({ length: parts }, (_, p) => ({ id: `${chapter.id}-${p + 1}`, title: `${chapter.title}, ${p + 1}-qism` }))
    })
    expect(book.chapters.map(({ id, title }) => ({ id, title }))).toEqual(expected)
  })

  it('loses no text when chapters are split into parts', async () => {
    for (const chapter of source.chapters) {
      const ids = book.chapters.filter((meta) => meta.id === chapter.id || meta.id.startsWith(`${chapter.id}-`)).map((meta) => meta.id)
      const loaded = (await Promise.all(ids.map((id) => book.loadChapter(id)))).flat()
      expect(loaded).toEqual(sourceParagraphs(chapter.text))
    }
  })
})

describe('The Great Gatsby, the third real book', () => {
  const book = findBook('great-gatsby')!
  const source = JSON.parse(greatGatsbyRaw) as { chapters: { id: string; number: number; title: string; text: string }[] }

  it('replaces the A Study in Scarlet placeholder, with its metadata and cover', () => {
    expect(findBook('study-in-scarlet')).toBeUndefined()
    expect(book).toMatchObject({ title: 'The Great Gatsby', author: 'F. Scott Fitzgerald', language: 'en' })
    expect(book.coverImage).toBeTruthy()
  })

  it('has all 9 source chapters, Chapter 1 to Chapter 9', () => {
    expect(source.chapters.map((chapter) => chapter.title)).toEqual(Array.from({ length: 9 }, (_, i) => `Chapter ${i + 1}`))
  })

  // Chapters 1, 3 and 7 are over LIBRARY_MAX_CHAPTER_CHARS once cleaned (chapter 4 fits).
  it('lists 12 chapters in order: the 9 source chapters, the long ones as parts', () => {
    const expected = source.chapters.flatMap((chapter) => {
      const parts = { 'chapter-01': 2, 'chapter-03': 2, 'chapter-07': 2 }[chapter.id]
      if (!parts) return [{ id: chapter.id, title: chapter.title }]
      return Array.from({ length: parts }, (_, p) => ({ id: `${chapter.id}-${p + 1}`, title: `${chapter.title}, part ${p + 1}` }))
    })
    expect(book.chapters.map(({ id, title }) => ({ id, title }))).toEqual(expected)
  })

  it('loses no text when chapters are split into parts', async () => {
    for (const chapter of source.chapters) {
      const ids = book.chapters.filter((meta) => meta.id === chapter.id || meta.id.startsWith(`${chapter.id}-`)).map((meta) => meta.id)
      const loaded = (await Promise.all(ids.map((id) => book.loadChapter(id)))).flat()
      expect(loaded).toEqual(sourceParagraphs(chapter.text))
    }
  })

  // The Library reads raw keydown events; an English layout cannot type an accented letter.
  it('types the French loanwords without accents', async () => {
    const all = (await Promise.all(book.chapters.map((chapter) => book.loadChapter(chapter.id)))).map(chapterText).join(' ')
    for (const word of ['cafes', 'fiancee', 'debut', 'facade', 'Hotel', 'coupe', 'proteges', 'crepe-de-chine']) expect(all).toContain(word)
  })
})

describe('sourceParagraphs, for The Great Gatsby', () => {
  it('drops accents from Latin letters and leaves Cyrillic alone', () => {
    expect(sourceParagraphs('Café façade, Hôtel, crêpe; ÉCOLE')).toEqual(['Cafe facade, Hotel, crepe; ECOLE'])
    expect(sourceParagraphs('Ёлка и йогурт')).toEqual(['Ёлка и йогурт'])
  })

  it('drops square brackets and the dollar sign, keeping the words', () => {
    expect(sourceParagraphs('Save $5.00 [crossed out] $3.00 per week')).toEqual(['Save 5.00 crossed out 3.00 per week'])
  })
})
