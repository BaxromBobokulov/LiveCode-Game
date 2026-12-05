import type { BadgeColor } from '../constants/books'
import { BookIcon, LockIcon } from './icons'

// A book's badge as a round tile (spec 0006, AC-19). Earned: a ring and a book
// in the book's color. Not earned: a dashed ring, dimmed, with a lock.
// Used in Settings, on the Library book covers and on the results screen.

/** Full class names per color, so Tailwind sees each one. */
const COLOR: Record<BadgeColor, { ring: string; text: string }> = {
  accent: { ring: 'ring-accent', text: 'text-accent' },
  gold: { ring: 'ring-gold', text: 'text-gold' },
  violet: { ring: 'ring-violet', text: 'text-violet' },
  teal: { ring: 'ring-teal', text: 'text-teal' },
  success: { ring: 'ring-success', text: 'text-success' },
}

const SIZE = {
  sm: { tile: 'size-10', icon: 'size-5' },
  md: { tile: 'size-16', icon: 'size-8' },
  lg: { tile: 'size-24', icon: 'size-12' },
}

export function BookMedallion({ color, earned, size = 'md' }: { color: BadgeColor; earned: boolean; size?: keyof typeof SIZE }) {
  const { tile, icon } = SIZE[size]
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center rounded-full bg-canvas/80 ${tile} ${
        // A ring is a box shadow and cannot be dashed, so the not earned look uses a dashed outline.
        earned ? `ring-2 ${COLOR[color].ring} ${COLOR[color].text}` : 'text-muted opacity-50 outline-2 outline-line outline-dashed'
      }`}
    >
      {earned ? <BookIcon className={icon} /> : <LockIcon className={icon} />}
    </span>
  )
}
