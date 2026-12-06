import type { ComponentType } from 'react'
import logo from '../../assets/livecode-logo.webp'
import { Button } from '../../components/Button'
import {
  ArrowLeftIcon,
  BoltIcon,
  ExternalLinkIcon,
  GamepadIcon,
  PlayIcon,
  RocketIcon,
  StarIcon,
  TrophyIcon,
} from '../../components/icons'
import aboutHero from '../../assets/game/about-hero.webp'
import missionArt from '../../assets/game/about-mission.webp'

type Feature = {
  title: string
  text: string
  Icon: ComponentType<{ className?: string }>
  /** Classes for the round icon tile, all from the theme tokens. */
  tint: string
}

const FEATURES: Feature[] = [
  {
    title: 'Fun Game Modes',
    text: 'Enjoy different typing games and challenges.',
    Icon: GamepadIcon,
    tint: 'bg-accent/15 text-accent ring-accent/30',
  },
  {
    title: 'Improve Your Skills',
    text: 'Type faster and more accurately.',
    Icon: BoltIcon,
    tint: 'bg-gold/15 text-gold ring-gold/30',
  },
  {
    title: 'Track Your Progress',
    text: 'See your stats and reach new heights.',
    Icon: TrophyIcon,
    tint: 'bg-violet/15 text-violet ring-violet/30',
  },
  {
    title: 'Play Anytime',
    text: 'No downloads. Just open and play!',
    Icon: RocketIcon,
    tint: 'bg-teal/15 text-teal ring-teal/30',
  },
]

const LINKS = [
  { href: 'https://livecode.uz', label: 'livecode.uz' },
  { href: 'https://t.me/livecode_uz', label: 'Telegram @livecode_uz' },
  { href: 'https://t.me/baxromblogs', label: 'Telegram @baxromblogs' },
]

/**
 * About: a hero card, the four features, the mission, then links and the
 * credit line. Static except for the two buttons, which both go to Home.
 */
export function AboutView({ onGoHome }: { onGoHome: () => void }) {
  return (
    <section aria-labelledby="about-heading" className="flex flex-col gap-10">
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={onGoHome}
          aria-label="Back to Home"
          className="grid size-12 shrink-0 cursor-pointer place-items-center rounded-full border border-line text-ink transition-colors hover:border-accent hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink motion-reduce:transition-none"
        >
          <ArrowLeftIcon className="size-5" />
        </button>
        <h2 id="about-heading" className="text-3xl font-extrabold text-ink">
          About
        </h2>
      </div>

      {/* Hero: the picture fills the card; the gradient keeps the text side dark, like the Home hero. */}
      <div className="relative overflow-hidden rounded-3xl border border-line bg-surface p-6 sm:p-10">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <img src={aboutHero} alt="" className="size-full object-cover object-[75%_center]" />
          <div className="absolute inset-0 bg-linear-to-r from-canvas/95 from-10% via-canvas/70 via-45% to-transparent to-75%" />
          {/* Narrow screens: the text runs over the mascot, so dim the whole picture. */}
          <div className="absolute inset-0 bg-canvas/70 sm:hidden" />
        </div>

        <div className="relative sm:max-w-[58%]">
          <p className="inline-flex items-center gap-2 rounded-full border border-line bg-canvas/50 px-3.5 py-1.5 text-sm text-ink">
            <img src={logo} alt="LiveCode" width={600} height={207} className="h-7 w-auto" />
            Games
          </p>
          <h3 className="mt-5 text-4xl leading-tight font-extrabold text-ink sm:text-5xl">
            Learn. <span className="text-accent">Play</span>. Improve.
          </h3>
          <p className="mt-4 max-w-xl leading-relaxed text-ink/85">
            LiveCode Games is a typing games platform from LiveCode, made for quick, fun breaks that sharpen your
            keyboard skills. Our goal is to become the biggest typing games platform, with many different game modes to
            choose from.
          </p>
          <div className="mt-7 sm:w-56">
            <Button onClick={onGoHome}>
              <PlayIcon className="size-5" />
              Start Playing
            </Button>
          </div>
        </div>
      </div>

      <section aria-labelledby="features-heading">
        <h3 id="features-heading" className="flex items-center gap-3 text-2xl font-bold text-ink">
          <StarIcon className="size-7 text-gold" />
          Our Features
        </h3>
        <p className="mt-1 text-sm text-muted">A variety of game modes to keep you entertained and help you learn.</p>

        <ul className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {FEATURES.map(({ title, text, Icon, tint }) => (
            <li key={title} className="flex items-start gap-4 rounded-2xl border border-line bg-surface/70 p-5">
              <span className={`grid size-14 shrink-0 place-items-center rounded-full ring-1 ${tint}`}>
                <Icon className="size-7" />
              </span>
              <div className="min-w-0">
                <p className="font-semibold text-ink">{title}</p>
                <p className="mt-1 text-sm text-muted">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section
        aria-labelledby="mission-heading"
        className="relative flex flex-col gap-5 overflow-hidden rounded-3xl border border-line bg-surface/70 p-6 sm:flex-row sm:items-center sm:gap-8 sm:p-8"
      >
        <div aria-hidden className="pointer-events-none absolute -right-20 -bottom-24 size-72 rounded-full bg-accent-strong/15 blur-3xl" />
        <img src={missionArt} alt="" className="relative h-auto w-24 shrink-0 sm:w-26" />
        <div className="relative">
          <h3 id="mission-heading" className="text-2xl font-bold text-ink">
            Our Mission
          </h3>
          <p className="mt-2 max-w-2xl leading-relaxed text-muted">
            To make typing practice fun and engaging through quick, playful games, helping everyone build faster, more
            accurate keyboard skills one game at a time.
          </p>
        </div>
      </section>

      <footer className="flex flex-col items-center gap-4 border-t border-line pt-6 text-center">
        <ul className="flex flex-wrap justify-center gap-2">
          {LINKS.map((link) => (
            <li key={link.href}>
              <a
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink motion-reduce:transition-none"
              >
                {link.label}
                <ExternalLinkIcon className="size-4 text-muted" />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            </li>
          ))}
        </ul>
        <p className="text-sm text-muted">Built with care by the LiveCode team.</p>
      </footer>
    </section>
  )
}
