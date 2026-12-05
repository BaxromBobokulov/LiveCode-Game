import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, resolve } from 'node:path'
import type { Plugin } from 'vite'
import { LIBRARY_MAX_CHAPTER_CHARS } from '../src/constants/game.ts'
import { joinParagraphs, sourceParagraphs, splitParagraphs } from '../src/engine/bookText.ts'

// Library book text, split for lazy loading (spec 0007).
//
// Reads every `src/content/books/<book-id>.json` and serves two kinds of
// virtual modules (modules made here, with no file on disk):
//
// - `virtual:library-books`: every book's chapter ids, titles and lengths,
//   plus a `loadChapter(id)` per book. Small; the dashboard imports it.
// - `virtual:library-chapter/<book-id>/<chapter-id>`: one chapter's cleaned
//   paragraphs. Only reached through `loadChapter`'s dynamic `import()`, so
//   Vite emits one small chunk per chapter, fetched when that chapter opens.
//
// Lengths and text both come from `sourceParagraphs` in this one plugin, so a
// chapter's `length` always equals its loaded text's length. Saved progress
// is checked against that length (spec 0006, AC-16).
//
// A chapter longer than LIBRARY_MAX_CHAPTER_CHARS is served as parts (spec
// 0006), cut between paragraphs: source chapter `bob-10` becomes `bob-10-1`,
// `bob-10-2` and so on, titled "10-bob, 1-qism" in the book's language. The
// source file keeps its real chapters.

const BOOKS_ID = 'virtual:library-books'
const CHAPTER_PREFIX = 'virtual:library-chapter/'
/** Vite's marker for virtual module ids, so no other plugin tries to read them as files. */
const VIRTUAL = '\0'

type CleanChapter = { id: string; title: string; paragraphs: string[] }

/** How a part of a split chapter is named, by the book's `language` (English when missing). */
const PART_LABEL: Record<string, (n: number) => string> = {
  en: (n) => `part ${n}`,
  uz: (n) => `${n}-qism`,
  ru: (n) => `часть ${n}`,
}
type CachedBook = { mtimeMs: number; chapters: CleanChapter[] }

/**
 * Whether `title` begins or ends with `number` as a whole number: "1-bob" and
 * "Chapter 1" for 1, but not "12-bob" or "Chapter 21" for 1.
 */
function hasOwnNumber(title: string, number: number): boolean {
  const digits = String(number)
  const starts = title.startsWith(digits) && !/^\d/.test(title.slice(digits.length))
  const ends = title.endsWith(digits) && !/\d$/.test(title.slice(0, -digits.length))
  return starts || ends
}

/**
 * A source file's chapters, cleaned. Chapters with `number: null` (a foreword)
 * are skipped. Throws a message naming the file and chapter when the shape is wrong.
 */
export function readBookSource(json: string, file: string): CleanChapter[] {
  let data: unknown
  try {
    data = JSON.parse(json)
  } catch (error) {
    throw new Error(`${file}: not valid JSON (${(error as Error).message})`)
  }
  const { chapters, language } = (data ?? {}) as { chapters?: unknown; language?: unknown }
  if (!Array.isArray(chapters)) throw new Error(`${file}: missing a "chapters" array`)
  const partLabel = PART_LABEL[typeof language === 'string' ? language : 'en'] ?? PART_LABEL.en

  const seen = new Set<string>()
  const result: CleanChapter[] = []
  for (const [i, raw] of chapters.entries()) {
    const { id, number, title, text } = (raw ?? {}) as { id?: unknown; number?: unknown; title?: unknown; text?: unknown }
    if (typeof id !== 'string' || id === '') throw new Error(`${file}: chapter ${i} has no "id"`)
    if (seen.has(id)) throw new Error(`${file}: chapter id "${id}" appears twice`)
    seen.add(id)
    if (typeof text !== 'string') throw new Error(`${file}: chapter "${id}" has no "text"`)
    if (number === null) continue
    const paragraphs = sourceParagraphs(text)
    if (paragraphs.length === 0) throw new Error(`${file}: chapter "${id}" has no text left after cleaning`)
    const name = typeof title === 'string' ? title : ''
    // "Otabek..." becomes "1. Otabek...", but a title that already has its number ("1-bob", "Chapter 1") stays.
    const fullTitle = typeof number === 'number' && !hasOwnNumber(name, number) ? `${number}. ${name}` : name

    let parts: string[][]
    try {
      parts = splitParagraphs(paragraphs, LIBRARY_MAX_CHAPTER_CHARS)
    } catch (error) {
      throw new Error(`${file}: chapter "${id}": ${(error as Error).message}`)
    }
    if (parts.length === 1) {
      result.push({ id, title: fullTitle, paragraphs })
      continue
    }
    for (const [p, part] of parts.entries()) {
      result.push({ id: `${id}-${p + 1}`, title: `${fullTitle}, ${partLabel(p + 1)}`, paragraphs: part })
    }
  }
  // Part ids are made here, so check them against the source ids too.
  const ids = result.map((chapter) => chapter.id)
  const twice = ids.find((id, i) => ids.indexOf(id) !== i)
  if (twice !== undefined) throw new Error(`${file}: chapter id "${twice}" appears twice after splitting long chapters`)
  return result
}

