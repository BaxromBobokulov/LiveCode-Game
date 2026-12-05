import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { BookMedallion } from '../../components/BookMedallion'
import { Button } from '../../components/Button'
import { BookIcon, ChevronLeftIcon, ChevronRightIcon } from '../../components/icons'
import { BOOKS, type BadgeColor, type Book } from '../../constants/books'
import { bookProgressChars, bookState, inProgressIds } from '../../engine/library'
import { useGameStore } from '../../store/gameStore'

// The Library book picker (spec 0006, AC-6 to AC-9), as a carousel: the book in
// focus is big and glowing in the middle, its neighbours sit smaller and dimmer
// on each side. Arrows, dots, a swipe, the arrow keys, or a click on a side book
// change the focus. The one button under the carousel, "Open book", opens the
// chapter list of the book in focus (spec 0008, AC-3). Starting, continuing and
// abandoning all happen on that list.

/** A horizontal touch swipe at least this long, in CSS px, changes the book. */
const SWIPE_MIN_PX = 40

/** Cover tint per book color. Full class names, so Tailwind sees each one. */
export const COVER_TINT: Record<BadgeColor, string> = {
  accent: 'from-accent/45',
  gold: 'from-gold/35',
  violet: 'from-violet/45',
  teal: 'from-teal/40',
  success: 'from-success/35',
}

/**
 * Where book `i` sits around the focused book `index`: 0 is the middle, -1 and
 * 1 its neighbours, and so on. It wraps, so with 5 books there are always two
 * on each side.
 */
export function carouselOffset(i: number, index: number, count: number): number {
  const half = Math.floor(count / 2)
  return ((((i - index + half) % count) + count) % count) - half
}

/** Position, size and fade for each distance from the middle. Steps are in card widths. */
const SLOTS = [
  { shift: 0, scale: 1, opacity: 1 },
  { shift: 95, scale: 0.82, opacity: 0.55 },
  { shift: 175, scale: 0.66, opacity: 0.3 },
]

function slotStyle(offset: number) {
  const slot = SLOTS[Math.abs(offset)]
  if (!slot) return { opacity: 0, zIndex: 0 }
  return {
    transform: `translateX(${Math.sign(offset) * slot.shift}%) scale(${slot.scale})`,
    opacity: slot.opacity,
    zIndex: SLOTS.length - Math.abs(offset),
  }
}

export function BookCarousel({ focusBookId, onOpen }: { focusBookId: string | null; onOpen: (bookId: string) => void }) {
  const library = useGameStore((state) => state.library)
  const reading = inProgressIds(library, BOOKS)

  // Opens on `focusBookId` (the book whose chapter list was just left), else the
  // book last played, else the first book in progress, else the first book.
  // After that, focus only follows the player's browsing.
  const lastBookId = useGameStore((state) => state.libraryBookId)
  const [index, setIndex] = useState(() => {
    const wanted = BOOKS.findIndex((book) => book.id === (focusBookId ?? lastBookId))
    if (wanted >= 0) return wanted
    return Math.max(0, BOOKS.findIndex((book) => reading.includes(book.id)))
  })
  const [browsed, setBrowsed] = useState(false)

  const book = BOOKS[index]

  const show = (next: number) => {
    setBrowsed(true)
    setIndex((next + BOOKS.length) % BOOKS.length)
  }

  // --- Arrow keys and touch swipe ---
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowLeft') show(index - 1)
    else if (event.key === 'ArrowRight') show(index + 1)
    else return
    event.preventDefault()
  }
  const swipeStartX = useRef<number | null>(null)
  const onPointerDown = (event: PointerEvent) => {
    swipeStartX.current = event.pointerType === 'mouse' ? null : event.clientX
  }
  const onPointerUp = (event: PointerEvent) => {
    if (swipeStartX.current === null) return
    const dx = event.clientX - swipeStartX.current
    swipeStartX.current = null
    if (Math.abs(dx) >= SWIPE_MIN_PX) show(dx < 0 ? index + 1 : index - 1)
  }

  return (
    <section aria-roledescription="carousel" aria-label="Books" onKeyDown={onKeyDown} className="flex flex-col items-center gap-6">
      {/* The track. Every card sits in the same grid cell and is moved into
          place with a transform, so the cards share one height. */}
      <div
        className="relative w-full touch-pan-y overflow-hidden py-10"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (swipeStartX.current = null)}
      >
        <div className="grid justify-items-center">
          {BOOKS.map((other, i) => {
            const offset = carouselOffset(i, index, BOOKS.length)
            const focused = offset === 0
            return (
              <div
                key={other.id}
                role="group"
                aria-roledescription="slide"
                aria-label={`${i + 1} of ${BOOKS.length}: ${other.title}`}
                aria-hidden={!focused || undefined}
                onClick={focused ? undefined : () => show(i)}
                style={slotStyle(offset)}
                className={`relative aspect-2/3 w-56 transition-[transform,opacity] duration-500 ease-out [grid-area:1/1] motion-reduce:transition-none sm:w-64 ${
                  focused ? '' : 'cursor-pointer'
                }`}
              >
                <BookCover book={other} focused={focused} />
              </div>
            )
          })}
        </div>

        <RoundButton label="Previous book" onClick={() => show(index - 1)} className="left-1 sm:left-3">
          <ChevronLeftIcon className="size-5" />
        </RoundButton>
        <RoundButton label="Next book" onClick={() => show(index + 1)} className="right-1 sm:right-3">
          <ChevronRightIcon className="size-5" />
        </RoundButton>
      </div>

      {/* Says which book is in focus after the player browses. */}
      <p aria-live="polite" className="sr-only">
        {browsed ? `${book.title} by ${book.author}, book ${index + 1} of ${BOOKS.length}` : ''}
      </p>

      <div className="flex items-center">
        {BOOKS.map((other, i) => (
          <button
            key={other.id}
            type="button"
            aria-label={`Show ${other.title}`}
            aria-current={i === index || undefined}
            onClick={() => show(i)}
            className="cursor-pointer p-1.5 focus-visible:outline-2 focus-visible:outline-ink"
          >
            <span
              className={`block h-2 rounded-full transition-[width,background-color] motion-reduce:transition-none ${
                i === index ? 'w-6 bg-accent' : 'w-2 bg-line'
              }`}
            />
          </button>
        ))}
      </div>

      {/* The one action for the book in focus: open its chapter list (spec 0008, AC-3).
          Opening a list starts nothing, so neither the keyboard gate nor the slot limit applies. */}
      <div className="w-full max-w-md">
        <Button onClick={() => onOpen(book.id)} className="shadow-[0_0_32px_-8px_var(--color-accent)]">
          <BookIcon className="size-5" />
          Open book
        </Button>
      </div>
    </section>
  )
}

