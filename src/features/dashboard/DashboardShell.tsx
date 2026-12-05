import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentType } from 'react'
import { ArrowRightIcon, ChartIcon, GamepadIcon, GearIcon, HomeIcon, InfoIcon } from '../../components/icons'
import trophy from '../../assets/trophy.webp'
import settingsBg from '../../assets/game/settings-bg.webp'
import chooseBookBg from '../../assets/game/choose-book-hero.webp'
import { trackModeAvailable } from '../../lib/analytics'
import { useCanPlaySyntaxRush } from '../game/useCanPlaySyntaxRush'
import { useGameStore } from '../../store/gameStore'
import { AboutView } from './AboutView'
import { DashboardNavContext, type View } from './DashboardNavContext'
import { LibraryView } from './LibraryView'
import { SettingsView } from './SettingsView'
import { ComingSoonView, GamesView, HomeView } from './views'

/**
 * The dashboard shown while the store status is `menu` (spec 0004). Which page
 * is open is plain local state (no router): it starts at Home every time the
 * shell mounts, so coming back from a run lands on Home (AC-3). Coming back
 * from a Library run lands on the Library view instead (spec 0006, AC-5).
 */
type NavView = Exclude<View, 'library'>

const NAV: { id: NavView; label: string; Icon: ComponentType<{ className?: string }>; soon: boolean }[] = [
  { id: 'home', label: 'Home', Icon: HomeIcon, soon: false },
  { id: 'games', label: 'Games', Icon: GamepadIcon, soon: false },
  { id: 'stats', label: 'Stats', Icon: ChartIcon, soon: true },
  { id: 'settings', label: 'Settings', Icon: GearIcon, soon: false },
  { id: 'about', label: 'About', Icon: InfoIcon, soon: false },
]

export function DashboardShell() {
  // Read once, at mount: a Library run (finished or quit) returns to the Library view,
  // on the chapter list of that run's book (spec 0008, AC-5).
  const [view, setView] = useState<View>(() => (useGameStore.getState().mode === 'library' ? 'library' : 'home'))
  const [libraryBook, setLibraryBook] = useState<string | null>(() => {
    const { mode, libraryBookId } = useGameStore.getState()
    return mode === 'library' ? libraryBookId : null
  })
  // Opening Library from its card or hero always shows the carousel (spec 0008, AC-5).
  const nav = useMemo(
    () => ({
      openView: (next: View) => {
        if (next === 'library') setLibraryBook(null)
        setView(next)
      },
    }),
    [],
  )
  // Library is not in the nav; while it is open, Games is marked current.
  const navCurrent: NavView = view === 'library' ? 'games' : view

  // Once per visit to the dashboard, with the gate as it was on arrival (AC-22).
  const canPlaySyntax = useCanPlaySyntaxRush()
  const gateOnOpen = useRef(canPlaySyntax)
  useEffect(() => {
    trackModeAvailable(gateOnOpen.current)
  }, [])

  // Every view shares one scroll area, so a new view (or Library page) starts at
  // its top. A layout effect, so it runs before a view's own effects scroll
  // something into view (the chapter list, spec 0008, AC-4, AC-10).
  const scrollArea = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    scrollArea.current?.scrollTo({ top: 0 })
  }, [view, libraryBook])

  const current = NAV.find((item) => item.id === navCurrent)!
  const title = view === 'library' ? 'Library' : current.label

  return (
    <DashboardNavContext.Provider value={nav}>
    <div className="flex h-full">
      {/* Sidebar, lg and wider (AC-5). A floating panel like the other cards: same
          radius and border, inset from the window so the rounded corners show
          (the top lines up with the content's pt-6). */}
      <aside className="my-6 ml-6 hidden w-64 shrink-0 flex-col gap-8 overflow-y-auto overscroll-contain scrollbar-subtle rounded-3xl border border-line bg-surface/40 p-5 lg:flex">
        <Logo />
        <nav aria-label="Main">
          <ul className="flex flex-col gap-1.5">
            {NAV.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => setView(item.id)}
                  aria-current={navCurrent === item.id ? 'page' : undefined}
                  className={`flex w-full cursor-pointer items-center gap-3.5 rounded-2xl px-4 py-3 text-left font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink motion-reduce:transition-none ${
                    navCurrent === item.id ? 'bg-accent-strong text-white' : 'text-muted hover:bg-surface hover:text-ink'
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

      <div className="relative isolate flex min-w-0 flex-1 flex-col">
        {/* Settings has a full page picture behind its content; it stays put while the page scrolls.
            The canvas overlay keeps text and cards readable. */}
        {view === 'settings' && (
          <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
            {/* Blurred into a soft glow (scaled up a little so the blur's faded edges stay off screen). */}
            <img src={settingsBg} alt="" className="size-full scale-105 object-cover blur-[6px]" />
            <div className="absolute inset-0 bg-canvas/70" />
          </div>
        )}
        {/* The Library book picker sits in the middle of a library hall. The picture is
            darkest in the middle, where the carousel is; the scrim calms the bright
            shelves at the sides and fades to the canvas at the top (header) and the
            bottom (dots and buttons), so text stays readable. */}
        {view === 'library' && (
          <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
            <img src={chooseBookBg} alt="" className="size-full object-cover object-bottom" />
            <div className="absolute inset-0 bg-canvas/45" />
            <div className="absolute inset-0 bg-linear-to-b from-canvas/85 via-transparent via-30% to-canvas/80" />
          </div>
        )}

        {/* Top bar, below lg. */}
        <header className="flex items-center border-b border-line px-5 py-4 lg:hidden">
          <Logo />
        </header>

        {/* The page title for screen readers; each view has its own visible heading. */}
        <h1 className="sr-only">LiveCode Runner, {title}</h1>

        {/* `relative` keeps absolute children (like `sr-only` labels) inside this scroll
            area. Without it they escape to the page and stretch it past the content. */}
        <div ref={scrollArea} className="relative flex-1 overflow-y-auto px-4 pt-6 pb-28 sm:px-8 lg:pb-10">
          <div className="mx-auto max-w-7xl">
            {view === 'home' && <HomeView onViewAll={() => setView('games')} />}
            {view === 'games' && <GamesView />}
            {view === 'settings' && <SettingsView />}
            {view === 'about' && <AboutView onGoHome={() => setView('home')} />}
            {view === 'library' && <LibraryView bookId={libraryBook} onOpenBook={setLibraryBook} />}
            {view !== 'library' && current.soon && <ComingSoonView title={current.label} onBack={() => setView('home')} />}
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
                  aria-current={navCurrent === item.id ? 'page' : undefined}
                  className={`relative flex w-full cursor-pointer flex-col items-center gap-1 py-2.5 text-xs font-medium focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink ${
                    navCurrent === item.id ? 'text-accent' : 'text-muted'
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
    </DashboardNavContext.Provider>
  )
}

function Logo() {
  return (
    <p className="flex items-center gap-1 text-lg font-semibold text-ink">
      <span aria-hidden className="font-mono font-bold text-accent">
        {'</>'}
      </span>
      LiveCode Games
    </p>
  )
}

function SoonBadge() {
  return (
    <span className="rounded-full border border-line px-2 py-0.5 text-[0.7rem] font-semibold text-muted">Soon</span>
  )
}
