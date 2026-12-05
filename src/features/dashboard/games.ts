import bugObstacle from '../../assets/bug-obstacle.webp'
import classicRunnerHero from '../../assets/game/classic-runner-hero.webp'
import libraryHero from '../../assets/game/library-hero.webp'
import syntaxRushHero from '../../assets/game/syntax-rush-hero.webp'
import wordRushHero from '../../assets/game/word-rush-hero.webp'
import startMascot from '../../assets/start-mascot.webp'

/**
 * Every game on the dashboard, built or not (spec 0004, AC-13). The hero
 * carousel, the Home cards and the Games page all render from this list, in
 * this order. To add a game: add an entry here, then its start action in
 * useGameLaunch.ts once it is built.
 */
export type GameId = 'classic' | 'syntax' | 'word-rush' | 'library'

export type GameInfo = {
  id: GameId
  title: string
  /** Small chip above the title in the hero. */
  category: string
  /** One line under the title, on the hero and the cards. */
  tagline: string
  /** Image shown on the hero slide. Not drawn when `background` is set. */
  art: string
  /**
   * Optional full bleed picture behind the hero slide, under a dark overlay
   * so the text stays readable. It replaces `art` on the hero, since the
   * picture carries its own mascot. Slides without one keep the plain gradient.
   * 1796 px wide WebP, about 2x the hero's widest on screen size (~960 CSS px).
   */
  background?: string
  /**
   * 'strong' darkens more of the hero behind the text, for a picture that is
   * bright where the tagline runs (Library's open book). Default: the AC-24 overlay.
   */
  backgroundScrim?: 'strong'
  /** False means the game shows a Coming Soon state and cannot be started. */
  built: boolean
  /** True means the Syntax Rush keyboard gate (spec 0002, AC-2) applies. */
  needsKeyboard: boolean
}

export const GAMES: readonly GameInfo[] = [
  // First on the dashboard (2026-12-05). Opens the Library view instead of
  // starting a run (spec 0006, AC-3, AC-4).
  {
    id: 'library',
    title: 'Library',
    category: 'Typing Games',
    tagline: 'Type your way through classic books, one chapter at a time.',
    art: startMascot,
    background: libraryHero,
    backgroundScrim: 'strong',
    built: true,
    needsKeyboard: true,
  },
  {
    id: 'classic',
    title: 'Classic Runner',
    category: 'Runner',
    tagline: 'Jump the bugs and keep the mascot running!',
    art: startMascot,
    background: classicRunnerHero,
    built: true,
    needsKeyboard: false,
  },
  {
    id: 'syntax',
    title: 'Syntax Rush',
    category: 'Typing Games',
    tagline: 'Type the letter on each bug before it reaches you!',
    art: bugObstacle,
    background: syntaxRushHero,
    built: true,
    needsKeyboard: true,
  },
  {
    id: 'word-rush',
    title: 'Word Rush',
    category: 'Typing Games',
    tagline: 'Type the whole passage. No timer, no lives, just you and the keys.',
    art: startMascot,
    background: wordRushHero,
    built: true,
    needsKeyboard: true,
  },
]

/**
 * What pressing a game's button does (spec 0004, AC-10 and AC-14):
 * ready starts it, gated means the keyboard gate blocks it on this device,
 * soon means it is not built yet. Not built wins over the gate.
 */
export type LaunchState = 'ready' | 'gated' | 'soon'

export function launchStateFor(game: GameInfo, canPlayKeyboardGames: boolean): LaunchState {
  if (!game.built) return 'soon'
  if (game.needsKeyboard && !canPlayKeyboardGames) return 'gated'
  return 'ready'
}
