import { useEffect, useId, useRef, useState, type Ref } from 'react'
import { BookMedallion } from '../../components/BookMedallion'
import { Button } from '../../components/Button'
import { ArrowLeftIcon, BookIcon, CheckCircleIcon, ChevronRightIcon, LockIcon, PlayIcon } from '../../components/icons'
import { BOOKS, findBook, type Book } from '../../constants/books'
import {
  bookProgressChars,
  bookState,
  canStartBook,
  chapterAction,
  chapterPercent,
  chapterStatuses,
  resumeChapter,
  type ChapterStatus,
} from '../../engine/library'
import { useGameStore } from '../../store/gameStore'
import { keyboardGateNote, useCanPlaySyntaxRush } from '../game/useCanPlaySyntaxRush'
import { useOpenChapter } from '../game/useOpenChapter'
import { COVER_TINT } from './BookCarousel'
import { DANGER_PILL, DISABLED, LIMIT_NOTE, NEUTRAL_PILL } from './libraryStyles'

// A book's chapter list (spec 0008). On the left, the book: cover, title,
// progress, the main button (Continue chapter N, Start reading, or Read again
// from the start) and Abandon. On the right, every chapter in one list: done
// chapters open as replays, the current one picks up the saved place, locked
// ones show only their number (no spoilers).
//
// From lg up, both columns are capped at the window height (PANEL_HEIGHT), so
// the page itself does not scroll: the book stays in view and only the chapter
// list scrolls, inside its own box. Below lg the columns stack and everything
// scrolls with the page, since a pinned book would fill a phone screen.

// The window height minus the dashboard scroll area's padding (pt-6, lg:pb-10)
// and the Library header row above the list (about 2rem plus gap-4).
const PANEL_HEIGHT = 'lg:max-h-[calc(100dvh-7.5rem)]'

const LANGUAGE_NAME: Record<Book['language'], string> = { en: 'English', ru: 'Русский', uz: "O'zbek" }

type Props = {
  bookId: string
  /** Back to the carousel. */
  onBack: () => void
  /** Called after the player confirms Abandon. */
  onAbandoned: (book: Book) => void
}

export function ChapterList({ bookId, onBack, onAbandoned }: Props) {
  const book = findBook(bookId)
  // A book that is no longer in the list (a stale return from a run): show the carousel.
  useEffect(() => {
    if (!book) onBack()
  }, [book, onBack])
  if (!book) return null
  return <BookChapters book={book} onBack={onBack} onAbandoned={onAbandoned} />
}

