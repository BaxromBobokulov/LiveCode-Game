import { useEffect, useRef, useState, type ReactNode } from 'react'
import { BookMedallion } from '../../components/BookMedallion'
import { BOOKS } from '../../constants/books'
import { booksFinished } from '../../engine/library'
import {
  BookIcon,
  CheckCircleIcon,
  GamepadIcon,
  InfoIcon,
  SpeakerIcon,
  SpeakerOffIcon,
  TrashIcon,
} from '../../components/icons'
import { isSoundEnabled, setSoundEnabled } from '../../lib/sound'
import { useGameStore } from '../../store/gameStore'

/** Settings: the sound toggle and Reset Progress. Both live only on this device. */
export function SettingsView() {
  return (
    <section aria-labelledby="settings-heading" className="mx-auto flex max-w-5xl flex-col gap-10">
      <div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <h2 id="settings-heading" className="text-4xl font-extrabold text-ink sm:text-5xl">
            Settings
          </h2>
          <p className="inline-flex items-center gap-2 text-muted">
            <CheckCircleIcon className="size-6 text-success" />
            Saved on this device
          </p>
        </div>
        <p className="mt-2 text-lg text-muted">Customize your game experience.</p>
      </div>

      <SettingsGroup
        id="experience"
        icon={<GamepadIcon className="size-7 text-accent" />}
        label="Game Experience"
        description="Adjust your game preferences for the best experience."
      >
        <SoundSetting />
      </SettingsGroup>

      <BadgeShelf />

      <SettingsGroup
        id="data"
        icon={<TrashIcon className="size-6 text-danger" />}
        label="Progress & Data"
        description="Manage your game data and progress."
      >
        <ResetProgress />
        <p className="mt-4 flex items-center gap-2.5 text-sm text-muted">
          <InfoIcon className="size-5 shrink-0" />
          Your sound preference will be kept.
        </p>
      </SettingsGroup>
    </section>
  )
}

/** One labelled group: icon, all caps label, a line of text, then its cards. */
function SettingsGroup(props: {
  id: string
  icon: ReactNode
  label: string
  description: string
  /** Optional text at the end of the heading row, like a count. */
  aside?: ReactNode
  children: ReactNode
}) {
  const { id, icon, label, description, aside, children } = props
  return (
    <section aria-labelledby={`${id}-heading`}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h3 id={`${id}-heading`} className="flex items-center gap-3 text-lg font-bold tracking-wide text-ink uppercase">
          {icon}
          {label}
        </h3>
        {aside}
      </div>
      <p className="mt-1 mb-4 text-muted">{description}</p>
      {children}
    </section>
  )
}

/** The look shared by both setting cards. */
const CARD = 'rounded-3xl border border-line bg-surface/80 p-5 backdrop-blur-sm sm:p-6'
const ICON_TILE = 'grid size-14 shrink-0 place-items-center rounded-2xl border border-line bg-canvas/80 sm:size-16'

function SoundSetting() {
  // sound.ts owns the value; this only mirrors it for the switch.
  const [on, setOn] = useState(isSoundEnabled)

  const toggle = () => {
    setSoundEnabled(!on)
    setOn(!on)
  }

  return (
    <div className={`${CARD} flex items-center gap-4 sm:gap-6`}>
      <span className={`${ICON_TILE} text-accent`}>
        {on ? <SpeakerIcon className="size-8" /> : <SpeakerOffIcon className="size-8" />}
      </span>
      <div className="min-w-0 flex-1">
        <p id="sound-label" className="text-lg font-semibold text-ink sm:text-xl">
          Sound effects
        </p>
        <p id="sound-hint" className="mt-0.5 text-muted">
          The blip when you destroy a bug in Syntax Rush.
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-center gap-1.5">
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-labelledby="sound-label"
          aria-describedby="sound-hint"
          onClick={toggle}
          className={`relative h-8 w-14 cursor-pointer rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink motion-reduce:transition-none ${
            on ? 'bg-accent-strong' : 'bg-canvas ring-1 ring-line'
          }`}
        >
          <span
            aria-hidden
            className={`absolute top-1 left-1 size-6 rounded-full bg-white transition-transform motion-reduce:transition-none ${
              on ? 'translate-x-6' : ''
            }`}
          />
        </button>
        {/* The switch already announces its state, so this text is for sighted players only. */}
        <span aria-hidden className={`text-xs font-semibold tracking-wide ${on ? 'text-ink' : 'text-muted'}`}>
          {on ? 'ON' : 'OFF'}
        </span>
      </div>
    </div>
  )
}

/** "Finished Dec 4, 2026" from a saved `YYYY-MM-DD`, read as a local date (spec 0006, AC-19). */
function formatEarned(earnedAt: string): string {
  const [y, m, d] = earnedAt.split('-').map(Number)
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(y, m - 1, d))
}

