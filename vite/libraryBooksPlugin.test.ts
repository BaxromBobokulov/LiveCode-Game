import { describe, expect, it } from 'vitest'
import { readBookSource } from './libraryBooksPlugin.ts'

// How a source book file becomes Library chapters (spec 0007), including
// long chapters served as parts (spec 0006).

describe('readBookSource', () => {
  const source = (chapters: object[], language = 'uz') => JSON.stringify({ language, chapters })

  it('does not repeat a number the title already starts with', () => {
    const chapters = readBookSource(
      source([
        { id: 'bob-01', number: 1, title: '1-bob', text: 'Bir.' },
        { id: 'bob-02', number: 2, title: 'Kirish', text: 'Ikki.' },
        { id: 'bob-03', number: 3, title: '30 kun', text: 'Uch.' },
      ]),
      'test.json',
    )
    expect(chapters.map((chapter) => chapter.title)).toEqual(['1-bob', '2. Kirish', '3. 30 kun'])
  })

  it('does not repeat a number the title already ends with', () => {
    const chapters = readBookSource(
      source(
        [
          { id: 'chapter-01', number: 1, title: 'Chapter 1', text: 'One.' },
          { id: 'chapter-02', number: 2, title: 'Chapter 12', text: 'Two.' },
        ],
        'en',
      ),
      'test.json',
    )
    expect(chapters.map((chapter) => chapter.title)).toEqual(['Chapter 1', '2. Chapter 12'])
  })

  it('serves a chapter over the limit as numbered parts, labeled in the book language', () => {
    const paragraph = `${'Soz '.repeat(2999)}tugadi.`
    const text = [paragraph, paragraph, paragraph, paragraph].join('\n')
    const chapters = readBookSource(source([{ id: 'bob-10', number: 10, title: '10-bob', text }]), 'test.json')
    expect(chapters.map((chapter) => chapter.id)).toEqual(['bob-10-1', 'bob-10-2'])
    expect(chapters.map((chapter) => chapter.title)).toEqual(['10-bob, 1-qism', '10-bob, 2-qism'])
    expect(chapters.flatMap((chapter) => chapter.paragraphs)).toHaveLength(4)
  })

  it('fails when a part id clashes with a source chapter id', () => {
    const long = Array.from({ length: 4 }, () => `${'word '.repeat(2999)}end.`).join('\n')
    const json = JSON.stringify({
      language: 'en',
      chapters: [
        { id: 'c', number: 1, title: 'One', text: long },
        { id: 'c-1', number: 2, title: 'Two', text: 'Short.' },
      ],
    })
    expect(() => readBookSource(json, 'test.json')).toThrow(/"c-1" appears twice/)
  })
})
