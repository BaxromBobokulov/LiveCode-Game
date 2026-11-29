import { useEffect, useRef, useState, type ComponentType } from 'react'
import { ArrowRightIcon, ChartIcon, GamepadIcon, GearIcon, HomeIcon, InfoIcon } from '../../components/icons'
import trophy from '../../assets/trophy.png'
import { trackModeAvailable } from '../../lib/analytics'
import { useCanPlaySyntaxRush } from '../game/useCanPlaySyntaxRush'
import { ComingSoonView, GamesView, HomeView } from './views'

/**
 * The dashboard shown while the store status is `menu` (spec 0004). Which page
 * is open is plain local state (no router): it starts at Home every time the
 * shell mounts, so coming back from a run lands on Home (AC-3).
 */
type View = 'home' | 'games' | 'stats' | 'settings' | 'about'

const NAV: { id: View; label: string; Icon: ComponentType<{ className?: string }>; soon: boolean }[] = [
  { id: 'home', label: 'Home', Icon: HomeIcon, soon: false },
  { id: 'games', label: 'Games', Icon: GamepadIcon, soon: false },
  { id: 'stats', label: 'Stats', Icon: ChartIcon, soon: true },
  { id: 'settings', label: 'Settings', Icon: GearIcon, soon: true },
  { id: 'about', label: 'About', Icon: InfoIcon, soon: true },
]

export function DashboardShell() {
  const [view, setView] = useState<View>('home')

  // Once per visit to the dashboard, with the gate as it was on arrival (AC-22).
  const canPlaySyntax = useCanPlaySyntaxRush()
  const gateOnOpen = useRef(canPlaySyntax)
  useEffect(() => {
    trackModeAvailable(gateOnOpen.current)
  }, [])

  const current = NAV.find((item) => item.id === view)!

  return (
    <div className="flex h-full">
      {/* Sidebar, lg and wider (AC-5). */}
      <aside className="hidden w-64 shrink-0 flex-col gap-8 border-r border-line bg-surface/40 p-5 lg:flex">
        <Logo />
        <nav aria-label="Main">
          <ul className="flex flex-col gap-1.5">
            {NAV.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => setView(item.id)}
                  aria-current={view === item.id ? 'page' : undefined}
                  className={`flex w-full cursor-pointer items-center gap-3.5 rounded-2xl px-4 py-3 text-left font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink motion-reduce:transition-none ${
                    view === item.id ? 'bg-accent-strong text-white' : 'text-muted hover:bg-surface hover:text-ink'
                  }`}
                >
                  <item.Icon className="size-5" />
                  <span className="flex-1">{item.label}</span>
                  {item.soon && <SoonBadge />}
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <div className="mt-auto flex flex-col items-center rounded-2xl border border-line bg-surface/70 p-5 text-center">
          <img src={trophy} alt="" className="size-14 object-contain" />
          <p className="mt-3 font-bold text-ink">Beat Your High Score!</p>
          <p className="mt-1 text-sm text-muted">One more run on your break?</p>
          <button
            type="button"
            onClick={() => setView('games')}
            aria-label="Open Games"
            className="mt-4 grid size-9 cursor-pointer place-items-center self-end rounded-full bg-accent-strong text-white transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink motion-reduce:transition-none"
          >
            <ArrowRightIcon className="size-4" />
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar, below lg. */}
        <header className="flex items-center border-b border-line px-5 py-4 lg:hidden">
          <Logo />
        </header>

        {/* The page title for screen readers; each view has its own visible heading. */}
        <h1 className="sr-only">LiveCode Runner, {current.label}</h1>

        <div className="flex-1 overflow-y-auto px-4 pt-6 pb-28 sm:px-8 lg:pb-10">
          <div className="mx-auto max-w-7xl">
            {view === 'home' && <HomeView onViewAll={() => setView('games')} />}
            {view === 'games' && <GamesView />}
            {current.soon && <ComingSoonView title={current.label} onBack={() => setView('home')} />}
          </div>
        </div>

        {/* Bottom tab bar, below lg (AC-5). */}
        <nav aria-label="Main" className="fixed inset-x-0 bottom-0 border-t border-line bg-canvas/95 backdrop-blur lg:hidden">
          <ul className="grid grid-cols-5">
            {NAV.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => setView(item.id)}
                  aria-current={view === item.id ? 'page' : undefined}
                  className={`relative flex w-full cursor-pointer flex-col items-center gap-1 py-2.5 text-xs font-medium focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink ${
                    view === item.id ? 'text-accent' : 'text-muted'
                  }`}
                >
                  <item.Icon className="size-6" />
                  {item.label}
                  {item.soon && (
                    <>
                      <span aria-hidden className="absolute top-2 right-[calc(50%-1.1rem)] size-1.5 rounded-full bg-gold" />
                      <span className="sr-only"> (coming soon)</span>
                    </>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  )
}

function Logo() {
  return (
    <p className="flex items-center gap-2 text-lg font-semibold text-ink">
      <span aria-hidden className="font-mono font-bold text-accent">
        {'</>'}
      </span>
      TypeCode
    </p>
  )
}

function SoonBadge() {
  return (
    <span className="rounded-full border border-line px-2 py-0.5 text-[0.7rem] font-semibold text-muted">Soon</span>
  )
}
