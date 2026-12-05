// Types for the modules made by vite/libraryBooksPlugin.ts (spec 0007).

declare module 'virtual:library-books' {
  import type { BookContent } from './constants/books'
  /** Every real book in src/content/books/, by book id: chapter metadata plus a loader. */
  export const LIBRARY_BOOKS: Readonly<Record<string, BookContent | undefined>>
}

declare module 'virtual:library-chapter/*' {
  /** One chapter's cleaned paragraphs. Only reached through `loadChapter`. */
  const paragraphs: readonly string[]
  export default paragraphs
}