/**
 * A book's cover card, 2:3 like the card: the cover on top and a bottom bar
 * with the title and author, nothing else. With `coverImage` the art fills the
 * whole card and the bar sits over it. Without it, a placeholder: the book's
 * color and its title (or, once finished, its badge). A book in progress gets
 * a thin bar along the bottom edge, with no text.
 */
function BookCover({ book, focused }: { book: Book; focused: boolean }) {
  const library = useGameStore((state) => state.library)
  const badges = useGameStore((state) => state.libraryBadges)
  const { reading, finished } = bookState(book.id, library, badges)

  const frame = `relative flex h-full flex-col overflow-hidden rounded-3xl border-2 bg-surface transition-[border-color,box-shadow] duration-500 motion-reduce:transition-none ${
    focused ? 'border-accent shadow-[0_0_56px_-4px_var(--color-accent)]' : 'border-line'
  }`

  return (
    <div className={frame}>
      {book.coverImage ? (
        <img src={book.coverImage} alt="" draggable={false} className="absolute inset-0 size-full object-cover" />
      ) : (
        <div className={`grid flex-1 place-items-center bg-linear-to-b ${COVER_TINT[book.color]} to-surface px-4 py-6`}>
          {/* Only a finished book shows its badge. Any other book is free to
              start, so its cover is just the tint and the title, never a lock. */}
          {finished ? (
            <BookMedallion color={book.color} earned size="lg" />
          ) : (
            <p aria-hidden className="text-center font-serif text-2xl leading-tight font-bold text-ink/85 italic">
              {book.title}
            </p>
          )}
        </div>
      )}

      <div className="relative mt-auto border-t border-white/10 bg-canvas/80 px-4 py-3.5 text-center backdrop-blur-sm">
        <p className="truncate text-lg leading-tight font-bold text-ink">{book.title}</p>
        <p className="mt-1 truncate text-sm text-muted">{book.author}</p>
      </div>
      {reading && <ReadingBar book={book} />}
    </div>
  )
}

/** The whole book progress as a thin fill along the card's bottom edge (AC-6, no text). */
function ReadingBar({ book }: { book: Book }) {
  const entry = useGameStore((state) => state.library[book.id])
  if (!entry) return null
  const { done, total } = bookProgressChars(entry, book)
  const percent = Math.round((done / total) * 100)

  return (
    <div
      role="progressbar"
      aria-label={`${book.title} progress`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      aria-valuetext={`${percent}% read`}
      className="absolute inset-x-0 bottom-0 h-1 bg-canvas"
    >
      <div className="h-full bg-accent" style={{ width: `${percent}%` }} />
    </div>
  )
}

function RoundButton({
  label,
  onClick,
  className,
  children,
}: {
  label: string
  onClick: () => void
  className: string
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={`absolute top-1/2 z-10 grid size-11 -translate-y-1/2 cursor-pointer place-items-center rounded-full border border-line bg-canvas/80 text-ink backdrop-blur transition-colors hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink motion-reduce:transition-none sm:size-12 ${className}`}
    >
      {children}
    </button>
  )
}
