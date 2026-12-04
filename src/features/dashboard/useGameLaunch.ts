import { useContext } from 'react'
import { trackLibraryBlockedClick, trackSyntaxRushBlockedClick, trackWordRushBlockedClick } from '../../lib/analytics'
import { useGameStore } from '../../store/gameStore'
import { useCanPlaySyntaxRush } from '../game/useCanPlaySyntaxRush'
import { DashboardNavContext } from './DashboardNavContext'
import { launchStateFor, type GameInfo, type LaunchState } from './games'

/**
 * The one place that decides what a game's button does (spec 0004, AC-10,
 * AC-14, AC-15). The hero's Play Now and every game card use it, so the
 * keyboard gate logic lives once. The gate is read live, so a resize across
 * the width limit updates every button at once.
 *
 * Library opens its dashboard view instead of starting a run (spec 0006, AC-4).
 */
export function useGameLaunch(game: GameInfo): { state: LaunchState; launch: () => void } {
  const canPlaySyntax = useCanPlaySyntaxRush()
  const nav = useContext(DashboardNavContext)
  const startGame = useGameStore((state) => state.startGame)
  const startSyntaxGame = useGameStore((state) => state.startSyntaxGame)
  const startWordGame = useGameStore((state) => state.startWordGame)
  const state = launchStateFor(game, canPlaySyntax)

  const launch = () => {
    if (state === 'soon') return
    if (state === 'gated') {
      // Each keyboard game has its own blocked click event (spec 0005, AC-2; spec 0006, AC-4).
      if (game.id === 'word-rush') trackWordRushBlockedClick()
      else if (game.id === 'library') trackLibraryBlockedClick()
      else trackSyntaxRushBlockedClick()
      return
    }
    if (game.id === 'classic') startGame()
    else if (game.id === 'syntax') startSyntaxGame()
    else if (game.id === 'word-rush') startWordGame()
    else if (game.id === 'library') nav?.openView('library')
  }

  return { state, launch }
}