export function libraryBooksPlugin(booksDir = 'src/content/books'): Plugin {
  let root = process.cwd()
  const cache = new Map<string, CachedBook>()

  const dir = () => resolve(root, booksDir)
  const fileOf = (bookId: string) => resolve(dir(), `${bookId}.json`)

  /** Book ids in the folder, sorted so the output is stable. */
  function bookIds(): string[] {
    if (!existsSync(dir())) return []
    return readdirSync(dir())
      .filter((name) => name.endsWith('.json'))
      .map((name) => basename(name, '.json'))
      .sort()
  }

  /** A book's cleaned chapters, read again only when the file changed. */
  function chaptersOf(bookId: string): CleanChapter[] {
    const file = fileOf(bookId)
    const { mtimeMs } = statSync(file)
    const cached = cache.get(file)
    if (cached && cached.mtimeMs === mtimeMs) return cached.chapters
    const chapters = readBookSource(readFileSync(file, 'utf8'), `src/content/books/${bookId}.json`)
    cache.set(file, { mtimeMs, chapters })
    return chapters
  }

  function booksModule(): string {
    const entries = bookIds().map((bookId) => {
      const chapters = chaptersOf(bookId)
      const meta = chapters.map(({ id, title, paragraphs }) => ({ id, title, length: joinParagraphs(paragraphs).length }))
      const loaders = chapters
        .map(({ id }) => `    ${JSON.stringify(id)}: () => import(${JSON.stringify(`${CHAPTER_PREFIX}${bookId}/${id}`)}),`)
        .join('\n')
      return `  ${JSON.stringify(bookId)}: {\n    chapters: ${JSON.stringify(meta)},\n    loadChapter: loader({\n${loaders}\n    }),\n  },`
    })
    return [
      'function loader(map) {',
      '  return (id) => {',
      '    const load = Object.prototype.hasOwnProperty.call(map, id) ? map[id] : undefined',
      "    return load ? load().then((m) => m.default) : Promise.reject(new Error('Unknown chapter: ' + id))",
      '  }',
      '}',
      `export const LIBRARY_BOOKS = {\n${entries.join('\n')}\n}`,
    ].join('\n')
  }

  return {
    name: 'library-books',
    configResolved(config) {
      root = config.root
    },
    resolveId(id) {
      if (id === BOOKS_ID || id.startsWith(CHAPTER_PREFIX)) return VIRTUAL + id
    },
    load(id) {
      if (!id.startsWith(VIRTUAL)) return
      const name = id.slice(VIRTUAL.length)
      try {
        if (name === BOOKS_ID) {
          // Edits to a book file rebuild the metadata in dev. A brand new book
          // file needs a dev server restart (Vite cannot watch a folder here).
          for (const bookId of bookIds()) this.addWatchFile(fileOf(bookId))
          return booksModule()
        }
        if (name.startsWith(CHAPTER_PREFIX)) {
          const [bookId, chapterId] = name.slice(CHAPTER_PREFIX.length).split('/')
          this.addWatchFile(fileOf(bookId))
          const chapter = chaptersOf(bookId).find((c) => c.id === chapterId)
          if (!chapter) throw new Error(`no chapter "${chapterId}" in src/content/books/${bookId}.json`)
          return `export default ${JSON.stringify(chapter.paragraphs)}`
        }
      } catch (error) {
        this.error(`library-books: ${(error as Error).message}`)
      }
    },
  }
}
