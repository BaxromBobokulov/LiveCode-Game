import { useEffect, useId, useRef, useState, type ComponentType } from 'react'
import { ArrowRightIcon, BoltIcon, BookIcon, KeyboardIcon, TargetIcon } from '../../components/icons'
import { BOOKS } from '../../constants/books'
import { booksFinished } from '../../engine/library'
import { useGameStore } from '../../store/gameStore'
import { keyboardGateNote } from '../game/useCanPlaySyntaxRush'
import { GAMES, type GameId, type GameInfo } from './games'
import { useGameLaunch } from './useGameLaunch'

/** How long the "on its way" note stays under a Coming Soon card after a press, in ms. */
const SOON_NOTE_MS = 2000

/** Icon and tint per game, as in the mockup. Tints come from the design tokens. */
const LOOK: Record<GameId, { Icon: ComponentType<{ className?: string }>; tile: string; card: string }> = {
  classic: { Icon: BoltIcon, tile: 'bg-accent-strong text-white', card: 'from-accent/20' },
  syntax: { Icon: TargetIcon, tile: 'bg-violet/25 text-violet', card: 'from-violet/20' },
  'word-rush': { Icon: KeyboardIcon, tile: 'bg-teal/20 text-teal', card: 'from-teal/15' },
  library: { Icon: BookIcon, tile: 'bg-gold/20 text-gold', card: 'from-gold/15' },
}

/**
 * One game as a single card button (spec 0004, AC-14, AC-15). Built and
 * allowed starts the game; a gated or not built game stays focusable but
 * aria-disabled, and explains why underneath.
 */
export function GameCard({ game }: { game: GameInfo }) {
  const { state, launch } = useGameLaunch(game)
  // Word Rush keeps a best WPM instead of a best score: passages differ in length (spec 0005, AC-21).
  // Library shows books finished instead (spec 0006, AC-22).
  const best = useGameStore((s) =>
    game.id === 'classic'
      ? s.bestScore
      : game.id === 'syntax'
        ? s.syntaxBestScore
        : game.id === 'library'
          ? booksFinished(s.libraryBadges, BOOKS)
          : s.wordBestWpm,
  )
  const look = LOOK[game.id]
  const titleId = useId()
  const taglineId = useId()
  const noteId = useId()

  // The Coming Soon note shows for SOON_NOTE_MS after each press.
  const [showSoonNote, setShowSoonNote] = useState(false)
  const soonTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(soonTimer.current), [])

  const onPress = () => {
    if (state === 'soon') {
      setShowSoonNote(true)
      clearTimeout(soonTimer.current)
      soonTimer.current = setTimeout(() => setShowSoonNote(false), SOON_NOTE_MS)
    }
    launch()
  }

  const disabled = state !== 'ready'
  const note =
    state === 'gated' ? keyboardGateNote(game.title) : state === 'soon' && showSoonNote ? `${game.title} is on its way.` : ''

  return (
    <button
      type="button"
      onClick={onPress}
      aria-disabled={disabled || undefined}
      aria-labelledby={titleId}
      aria-describedby={`${taglineId} ${noteId}`}
      className={`group relative isolate flex min-h-64 w-full flex-col overflow-hidden rounded-2xl border border-line bg-linear-to-br ${look.card} to-surface p-5 text-left transition-[border-color,transform] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink motion-reduce:transition-none ${
        disabled ? 'cursor-not-allowed' : 'cursor-pointer hover:border-accent active:scale-[0.98] motion-reduce:active:scale-100'
      }`}
    >
      <CardBackground game={game} dimmed={state === 'gated'} />

      <span className={`flex items-start justify-between gap-3 ${state === 'gated' ? 'opacity-50' : ''}`}>
        {/* Dark base under the tile, so a see through tint still reads on a busy picture. */}
        <span className="rounded-xl bg-canvas/70 backdrop-blur-sm">
          <span className={`grid size-12 place-items-center rounded-xl ${look.tile}`}>
            <look.Icon className="size-7" />
          </span>
        </span>
        {state === 'soon' && (
          <span className="rounded-full border border-line bg-canvas/60 px-2.5 py-1 text-xs font-semibold text-muted">
            Coming Soon
          </span>
        )}
      </span>

      {/* Title block sits at the bottom, on the dark end of the overlay, leaving the
          picture visible as a band across the top (like the card reference). */}
      <span className={`mt-auto block pt-4 ${state === 'gated' ? 'opacity-50' : ''}`}>
        <span id={titleId} className="block text-lg font-bold text-ink">
          {game.title}
        </span>
        <span id={taglineId} className="mt-1 block text-sm text-muted">
          {game.tagline}
        </span>
      </span>

      <span className="flex items-end justify-between gap-3 pt-3">
        <span className="text-sm">
          {game.id === 'library' ? (
            <span className={`text-muted ${state === 'gated' ? 'opacity-50' : ''}`}>
              <span className="font-bold text-gold tabular-nums">
                {best} / {BOOKS.length}
              </span>{' '}
              books finished
            </span>
          ) : game.built && (
            <span className={`text-muted ${state === 'gated' ? 'opacity-50' : ''}`}>
              Best <span className="font-bold text-gold tabular-nums">{game.id === 'word-rush' && best === 0 ? '–' : best}</span>
              {game.id === 'word-rush' && ' WPM'}
            </span>
          )}
          <span id={noteId} aria-live="polite" className="block text-sm text-muted">
            {note}
          </span>
        </span>
        <span
          aria-hidden
          className={`grid size-9 shrink-0 place-items-center rounded-full border border-line text-ink transition-colors ${
            disabled ? 'opacity-50' : 'group-hover:border-accent group-hover:bg-accent-strong'
          }`}
        >
          <ArrowRightIcon className="size-4" />
        </span>
      </span>
    </button>
  )
}

