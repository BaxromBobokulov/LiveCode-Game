import { useEffect, useId, useRef, useState } from 'react'
import { BookMedallion } from '../../components/BookMedallion'
import { Button } from '../../components/Button'
import { ArrowLeftIcon, CheckCircleIcon, PlayIcon } from '../../components/icons'
import { BOOKS, type Book } from '../../constants/books'
import { LIBRARY_MAX_IN_PROGRESS } from '../../constants/game'
import {
  bookProgressChars,
  bookState,
  canStartBook,
  chapterPercent,
  chapterText,
  inProgressIds,
  resumeChapter,
} from '../../engine/library'
import { useGameStore } from '../../store/gameStore'
import { keyboardGateNote, useCanPlaySyntaxRush } from '../game/useCanPlaySyntaxRush'

// The Library view (spec 0006, AC-6 to AC-9): books in progress, every book,
// and the 3 book limit. Starting a book leaves the dashboard for a run;
// abandoning one happens here, after an inline confirm.

const LANGUAGE_LABEL: Record<Book['language'], string> = { en: 'English', ru: 'Русский', uz: "O'zbek" }

/** How long "<title> abandoned." stays on screen. */
const STATUS_MS = 4000

const LIMIT_NOTE = `${LIBRARY_MAX_IN_PROGRESS} books in progress. Finish or abandon one to start this.`

const PILL =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full border-2 px-5 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink motion-reduce:transition-none'
const PRIMARY_PILL = `${PILL} border-accent-strong bg-accent-strong text-white hover:bg-accent hover:border-accent`
const NEUTRAL_PILL = `${PILL} border-line text-ink hover:border-accent hover:bg-surface`
const DANGER_PILL = `${PILL} border-danger/80 text-danger hover:border-danger hover:bg-danger/10`
const DISABLED = 'cursor-not-allowed opacity-50'

