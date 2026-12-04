import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent, type ReactNode } from 'react'
import { Button } from '../../components/Button'
import { ChevronLeftIcon, ChevronRightIcon, GamepadIcon, PlayIcon } from '../../components/icons'
import { HERO_CLICK_GRACE_MS, HERO_ROTATE_MS } from '../../constants/game'
import { keyboardGateNote, useCanPlaySyntaxRush } from '../game/useCanPlaySyntaxRush'
import { GAMES } from './games'
import { useGameLaunch } from './useGameLaunch'

/** A horizontal touch swipe at least this long, in CSS px, changes the slide. */
const SWIPE_MIN_PX = 40

/**
 * The rotating hero banner (spec 0004, AC-8 to AC-12): one slide per game.
 *
 * Play Now is ONE button that stays mounted while the slides change around
 * it, so it keeps focus, and it always acts on the slide on screen. It is
 * autofocused, so Space on a fresh dashboard starts the first slide, which is
 * the mode the old menu's Play started (Syntax Rush where the keyboard gate
 * passes, Classic Runner elsewhere).
 */
export function HeroCarousel() {
  const canPlaySyntax = useCanPlaySyntaxRush()
  // First slide follows the gate at mount only (AC-9); later gate changes leave the slide alone.
  const [index, setIndex] = useState(() => GAMES.findIndex((game) => game.id === (canPlaySyntax ? 'syntax' : 'classic')))
  const game = GAMES[index]
  const { state, launch } = useGameLaunch(game)

  // The time of the last automatic change, for the Play Now grace window (AC-10).
  const lastAutoAdvance = useRef(-Infinity)

  // Manual changes only (dots, arrows, swipe). The player chose this slide,
  // so it ends any grace left from an earlier automatic change (AC-10).
  const show = (next: number) => {
    lastAutoAdvance.current = -Infinity
    setIndex((next + GAMES.length) % GAMES.length)
  }

  // --- When rotation stops (AC-12) ---
  // There is no pause button: rotation stops on its own while the player is
  // pointing at or tabbing through the hero, the tab is hidden, or reduced motion is on.
  const [hovered, setHovered] = useState(false)
  const [keyboardFocusInside, setKeyboardFocusInside] = useState(false)
  const pageHidden = usePageHidden()
  const reducedMotion = useReducedMotion()
  const stopped = hovered || keyboardFocusInside || pageHidden || reducedMotion

  // A timer per slide: any slide change (auto or manual) restarts the countdown (AC-11).
  useEffect(() => {
    if (stopped) return
    const timer = setTimeout(() => {
      lastAutoAdvance.current = performance.now()
      setIndex((i) => (i + 1) % GAMES.length)
    }, HERO_ROTATE_MS)
    return () => clearTimeout(timer)
  }, [index, stopped])

  // A press right after an automatic slide change was meant for the slide that
  // just faded out, so it is ignored. Manual changes (dots, arrows, swipe) have no grace.
  const onPlay = () => {
    if (performance.now() - lastAutoAdvance.current < HERO_CLICK_GRACE_MS) return
    launch()
  }

  // Focus that arrives by keyboard (Tab, arrows) stops rotation; the mount
  // autofocus and mouse or touch focus do not. Keydown fires before the focus
  // moves, so this flag is current when onFocus runs.
  const lastInputWasKeyboard = useRef(false)
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Tab' || event.key.startsWith('Arrow')) lastInputWasKeyboard.current = true
    }
    const onPointer = () => {
      lastInputWasKeyboard.current = false
    }
    document.addEventListener('keydown', onKey, true)
    document.addEventListener('pointerdown', onPointer, true)
    return () => {
      document.removeEventListener('keydown', onKey, true)
      document.removeEventListener('pointerdown', onPointer, true)
    }
  }, [])

  // --- Touch swipe (AC-11) ---
  const swipeStartX = useRef<number | null>(null)
  const onPointerDown = (event: PointerEvent) => {
    setKeyboardFocusInside(false)
    swipeStartX.current = event.pointerType === 'mouse' ? null : event.clientX
  }
  const onPointerUp = (event: PointerEvent) => {
    if (swipeStartX.current === null) return
    const dx = event.clientX - swipeStartX.current
    swipeStartX.current = null
    if (Math.abs(dx) >= SWIPE_MIN_PX) show(dx < 0 ? index + 1 : index - 1)
  }

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured games"
      className="relative touch-pan-y overflow-hidden rounded-3xl border border-line bg-linear-to-br from-surface via-surface to-accent-strong/30 p-6 sm:p-10"
      onPointerEnter={(event) => event.pointerType === 'mouse' && setHovered(true)}
      onPointerLeave={(event) => event.pointerType === 'mouse' && setHovered(false)}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => (swipeStartX.current = null)}
      onFocus={() => setKeyboardFocusInside(lastInputWasKeyboard.current)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setKeyboardFocusInside(false)
      }}
    >
      {/* Slide backgrounds, bottom layer, for slides that have one. Each fades
          with its slide. The overlay darkens the left, where the text sits,
          and lets the picture show through on the right; a 'strong' scrim
          darkens further right for a picture that is bright behind the text. */}
      {GAMES.map((slide, i) =>
        slide.background ? (
          <div
            key={slide.id}
            aria-hidden
            className={`pointer-events-none absolute inset-0 transition-opacity duration-500 motion-reduce:transition-none ${
              i === index ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <img src={slide.background} alt="" className="size-full object-cover object-[70%_center]" />
            <div
              className={`absolute inset-0 bg-linear-to-r from-canvas/95 from-10% ${
                slide.backgroundScrim === 'strong'
                  ? // Phones: the text spans the whole hero, so it stays dark edge to edge.
                    'via-canvas/85 via-50% to-canvas/80 sm:to-transparent sm:to-85%'
                  : 'via-canvas/70 via-40% to-transparent to-70%'
              }`}
            />
            <div className="absolute inset-0 bg-linear-to-t from-canvas/50 to-transparent to-40%" />
          </div>
        ) : null,
      )}

      {/* Soft glow behind the art, purely decorative. */}
      <div aria-hidden className="pointer-events-none absolute -top-24 -right-16 size-96 rounded-full bg-accent-strong/20 blur-3xl" />

      {/* Slide art, stacked; only the current one is visible. A slide with a
          background skips it: the background already shows its own mascot. */}
      {GAMES.map((slide, i) => slide.background ? null : (
        <img
          key={slide.id}
          src={slide.art}
          alt=""
          aria-hidden
          className={`pointer-events-none absolute top-1/2 right-6 hidden h-auto max-h-[75%] w-auto max-w-[40%] -translate-y-1/2 object-contain transition-opacity duration-500 motion-reduce:transition-none sm:block lg:right-12 ${
            slide.built ? '' : 'grayscale'
          } ${i === index ? (slide.built ? 'opacity-100' : 'opacity-40') : 'opacity-0'}`}
        />
      ))}

      <div className="relative sm:max-w-[58%]">
        {/* Slide text, stacked in one grid cell so the tallest slide sets the height. */}
        <div className="grid" aria-live={stopped ? 'polite' : 'off'}>
          {GAMES.map((slide, i) => {
            const [first, ...rest] = slide.title.split(' ')
            return (
              <div
                key={slide.id}
                role="group"
                aria-roledescription="slide"
                aria-label={`${i + 1} of ${GAMES.length}`}
                inert={i !== index}
                className={`[grid-area:1/1] transition-opacity duration-500 motion-reduce:transition-none ${
                  i === index ? 'opacity-100' : 'opacity-0'
                }`}
              >
                <p className="inline-flex items-center gap-2 rounded-full border border-line bg-canvas/50 px-3.5 py-1.5 text-sm text-ink">
                  <GamepadIcon className="size-4 text-accent" />
                  {slide.category}
                </p>
                <h2 className="mt-5 text-4xl leading-[0.95] font-extrabold tracking-tight italic sm:text-6xl">
                  <span className="block text-ink">{first}</span>
                  <span className="block text-accent">{rest.join(' ')}</span>
                </h2>
                <p className="mt-4 max-w-sm text-base text-muted sm:text-lg">{slide.tagline}</p>
              </div>
            )
          })}
        </div>

        {/* Play Now: one persistent button acting on the current slide (AC-10). */}
        <div className="mt-7 flex flex-col gap-2">
          <div className="w-full sm:w-56">
            <Button
              autoFocus
              onClick={onPlay}
              aria-disabled={state !== 'ready' || undefined}
              aria-describedby={state === 'gated' ? 'hero-gate-note' : undefined}
              className={state === 'ready' ? '' : 'cursor-not-allowed opacity-50'}
            >
              {state === 'soon' ? (
                'Coming Soon'
              ) : (
                <>
                  <PlayIcon className="size-5" />
                  {/* Library opens a view, not a run (spec 0006, AC-4). */}
                  {game.id === 'library' ? 'Open Library' : 'Play Now'}
                </>
              )}
            </Button>
          </div>
          {state === 'gated' && (
            <p id="hero-gate-note" className="text-sm text-muted">
              {keyboardGateNote(game.title)}
            </p>
          )}
        </div>

        {/* Slide controls (AC-11). */}
        <div className="mt-6 flex items-center gap-2">
          <RoundButton label="Previous game" onClick={() => show(index - 1)}>
            <ChevronLeftIcon className="size-4" />
          </RoundButton>
          <div className="flex items-center">
            {GAMES.map((slide, i) => (
              <button
                key={slide.id}
                type="button"
                aria-label={`Show ${slide.title}`}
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
          <RoundButton label="Next game" onClick={() => show(index + 1)}>
            <ChevronRightIcon className="size-4" />
          </RoundButton>
        </div>
      </div>
    </section>
  )
}

function RoundButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid size-10 cursor-pointer place-items-center rounded-full border border-line bg-canvas/40 text-ink transition-colors hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink motion-reduce:transition-none"
    >
      {children}
    </button>
  )
}

// --- Small browser state hooks (no library) ---

function subscribeVisibility(onChange: () => void) {
  document.addEventListener('visibilitychange', onChange)
  return () => document.removeEventListener('visibilitychange', onChange)
}

/** True while the tab is hidden, so the carousel does not rotate unseen. */
function usePageHidden(): boolean {
  return useSyncExternalStore(subscribeVisibility, () => document.visibilityState === 'hidden', () => false)
}

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'
const reducedMotionQuery = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(REDUCED_MOTION_QUERY) : null

function subscribeReducedMotion(onChange: () => void) {
  const query = reducedMotionQuery()
  query?.addEventListener('change', onChange)
  return () => query?.removeEventListener('change', onChange)
}

/** True when the player asked the system for less motion. */
function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribeReducedMotion, () => reducedMotionQuery()?.matches ?? false, () => false)
}
