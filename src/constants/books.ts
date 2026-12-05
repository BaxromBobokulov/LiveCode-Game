import greatGatsbyCover from '../assets/books/great-gatsby-cover.webp'
import kechaVaKunduzCover from '../assets/books/kecha-va-kunduz-cover.webp'
import otkanKunlarCover from '../assets/books/otkan-kunlar-cover.webp'
import { LIBRARY_BOOKS } from 'virtual:library-books'
import { placeholderChapters } from '../engine/library'

// The Library books (spec 0006, AC-1; split by spec 0007). Each book follows
// its source's own chapters, typed in array order. A chapter's typing text is
// its paragraphs joined by one space (`chapterText` in engine/library.ts).
//
// What loads when (spec 0007): this file holds only each chapter's id, title
// and length, which the shelf and the progress math need. The text itself is
// fetched by `loadChapter` when a chapter is opened. Never import chapter text
// here or anywhere the dashboard imports: `npm run build` fails if a book's
// text lands in the first download (scripts/check-book-bundle.mjs).
//
// Real books: `src/content/books/<book-id>.json`, read by the Vite plugin in
// `vite/libraryBooksPlugin.ts` (chapters with `number: null`, like a foreword,
// are skipped). To give a placeholder book real text, add its JSON file and
// change its line below to `...bookContent('<book-id>')`.
//
// Rules for the text (checked by books.test.ts, AC-2): plain ASCII letters
// for `en` and `uz` (Uzbek writes oʻ, gʻ and the tutuq belgisi with the plain
// apostrophe '), Cyrillic for `ru`. No quote marks, em dashes, `ʻ` or `…`.
//
// Book ids and chapter ids are permanent once shipped: saved progress is
// keyed by them. To add chapters, add entries with new ids; existing ids must
// never change.

export type BadgeColor = 'accent' | 'gold' | 'violet' | 'teal' | 'success'

/** What is always loaded about a chapter (spec 0007). */
export type ChapterMeta = {
  id: string
  /** Display only; not checked against the character set. */
  title: string
  /** `chapterText(paragraphs).length` of the loaded chapter. Saves are checked against it. */
  length: number
}

/** A book's chapters: metadata now, text on demand. */
export type BookContent = {
  chapters: readonly ChapterMeta[]
  /** The chapter's paragraphs. Rejects when the chunk cannot be fetched or the id is unknown. */
  loadChapter: (chapterId: string) => Promise<readonly string[]>
}

export type Book = BookContent & {
  id: string
  title: string
  author: string
  language: 'en' | 'ru' | 'uz'
  color: BadgeColor
  /**
   * Cover art, 2:3 portrait (the carousel card's shape). Books without one
   * show the placeholder cover: the color tint and the title or badge.
   */
  coverImage?: string
}

/** A real book's chapters from `src/content/books/<bookId>.json`. */
function bookContent(bookId: string): BookContent {
  const content = LIBRARY_BOOKS[bookId]
  if (!content) throw new Error(`Missing book text: src/content/books/${bookId}.json`)
  return content
}

export const BOOKS: readonly Book[] = [
  {
    id: 'otkan-kunlar',
    title: "O'tkan kunlar",
    author: 'Abdulla Qodiriy',
    language: 'uz',
    color: 'gold',
    coverImage: otkanKunlarCover,
    // O'tkan kunlar, Abdulla Qodiriy (1926), public domain. Source: the Uzbek
    // Wikisource export (CC BY-SA 3.0 / GNU FDL). 57 chapters, `bob-01` to
    // `bob-57`; the foreword is left out so "Chapter 25 of 57" is chapter 25.
    ...bookContent('otkan-kunlar'),
  },
  {
    id: 'kecha-va-kunduz',
    title: 'Kecha va kunduz',
    author: "Abdulhamid Cho'lpon",
    language: 'uz',
    color: 'teal',
    coverImage: kechaVaKunduzCover,
    // Kecha va kunduz, Abdulhamid Cho'lpon (1936), public domain. Source: the
    // Uzbek Wikisource export (CC BY-SA 3.0 / GNU FDL). 20 chapters, `bob-01`
    // to `bob-20`, titled "1-bob" and so on. Chapters 5, 10 and 12 are over
    // LIBRARY_MAX_CHAPTER_CHARS, so the plugin serves them as parts
    // (`bob-10-1`, "10-bob, 1-qism"): 25 chapters in the list.
    ...bookContent('kecha-va-kunduz'),
  },
  {
    id: 'christmas-carol',
    title: 'A Christmas Carol',
    author: 'Charles Dickens',
    language: 'en',
    color: 'accent',
    ...placeholderChapters('A Christmas Carol', 'en', 3, 4),
  },
  {
    id: 'great-gatsby',
    title: 'The Great Gatsby',
    author: 'F. Scott Fitzgerald',
    language: 'en',
    color: 'violet',
    coverImage: greatGatsbyCover,
    // The Great Gatsby, F. Scott Fitzgerald (1925), public domain in the US.
    // Source: Project Gutenberg eBook #64317. 9 chapters, `chapter-01` to
    // `chapter-09`, titled "Chapter 1" and so on. The French loanwords (cafe,
    // coupe, facade) lose their accents in `sourceParagraphs`. Chapters 1, 3
    // and 7 are over LIBRARY_MAX_CHAPTER_CHARS once cleaned, so the plugin
    // serves them as 2 parts each (`chapter-07-1`, "Chapter 7, part 1"): 12
    // chapters in the list.
    ...bookContent('great-gatsby'),
  },
  {
    id: 'chekhov-stories',
    title: 'Рассказы',
    author: 'Антон Чехов',
    language: 'ru',
    color: 'success',
    ...placeholderChapters('Рассказы', 'ru', 3, 4),
  },
]

/** The book with this id, or undefined when the id is not (or no longer) in the list. */
export function findBook(id: string | null | undefined): Book | undefined {
  return BOOKS.find((book) => book.id === id)
}
