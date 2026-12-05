import { useCallback, useEffect, useState } from 'react'
import { BOOKS, type Book } from '../../constants/books'
import { LIBRARY_MAX_IN_PROGRESS } from '../../constants/game'
import { inProgressIds } from '../../engine/library'
import { useGameStore } from '../../store/gameStore'
import { BookCarousel } from './BookCarousel'
import { ChapterList } from './ChapterList'

// The Library view (spec 0006, AC-6; spec 0008, AC-4): either the book
// carousel or one book's chapter list (with the reading slot counter). Which one
// is open is the dashboard's `bookId` (null for the carousel), so coming back
// from a run lands on that book's list. Starting a chapter leaves the
// dashboard for a run; abandoning a book happens on its chapter list.

/** How long "<title> abandoned." stays on screen. */
const STATUS_MS = 4000

export function LibraryView({ bookId, onOpenBook }: { bookId: string | null; onOpenBook: (bookId: string | null) => void }) {
  const library = useGameStore((state) => state.library)
  const reading = inProgressIds(library, BOOKS)
  const [status, setStatus] = useState('')
  // The book whose list was just left, so the carousel comes back focused on it (AC-4).
  const [lastOpened, setLastOpened] = useState<string | null>(bookId)
  const openBook = (id: string) => {
    setLastOpened(id)
    setStatus('')
    onOpenBook(id)
  }
  const backToBooks = useCallback(() => onOpenBook(null), [onOpenBook])

  useEffect(() => {
    if (!status) return
    const timer = window.setTimeout(() => setStatus(''), STATUS_MS)
    return () => window.clearTimeout(timer)
  }, [status])

  return (
    <section aria-labelledby="library-heading" className={`mx-auto flex flex-col gap-4 ${bookId === null ? "max-w-5xl" : "max-w-6xl"}`}>
      {/* One compact row, so the carousel and its buttons fit without scrolling.
          Home is in the nav, so there is no back button here. */}
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        {/* On a chapter list the book title is the page heading, so "Library" steps down to a label. */}
        {bookId === null ? (
          <h2 id="library-heading" className="text-2xl font-extrabold text-ink sm:text-3xl">
            Library
          </h2>
        ) : (
          <p id="library-heading" className="text-lg font-extrabold text-muted">
            Library
          </p>
        )}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <p role="status" className={`text-sm text-accent ${status ? '' : 'sr-only'}`}>
            {status}
          </p>
          {/* The slot counter shows on a chapter list only. On the carousel the slot
              limit shows only as the 3 book note under a dimmed button on the list. */}
          {bookId !== null && (
            <p className="inline-flex rounded-full border border-line bg-surface/80 px-3.5 py-1 text-sm font-semibold text-ink tabular-nums">
              {reading.length} of {LIBRARY_MAX_IN_PROGRESS} reading slots used
            </p>
          )}
        </div>
      </header>

      {bookId === null ? (
        <BookCarousel focusBookId={lastOpened} onOpen={openBook} />
      ) : (
        <ChapterList
          key={bookId}
          bookId={bookId}
          onBack={backToBooks}
          onAbandoned={(book: Book) => setStatus(`${book.title} abandoned.`)}
        />
      )}
    </section>
  )
}
