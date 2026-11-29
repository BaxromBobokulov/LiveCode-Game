import { Button } from '../../components/Button'
import { ArrowLeftIcon, ArrowRightIcon, GamepadIcon } from '../../components/icons'
import startMascot from '../../assets/start-mascot.webp'
import { GameGrid } from './GameCard'
import { HeroCarousel } from './HeroCarousel'
import { ProgressPanel } from './ProgressPanel'

/** Home (spec 0004, AC-7): hero, progress, then all game cards. */
export function HomeView({ onViewAll }: { onViewAll: () => void }) {
  return (
    <div className="flex flex-col gap-10">
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <HeroCarousel />
        <ProgressPanel />
      </div>

      <section aria-labelledby="modes-heading">
        <div className="mb-5 flex items-end justify-between gap-4">
          <div>
            <h2 id="modes-heading" className="flex items-center gap-3 text-2xl font-bold text-ink">
              <GamepadIcon className="size-7 text-accent" />
              Game Modes
            </h2>
            <p className="mt-1 text-sm text-muted">Choose your favorite game and start playing!</p>
          </div>
          <button
            type="button"
            onClick={onViewAll}
            className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full border border-line px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink motion-reduce:transition-none"
          >
            View All
            <ArrowRightIcon className="size-4" />
          </button>
        </div>
        <GameGrid />
      </section>
    </div>
  )
}

/** Games (spec 0004, AC-16): every game card, no hero, no progress. */
export function GamesView() {
  return (
    <section aria-labelledby="games-heading">
      <h2 id="games-heading" className="text-3xl font-extrabold text-ink">
        Games
      </h2>
      <p className="mt-2 mb-6 text-muted">Pick a game for your break. More are on the way.</p>
      <GameGrid />
    </section>
  )
}

/** Stats, Settings and About for now (spec 0004, AC-4). */
export function ComingSoonView({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <section
      aria-labelledby="soon-heading"
      className="mx-auto flex max-w-md flex-col items-center rounded-3xl border border-line bg-surface/70 px-6 py-12 text-center"
    >
      <h2 id="soon-heading" className="text-3xl font-extrabold text-ink">
        {title}
      </h2>
      <p className="mt-2 text-lg text-muted">Coming soon</p>
      <img src={startMascot} alt="" className="my-8 h-auto max-h-48 w-auto" />
      <div className="w-full sm:w-56">
        <Button variant="secondary" onClick={onBack}>
          <ArrowLeftIcon className="size-4" />
          Back to Home
        </Button>
      </div>
    </section>
  )
}