export function LibraryView({ onBack }: { onBack: () => void }) {
  const library = useGameStore((state) => state.library)
  const reading = inProgressIds(library, BOOKS)
  const readingBooks = BOOKS.filter((book) => reading.includes(book.id))

  /** The one open confirm, as `<group>:<bookId>`. Opening another closes the first. */
  const [confirming, setConfirming] = useState<string | null>(null)
  const [status, setStatus] = useState('')
  /**
   * After an abandon, the book whose All books Start or Read again button
   * takes focus. That button only appears in the next commit, so its ref
   * callback does the focusing.
   */
  const focusAfterAbandon = useRef<string | null>(null)

  useEffect(() => {
    if (!status) return
    const timer = window.setTimeout(() => setStatus(''), STATUS_MS)
    return () => window.clearTimeout(timer)
  }, [status])

  const onAbandoned = (book: Book) => {
    setConfirming(null)
    setStatus(`${book.title} abandoned.`)
    focusAfterAbandon.current = book.id
  }

  const rowProps = (group: string, book: Book) => ({
    book,
    confirmOpen: confirming === `${group}:${book.id}`,
    onAskAbandon: () => setConfirming(`${group}:${book.id}`),
    onCancelAbandon: () => setConfirming(null),
    onAbandoned: () => onAbandoned(book),
  })

  return (
    <section aria-labelledby="library-heading" className="mx-auto flex max-w-4xl flex-col gap-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="library-heading" className="text-4xl font-extrabold text-ink sm:text-5xl">
            Library
          </h2>
          <p className="mt-2 text-lg text-muted">
            Type classic books chapter by chapter. Your exact place is saved on this device.
          </p>
          <p className="mt-2 text-sm font-semibold text-ink tabular-nums">
            {reading.length} of {LIBRARY_MAX_IN_PROGRESS} reading slots used
          </p>
          <p role="status" className={`text-sm text-accent ${status ? 'mt-2' : 'sr-only'}`}>
            {status}
          </p>
        </div>
        <div className="w-full sm:w-52">
          <Button variant="secondary" onClick={onBack}>
            <ArrowLeftIcon className="size-4" />
            Back to Home
          </Button>
        </div>
      </div>

      {readingBooks.length > 0 && (
        <section aria-labelledby="library-continue-heading">
          <h3 id="library-continue-heading" className="mb-3 text-lg font-bold tracking-wide text-ink uppercase">
            Continue reading
          </h3>
          <ul className="flex flex-col gap-3">
            {readingBooks.map((book) => (
              <li key={book.id}>
                <BookRow {...rowProps('continue', book)} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="library-all-heading">
        <h3 id="library-all-heading" className="mb-3 text-lg font-bold tracking-wide text-ink uppercase">
          All books
        </h3>
        <ul className="flex flex-col gap-3">
          {BOOKS.map((book) => (
            <li key={book.id}>
              <BookRow
                {...rowProps('all', book)}
                startRef={(element) => {
                  if (element && focusAfterAbandon.current === book.id) {
                    focusAfterAbandon.current = null
                    element.focus()
                  }
                }}
              />
            </li>
          ))}
        </ul>
      </section>
    </section>
  )
}

function BookRow({
  book,
  confirmOpen,
  onAskAbandon,
  onCancelAbandon,
  onAbandoned,
  startRef,
}: {
  book: Book
  confirmOpen: boolean
  onAskAbandon: () => void
  onCancelAbandon: () => void
  onAbandoned: () => void
  startRef?: (element: HTMLButtonElement | null) => void
}) {
  const library = useGameStore((state) => state.library)
  const badges = useGameStore((state) => state.libraryBadges)
  const startLibraryGame = useGameStore((state) => state.startLibraryGame)
  const abandonBook = useGameStore((state) => state.abandonBook)
  const canPlay = useCanPlaySyntaxRush()
  const noteId = useId()
  const confirmId = useId()
  const cancelButton = useRef<HTMLButtonElement>(null)

  const { reading, finished } = bookState(book.id, library, badges)
  const entry = reading ? library[book.id] : undefined

  useEffect(() => {
    if (confirmOpen) cancelButton.current?.focus()
  }, [confirmOpen])

  // Start and Read again are limited by the free slots; Continue never is. All three need a keyboard.
  const slotFree = canStartBook(library, book.id, BOOKS)
  const startAllowed = canPlay && slotFree
  const note = !canPlay ? keyboardGateNote('Library') : !slotFree ? LIMIT_NOTE : ''

  const start = (allowed: boolean) => {
    if (allowed) startLibraryGame(book.id)
  }

  return (
    <div className="rounded-3xl border border-line bg-surface/80 p-4 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <BookMedallion color={book.color} earned={finished} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2">
              <span className="text-lg font-semibold text-ink">{book.title}</span>
              <span className="rounded-full border border-line px-2 py-0.5 text-xs font-semibold text-muted">
                {LANGUAGE_LABEL[book.language]}
              </span>
              {finished && (
                <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 text-xs font-bold text-success">
                  <CheckCircleIcon className="size-3.5" />
                  Finished
                </span>
              )}
            </p>
            <p className="text-sm text-muted">{book.author}</p>
            {entry && <ReadingProgress book={book} />}
          </div>
        </div>

        <div className="flex shrink-0 flex-col gap-1.5 sm:items-end">
          <div className="flex flex-wrap gap-2">
            {reading ? (
              <>
                <button
                  type="button"
                  aria-disabled={!canPlay || undefined}
                  aria-describedby={canPlay ? undefined : noteId}
                  onClick={() => start(canPlay)}
                  className={`${PRIMARY_PILL} ${canPlay ? '' : DISABLED}`}
                >
                  <PlayIcon className="size-4" />
                  Continue
                </button>
                <button type="button" onClick={onAskAbandon} className={DANGER_PILL}>
                  Abandon
                </button>
              </>
            ) : (
              <button
                type="button"
                ref={startRef}
                aria-disabled={!startAllowed || undefined}
                aria-describedby={startAllowed ? undefined : noteId}
                onClick={() => start(startAllowed)}
                className={`${finished ? NEUTRAL_PILL : PRIMARY_PILL} ${startAllowed ? '' : DISABLED}`}
              >
                <PlayIcon className="size-4" />
                {finished ? 'Read again' : 'Start'}
              </button>
            )}
          </div>
          {/* Continue is only ever held back by the keyboard gate, never by the limit. */}
          {(reading ? !canPlay : note) && (
            <p id={noteId} className="text-sm text-muted sm:text-right">
              {reading ? keyboardGateNote('Library') : note}
            </p>
          )}
        </div>
      </div>

      {confirmOpen && entry && (
        <div role="alertdialog" aria-labelledby={confirmId} className="mt-4 rounded-2xl border border-danger/50 bg-canvas/60 p-4">
          <p id={confirmId} className="font-semibold text-ink">
            Abandon {book.title}? Your place goes back to the start of the book. Points, averages and any badge stay.
          </p>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <button type="button" ref={cancelButton} onClick={onCancelAbandon} className={`${NEUTRAL_PILL} w-full`}>
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                abandonBook(book.id)
                onAbandoned()
              }}
              className={`${DANGER_PILL} w-full`}
            >
              Yes, abandon
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

/** The whole book bar and "Chapter N of M · <title> · P%" (AC-6). */
function ReadingProgress({ book }: { book: Book }) {
  const entry = useGameStore((state) => state.library[book.id])
  if (!entry) return null
  const { done, total } = bookProgressChars(entry, book)
  const { chapter, index, resume } = resumeChapter(entry, book)
  const percent = chapterPercent(resume.typed.length, chapterText(chapter).length)

  return (
    <div className="mt-2 flex flex-col gap-1.5">
      <div
        role="progressbar"
        aria-label={`${book.title} progress`}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        className="h-2 w-full overflow-hidden rounded-full bg-canvas"
      >
        <div className="h-full rounded-full bg-accent" style={{ width: `${(done / total) * 100}%` }} />
      </div>
      <p className="text-sm text-muted">
        Chapter {index + 1} of {book.chapters.length} · {chapter.title} · {percent}%
      </p>
    </div>
  )
}
