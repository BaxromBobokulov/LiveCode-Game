import { useState } from 'react'
import { findBook } from '../../constants/books'
import { chapterToOpen } from '../../engine/library'
import { useGameStore } from '../../store/gameStore'

// Opening a Library chapter from a button (spec 0007, AC-8, AC-9): the
// chapter's text loads first, so the button shows "Opening..." meanwhile, and
// a failed load shows a message under it and can be retried. Shared by the
// chapter list (its main button and its rows, spec 0008) and the results
// screen (Next chapter, Continue chapter N).

export const LOAD_FAILED = 'Could not open this chapter. Check your connection and try again.'
export const LOAD_FAILED_AGAIN = `${LOAD_FAILED} If this keeps happening, reload the page.`

export function useOpenChapter() {
  const startLibraryGame = useGameStore((state) => state.startLibraryGame)
  /** The book whose chapter is loading, or null. While set, every open button does nothing. */
  const opening = useGameStore((state) => state.libraryOpening)
  // Failed tries in a row for one chapter, keyed `<bookId>/<chapterId>`.
  const [failures, setFailures] = useState<{ bookId: string; key: string; count: number } | null>(null)

  /** Opens the saved read of the book, or, with `chapterId`, that chapter (a replay when it is done, spec 0008). */
  async function open(bookId: string, chapterId?: string) {
    const book = findBook(bookId)
    if (!book || useGameStore.getState().libraryOpening) return
    const key = `${bookId}/${chapterId ?? chapterToOpen(useGameStore.getState().library, book).id}`
    const count = failures?.key === key ? failures.count : 0
    const result = await startLibraryGame(bookId, { chapterId, attempt: count + 1 })
    if (result === 'failed') setFailures({ bookId, key, count: count + 1 })
    else if (result === 'started') setFailures(null)
  }

  /** The failure message to show under this book's button, or null. */
  function errorFor(bookId: string): string | null {
    if (!failures || failures.bookId !== bookId) return null
    return failures.count >= 2 ? LOAD_FAILED_AGAIN : LOAD_FAILED
  }

  return { open, opening, errorFor }
}
