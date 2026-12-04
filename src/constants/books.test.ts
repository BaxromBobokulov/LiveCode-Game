import { describe, expect, it } from 'vitest'
import { BOOKS, findBook } from './books'
import { LIBRARY_MAX_CHAPTER_CHARS } from './game'
import { chapterText, libraryTextProblems } from '../engine/library'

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
        it(`chapter ${chapter.id}: 100 to ${LIBRARY_MAX_CHAPTER_CHARS} characters, every paragraph typeable`, () => {
          expect(chapter.paragraphs.length).toBeGreaterThanOrEqual(1)
          const length = chapterText(chapter).length
          expect(length).toBeGreaterThanOrEqual(100)
          expect(length).toBeLessThanOrEqual(LIBRARY_MAX_CHAPTER_CHARS)
          for (const paragraph of chapter.paragraphs) {
            expect(libraryTextProblems(paragraph, book.language)).toEqual([])
          }
        })
      }
    })
  }
})

describe("O'tkan kunlar, the first real book", () => {
  const book = findBook('otkan-kunlar')!

  it('has the 3 starter chapters from the source, in order', () => {
    expect(book.chapters.map((chapter) => chapter.title)).toEqual([
      '25. Unutmaysizmi?..',
      '32. Unutolmasa nima qilsin',
      '45. Maktub',
    ])
    expect(book.chapters.map((chapter) => chapter.id)).toEqual(['bob-25', 'bob-32', 'bob-45'])
  })

  it("writes o', g' and the tutuq belgisi with the plain apostrophe, which the uz check accepts", () => {
    const all = book.chapters.map(chapterText).join(' ')
    expect(all).toContain("o'")
    expect(all).toContain("g'")
    expect(all).toContain("ma'no")
    // The modifier letter (U+02BB) and curly apostrophes are not in the text.
    expect(all).not.toMatch(/[ʻʼ‘’]/)
  })

  it('is real text, not the placeholder template', () => {
    for (const chapter of book.chapters) {
      expect(chapterText(chapter)).not.toContain('vaqtinchalik matn')
    }
  })
})