/**
 * The card's picture, behind everything (z-index below the content). Uses the
 * same `background` as the hero slide, cropped to the card with object-cover;
 * a gradient darkens the lower part where the text sits. A game with no
 * picture yet gets key tiles spelling its first word on its own tint instead.
 */
function CardBackground({ game, dimmed }: { game: GameInfo; dimmed: boolean }) {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 -z-10">
      {game.background ? (
        <img
          src={game.background}
          alt=""
          loading="lazy"
          className={`size-full object-cover object-[60%_40%] transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100 ${
            dimmed ? 'opacity-40 grayscale' : ''
          }`}
        />
      ) : (
        <KeyTiles word={game.title.split(' ')[0]} />
      )}
      <span className="absolute inset-0 bg-linear-to-t from-canvas from-25% via-canvas/80 via-50% to-canvas/5" />
    </span>
  )
}

/** Placeholder art: the word as keyboard keys, tilted a little, like the card reference. */
function KeyTiles({ word }: { word: string }) {
  const tilts = ['-rotate-6 translate-y-1', 'rotate-3 -translate-y-1', '-rotate-2 translate-y-2', 'rotate-6']
  return (
    <span className="absolute inset-x-0 top-16 flex justify-center gap-2">
      {[...word.toUpperCase().slice(0, 4)].map((letter, i) => (
        <span
          key={i}
          className={`grid size-12 place-items-center rounded-xl border border-teal/60 bg-teal/25 font-mono text-xl font-bold text-teal shadow-lg shadow-canvas/50 ${tilts[i % tilts.length]}`}
        >
          {letter}
        </span>
      ))}
    </span>
  )
}

/** All game cards in a responsive grid: 1 column on phones, 2 at sm, 3 at lg (AC-16). */
export function GameGrid() {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {GAMES.map((game) => (
        <li key={game.id} className="flex">
          <GameCard game={game} />
        </li>
      ))}
    </ul>
  )
}
