import { GameCanvas } from './features/game/GameCanvas'
import { GameOverScreen } from './features/game/GameOverScreen'
import { Hud } from './features/game/Hud'
import { DashboardShell } from './features/dashboard/DashboardShell'
import { useGameStore } from './store/gameStore'
import { SyntaxRushCanvas } from './features/game/SyntaxRushCanvas'
import { SyntaxRushGameOver } from './features/game/SyntaxRushGameOver'
import { SyntaxRushHud } from './features/game/SyntaxRushHud'
import { WordRushScreen } from './features/game/WordRushScreen'
import { WordRushResults } from './features/game/WordRushResults'
import { LibraryScreen } from './features/game/LibraryScreen'
import { LibraryResults } from './features/game/LibraryResults'
import { AuthScreen } from './features/auth/AuthScreen'
import { useAuthStore } from './store/authStore'

function App() {
  // Only the status is read here, so score updates never re-render the app.
  const status = useGameStore((state) => state.status)
  const inRun = status === 'playing' || status === 'paused'
  // Which mode's screens to show (specs 0002, 0005). Only read during a run or on game over.
  // An explicit four way switch, so a typing mode never mounts a canvas (spec 0006, AC-10).
  const mode = useGameStore((state) => state.mode)
  const authOpen = useAuthStore((state) => state.authOpen)

  return (
    <main className="h-full bg-canvas font-sans text-ink">
      {/* The sign in screen (spec 0009) covers the dashboard, which stays mounted
          (inert underneath) so closing it shows the same view again. */}
      {status === 'menu' && (
        <div className="h-full" inert={authOpen}>
          <DashboardShell />
        </div>
      )}
      {status === 'menu' && authOpen && <AuthScreen />}
      {inRun && mode === 'word' && <WordRushScreen />}
      {inRun && mode === 'library' && <LibraryScreen />}
      {inRun && (mode === 'classic' || mode === 'syntax') && (
        // The run fills the whole viewport. The game world is drawn at SCALE
        // (constants/game.ts), so it reads well on a large screen.
        <div className="relative h-full">
          {mode === 'classic' && <GameCanvas />}
          {mode === 'classic' && <Hud />}
          {mode === 'syntax' && <SyntaxRushCanvas />}
          {mode === 'syntax' && <SyntaxRushHud />}
        </div>
      )}
      {status === 'gameover' && mode === 'classic' && <GameOverScreen />}
      {status === 'gameover' && mode === 'syntax' && <SyntaxRushGameOver />}
      {status === 'gameover' && mode === 'word' && <WordRushResults />}
      {status === 'gameover' && mode === 'library' && <LibraryResults />}
    </main>
  )
}

export default App