function BookChapters({ book, onBack, onAbandoned }: { book: Book; onBack: () => void; onAbandoned: (book: Book) => void }) {
  const library = useGameStore((state) => state.library)
  const badges = useGameStore((state) => state.libraryBadges)
  const abandonBook = useGameStore((state) => state.abandonBook)
  const { open, opening, errorFor } = useOpenChapter()
  const canPlay = useCanPlaySyntaxRush()

  const entry = library[book.id]
  const { reading, finished } = bookState(book.id, library, badges)
  const statuses = chapterStatuses(library, badges, book)
  const place = entry ? resumeChapter(entry, book) : null
  const doneCount = statuses.filter((status) => status === 'done').length

  // The main button (AC-8): Continue never counts against the slots; Start reading and Read again do.
  const slotFree = canStartBook(library, book.id, BOOKS)
  const primaryAllowed = canPlay && (reading || slotFree)
  const note = !canPlay ? keyboardGateNote('Library') : !reading && !slotFree ? LIMIT_NOTE : ''
  const primaryLabel = place ? `Continue chapter ${place.index + 1}` : finished ? 'Read again from the start' : 'Start reading'

  // Which button started the load in progress: a chapter id, or null for the main button.
  const [pressed, setPressed] = useState<string | null>(null)
  const busy = opening !== null
  const loadError = errorFor(book.id)

  const [confirmOpen, setConfirmOpen] = useState(false)
  const noteId = useId()
  const errorId = useId()
  const confirmId = useId()
  const headingId = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  const primaryButton = useRef<HTMLButtonElement>(null)
  const focusRow = useRef<HTMLLIElement>(null)

  // On open (AC-6, AC-10): focus the heading, never a button, so a key still
  // held from the results screen cannot start a run. Then bring the current
  // chapter (or chapter 1) to the middle, with no animation. The dashboard has
  // already reset its scroll area to the top in a layout effect.
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    focusRow.current?.scrollIntoView({ block: 'center' })
  }, [])

  const focusIndex = Math.max(0, statuses.indexOf('current'))

  const openChapter = (chapterId: string | null) => {
    if (busy) return
    setPressed(chapterId)
    void open(book.id, chapterId ?? undefined)
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[20rem_minmax(0,1fr)] xl:grid-cols-[22rem_minmax(0,1fr)]">
      {/* The book (AC-7, AC-8, AC-12). Pinned from lg up; on a short window it scrolls inside
          itself, so its lower half (Abandon and its confirm) stays reachable. */}
      <section
        aria-labelledby={headingId}
        className={`flex flex-col items-center gap-5 text-center lg:sticky lg:top-0 lg:overflow-y-auto lg:p-1 lg:scrollbar-subtle ${PANEL_HEIGHT}`}
      >
        <button type="button" onClick={onBack} className={`${NEUTRAL_PILL} min-h-10 self-start bg-canvas/70 px-4 backdrop-blur`}>
          <ArrowLeftIcon className="size-4" />
          All books
        </button>

        <Cover book={book} finished={finished} />

        <div className="flex flex-col items-center gap-2">
          <h2
            id={headingId}
            ref={heading}
            tabIndex={-1}
            className="font-serif text-3xl leading-tight font-bold text-ink italic focus:outline-none sm:text-4xl"
          >
            {book.title}
          </h2>
          <p className="flex items-center gap-3 text-sm text-muted">
            <span aria-hidden className="h-px w-6 bg-line" />
            {book.author}
            <span aria-hidden className="h-px w-6 bg-line" />
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <span className="rounded-full border border-line bg-canvas/70 px-3 py-0.5 text-xs font-semibold text-ink">
              {LANGUAGE_NAME[book.language]}
            </span>
            {finished && (
              <span className="inline-flex items-center gap-1 rounded-full border border-success/50 bg-success/10 px-3 py-0.5 text-xs font-semibold text-success">
                <CheckCircleIcon className="size-3.5" />
                Finished
              </span>
            )}
          </div>
        </div>

        <ProgressLine book={book} finished={finished} />

        <div className="flex w-full flex-col gap-3">
          <Button
            ref={primaryButton}
            aria-disabled={!primaryAllowed || busy || undefined}
            aria-busy={(busy && pressed === null) || undefined}
            aria-describedby={[note && noteId, loadError && errorId].filter(Boolean).join(' ') || undefined}
            onClick={() => {
              if (primaryAllowed) openChapter(null)
            }}
            className={`shadow-[0_0_32px_-8px_var(--color-accent)] ${primaryAllowed && !busy ? '' : DISABLED}`}
          >
            <PlayIcon className="size-5" />
            {busy && pressed === null ? 'Opening...' : primaryLabel}
          </Button>
          {reading && (
            <button type="button" onClick={() => setConfirmOpen(true)} className={`${DANGER_PILL} bg-canvas/70`}>
              Abandon
            </button>
          )}
          {note && (
            <p id={noteId} className="text-sm text-muted">
              {note}
            </p>
          )}
          {loadError && (
            <p id={errorId} role="alert" className="text-sm font-medium text-danger">
              {loadError}
            </p>
          )}
          {confirmOpen && reading && (
            <AbandonConfirm
              book={book}
              labelId={confirmId}
              onCancel={() => setConfirmOpen(false)}
              onConfirm={() => {
                abandonBook(book.id)
                setConfirmOpen(false)
                // The main button stays mounted and now reads Start reading or Read again (AC-12).
                primaryButton.current?.focus()
                onAbandoned(book)
              }}
            />
          )}
        </div>
      </section>

      {/* The chapters (AC-9). */}
      <section
        aria-labelledby={`${headingId}-chapters`}
        className={`rounded-3xl border border-line bg-canvas/75 p-3 shadow-[0_0_48px_-24px_var(--color-accent)] backdrop-blur-sm sm:p-5 lg:flex lg:flex-col ${PANEL_HEIGHT}`}
      >
        <div className="flex shrink-0 items-center gap-3 px-2 pb-4">
          <BookIcon className="size-7 text-gold" />
          <h3 id={`${headingId}-chapters`} className="flex-1 font-serif text-2xl font-bold text-ink">
            Chapters
          </h3>
          <p className="text-sm font-medium text-muted tabular-nums">
            {doneCount} of {book.chapters.length} done
          </p>
        </div>

        {/* From lg up only the rows scroll; the padding keeps focus outlines inside the scroll box.
            `relative` keeps the rows' `sr-only` labels inside it too; without it they escape
            to the dashboard scroll area and make the whole page scroll again. */}
        <ol className="relative flex flex-col gap-2.5 lg:-m-1 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain lg:p-1 lg:scrollbar-subtle">
          {book.chapters.map((chapter, i) => {
            const status = statuses[i]
            const action = chapterAction(library, badges, book, chapter.id)
            const allowed = action === 'replay' ? canPlay : primaryAllowed
            const percent = status === 'current' && place ? chapterPercent(place.resume.typed.length, chapter.length) : 0
            return (
              <ChapterRow
                key={chapter.id}
                ref={i === focusIndex ? focusRow : undefined}
                number={i + 1}
                title={chapter.title}
                status={status}
                detail={status === 'current' ? (percent > 0 ? `In progress · ${percent}%` : 'Up next') : 'Read again'}
                allowed={allowed}
                opening={busy && pressed === chapter.id}
                describedBy={[!allowed && note && noteId, loadError && errorId].filter(Boolean).join(' ') || undefined}
                onPress={() => {
                  if (allowed) openChapter(action === 'replay' ? chapter.id : null)
                }}
              />
            )
          })}
        </ol>
      </section>
    </div>
  )
}

