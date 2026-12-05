import { describe, expect, it } from 'vitest'
import { joinParagraphs, sourceParagraphs, splitParagraphs } from './bookText'

// Long source chapters become parts (spec 0006: a chapter over
// LIBRARY_MAX_CHAPTER_CHARS is split into parts).

const para = (n: number, letter = 'a') => letter.repeat(n)

describe('splitParagraphs', () => {
  it('keeps a chapter that fits as one part', () => {
    const paragraphs = [para(40), para(40)]
    expect(splitParagraphs(paragraphs, 100)).toEqual([paragraphs])
  })

  it('cuts between paragraphs into parts of about equal length, each within the limit', () => {
    const paragraphs = Array.from({ length: 10 }, (_, i) => para(30, String.fromCharCode(97 + i)))
    const parts = splitParagraphs(paragraphs, 100)
    // 10 * 30 + 9 spaces = 309 characters: at least 4 parts of up to 100.
    expect(parts.length).toBe(4)
    for (const part of parts) expect(joinParagraphs(part).length).toBeLessThanOrEqual(100)
    expect(parts.flat()).toEqual(paragraphs)
    const lengths = parts.map((part) => part.length)
    expect(Math.max(...lengths) - Math.min(...lengths)).toBeLessThanOrEqual(1)
  })

  it('adds a part when uneven paragraphs do not fit the minimum count', () => {
    const paragraphs = [para(60), para(60), para(60)]
    // 182 characters need 2 parts of 110, but 60 + 1 + 60 does not fit one.
    const parts = splitParagraphs(paragraphs, 110)
    expect(parts).toEqual([[para(60)], [para(60)], [para(60)]])
  })

  it('throws when one paragraph alone is over the limit', () => {
    expect(() => splitParagraphs([para(10), para(101)], 100)).toThrow(/101 characters/)
  })
})

describe('sourceParagraphs, Wikisource leftovers', () => {
  it('drops footnotes and writes the ellipsis as three dots', () => {
    expect(sourceParagraphs("Suhbatlar[efn_notes]Muallif izohi.[/efn_notes] bo'ldi… Keyin")).toEqual(["Suhbatlar bo'ldi... Keyin"])
  })
})