/** Library badges: one medallion per book, earned or not (spec 0006, AC-18, AC-19). */
function BadgeShelf() {
  const badges = useGameStore((state) => state.libraryBadges)
  const earnedCount = booksFinished(badges, BOOKS)

  return (
    <SettingsGroup
      id="badges"
      icon={<BookIcon className="size-7 text-gold" />}
      label="Library Badges"
      description="Finish a book in Library to earn its badge."
      aside={
        <p className="text-sm font-semibold text-muted tabular-nums">
          {earnedCount} of {BOOKS.length} earned
        </p>
      }
    >
      <ul className={`${CARD} grid grid-cols-2 gap-6 sm:grid-cols-3 xl:grid-cols-5`}>
        {BOOKS.map((book) => {
          const badge = Object.prototype.hasOwnProperty.call(badges, book.id) ? badges[book.id] : undefined
          const date = badge ? formatEarned(badge.earnedAt) : ''
          return (
            <li
              key={book.id}
              aria-label={badge ? `${book.title} badge, earned ${date}` : `${book.title} badge, not earned`}
              className="flex flex-col items-center gap-2 text-center"
            >
              <BookMedallion color={book.color} earned={Boolean(badge)} />
              <p className="font-semibold text-ink">{book.title}</p>
              <p className="-mt-1.5 text-sm text-muted">{book.author}</p>
              {badge ? (
                <>
                  <p className="text-xs text-muted">Finished {date}</p>
                  <p className="text-xs font-semibold text-ink tabular-nums">
                    {badge.wpm} WPM · {badge.accuracy}%
                  </p>
                </>
              ) : (
                <p className="text-xs text-muted">Not finished yet</p>
              )}
            </li>
          )
        })}
      </ul>
    </SettingsGroup>
  )
}

/** How long "Progress reset." stays on screen. */
const DONE_MESSAGE_MS = 4000

/** The pill shape shared by Reset Progress, Cancel and Yes, reset, so the confirm pair matches. */
const PILL_BUTTON =
  'inline-flex min-h-12 cursor-pointer items-center justify-center rounded-full border-2 px-7 font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink motion-reduce:transition-none'
const DANGER_BUTTON = `${PILL_BUTTON} border-danger/80 text-danger hover:border-danger hover:bg-danger/10`
const NEUTRAL_BUTTON = `${PILL_BUTTON} border-line text-ink hover:border-accent hover:bg-surface`

function ResetProgress() {
  const resetProgress = useGameStore((state) => state.resetProgress)
  const [step, setStep] = useState<'idle' | 'confirm' | 'done'>('idle')
  const resetButton = useRef<HTMLButtonElement>(null)
  const cancelButton = useRef<HTMLButtonElement>(null)

  // Focus follows the step: the safe choice (Cancel) when asking, back to Reset after.
  useEffect(() => {
    if (step === 'confirm') cancelButton.current?.focus()
    if (step === 'done') {
      resetButton.current?.focus()
      const timer = window.setTimeout(() => setStep('idle'), DONE_MESSAGE_MS)
      return () => window.clearTimeout(timer)
    }
  }, [step])

  const confirm = () => {
    resetProgress()
    setStep('done')
  }

  return (
    <div className={CARD}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
        <div className="flex min-w-0 flex-1 items-center gap-4 sm:gap-6">
          <span className={`${ICON_TILE} text-danger`}>
            <TrashIcon className="size-8" />
          </span>
          <div className="min-w-0">
            <p className="text-lg font-semibold text-ink sm:text-xl">Reset game progress</p>
            <p className="mt-0.5 text-muted">
              Sets your Total Score, Level, best scores, typing averages, Library books and badges back to zero. This
              action cannot be undone.
            </p>
          </div>
        </div>
        {step !== 'confirm' && (
          <button type="button" ref={resetButton} onClick={() => setStep('confirm')} className={`${DANGER_BUTTON} shrink-0`}>
            Reset Progress
          </button>
        )}
      </div>

      {step === 'confirm' && (
        <div role="alertdialog" aria-labelledby="reset-question" className="mt-5 rounded-2xl border border-danger/50 bg-canvas/60 p-4">
          <p id="reset-question" className="font-semibold text-ink">
            Reset all progress? This can't be undone.
          </p>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <button type="button" ref={cancelButton} onClick={() => setStep('idle')} className={`${NEUTRAL_BUTTON} w-full`}>
              Cancel
            </button>
            <button type="button" onClick={confirm} className={`${DANGER_BUTTON} w-full`}>
              Yes, reset
            </button>
          </div>
        </div>
      )}

      <p role="status" className={`text-sm text-accent ${step === 'done' ? 'mt-3' : 'sr-only'}`}>
        {step === 'done' ? 'Progress reset.' : ''}
      </p>
    </div>
  )
}