/** The cover art, or a tinted tile with the book's medallion when there is none (cover art is out of scope). */
function Cover({ book, finished }: { book: Book; finished: boolean }) {
  return (
    <div className="aspect-2/3 w-36 shrink-0 overflow-hidden rounded-3xl border-2 border-line shadow-[0_0_40px_-12px_var(--color-accent)] sm:w-44">
      {book.coverImage ? (
        <img src={book.coverImage} alt="" className="size-full object-cover" />
      ) : (
        <div className={`grid size-full place-items-center bg-linear-to-b ${COVER_TINT[book.color]} to-surface`}>
          {/* Only a finished book shows its badge; never a lock, since every book is free to open. */}
          {finished ? <BookMedallion color={book.color} earned size="lg" /> : <BookIcon className="size-16 text-ink/60" />}
        </div>
      )}
    </div>
  )
}

/** "Chapter N of M" and the whole book bar, or the finished or new book line (AC-7). */
function ProgressLine({ book, finished }: { book: Book; finished: boolean }) {
  const entry = useGameStore((state) => state.library[book.id])
  const count = book.chapters.length

  if (!entry) {
    return (
      <p className="text-sm font-medium text-muted">{finished ? `Finished · all ${count} chapters open` : `${count} chapters`}</p>
    )
  }

  const { index } = resumeChapter(entry, book)
  const { done, total } = bookProgressChars(entry, book)
  const percent = Math.round((done / total) * 100)
  return (
    <div className="w-full">
      <p className="flex justify-between text-sm font-medium text-ink tabular-nums">
        <span>
          Chapter {index + 1} of {count}
        </span>
        <span className="text-muted">{percent}% of the book</span>
      </p>
      <div
        role="progressbar"
        aria-label={`${book.title} progress`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={`${percent}% read`}
        className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface"
      >
        <div className="h-full rounded-full bg-accent" style={{ width: `${percent}%` }} />
      </div>
    </div>
  )
}

type RowProps = {
  ref?: Ref<HTMLLIElement>
  number: number
  title: string
  status: ChapterStatus
  /** The status text for a done or current row. */
  detail: string
  allowed: boolean
  opening: boolean
  describedBy: string | undefined
  onPress: () => void
}

/** A real chapter's title already starts with "17. " (vite/libraryBooksPlugin.ts); the row shows the number in its own circle. */
function rowTitle(title: string, number: number): string {
  return title.startsWith(`${number}. `) ? title.slice(`${number}. `.length) : title
}

const ROW = 'flex w-full items-center gap-4 rounded-2xl border-2 px-3 py-3 text-left sm:px-4'

/** One chapter (AC-9). Locked rows are plain text, out of the Tab order, with no title. */
function ChapterRow({ ref, number, title, status, detail, allowed, opening, describedBy, onPress }: RowProps) {
  if (status === 'locked') {
    return (
      <li ref={ref} className={`${ROW} border-transparent bg-surface/40 opacity-50`}>
        <NumberBadge number={number} />
        <span className="flex-1 font-serif text-lg text-muted">
          Chapter {number}
          <span className="sr-only">, locked</span>
        </span>
        <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full border border-line text-muted">
          <LockIcon className="size-4" />
        </span>
      </li>
    )
  }

  const current = status === 'current'
  return (
    <li ref={ref}>
      <button
        type="button"
        aria-current={current ? 'step' : undefined}
        aria-disabled={!allowed || undefined}
        aria-busy={opening || undefined}
        aria-describedby={describedBy}
        onClick={onPress}
        className={`${ROW} cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink motion-reduce:transition-none ${
          current
            ? 'border-accent bg-accent/10 shadow-[0_0_32px_-6px_var(--color-accent)]'
            : 'border-transparent bg-surface/60 hover:border-line hover:bg-surface'
        } ${allowed ? '' : DISABLED}`}
      >
        <NumberBadge number={number} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-serif text-lg font-semibold text-ink">
            <span className="sr-only">Chapter {number}: </span>
            {rowTitle(title, number)}
          </span>
          <span className={`flex items-center gap-1.5 text-sm ${current ? 'text-accent' : 'text-muted'}`}>
            {!current && <CheckCircleIcon className="size-4 text-success" />}
            {!current && <span className="sr-only">Done, </span>}
            {opening ? 'Opening...' : detail}
          </span>
        </span>
        <span
          aria-hidden
          className={`grid size-10 shrink-0 place-items-center rounded-full ${
            current ? 'bg-accent-strong text-white' : 'border border-line text-ink'
          }`}
        >
          {current ? <ChevronRightIcon className="size-5" /> : <PlayIcon className="size-4" />}
        </span>
      </button>
    </li>
  )
}

function NumberBadge({ number }: { number: number }) {
  return (
    <span
      aria-hidden
      className="grid size-11 shrink-0 place-items-center rounded-full border border-line bg-canvas/80 font-serif text-lg font-bold text-ink tabular-nums"
    >
      {number}
    </span>
  )
}

/** The inline Abandon confirm (spec 0006, AC-9; moved here by spec 0008, AC-12). Cancel takes focus. */
function AbandonConfirm({
  book,
  labelId,
  onCancel,
  onConfirm,
}: {
  book: Book
  labelId: string
  onCancel: () => void
  onConfirm: () => void
}) {
  const cancelButton = useRef<HTMLButtonElement>(null)
  useEffect(() => cancelButton.current?.focus(), [])

  return (
    <div role="alertdialog" aria-labelledby={labelId} className="w-full rounded-2xl border border-danger/50 bg-canvas/80 p-4 text-left">
      <p id={labelId} className="font-semibold text-ink">
        Abandon {book.title}? Your place goes back to the start of the book. Points, averages and any badge stay.
      </p>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <button type="button" ref={cancelButton} onClick={onCancel} className={`${NEUTRAL_PILL} w-full`}>
          Cancel
        </button>
        <button type="button" onClick={onConfirm} className={`${DANGER_PILL} w-full`}>
          Yes, abandon
        </button>
      </div>
    </div>
  )
}
