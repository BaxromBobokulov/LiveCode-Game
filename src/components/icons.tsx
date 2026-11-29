// Small inline icons. They are decorative: the text next to them (or the
// button's aria-label) carries the meaning, so they are hidden from screen readers.

type IconProps = { className?: string }

const svgProps = {
  viewBox: '0 0 24 24',
  fill: 'currentColor',
  'aria-hidden': true,
} as const

export function PlayIcon({ className = 'size-5' }: IconProps) {
  return (
    <svg {...svgProps} className={className}>
      <path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5Z" />
    </svg>
  )
}

export function PauseIcon({ className = 'size-5' }: IconProps) {
  return (
    <svg {...svgProps} className={className}>
      <rect x="6" y="4.5" width="4" height="15" rx="1.25" />
      <rect x="14" y="4.5" width="4" height="15" rx="1.25" />
    </svg>
  )
}

export function TrophyIcon({ className = 'size-5' }: IconProps) {
  return (
    <svg {...svgProps} className={className}>
      {/* cup */}
      <path d="M7 3h10v6a5 5 0 0 1-10 0V3Z" />
      {/* handles */}
      <path
        d="M7 5H4v1.5A3.5 3.5 0 0 0 7.5 10M17 5h3v1.5A3.5 3.5 0 0 1 16.5 10"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      />
      {/* stem and base */}
      <path d="M11 13.5h2V17h-2zM8 17h8a1 1 0 0 1 1 1v3H7v-3a1 1 0 0 1 1-1Z" />
    </svg>
  )
}

export function ArrowLeftIcon({ className = 'size-5' }: IconProps) {
  return (
    <svg
      {...svgProps}
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M19 12H5M11 6l-6 6 6 6" />
    </svg>
  )
}

export function HeartIcon({ className = 'size-5' }: IconProps) {
  return (
    <svg {...svgProps} className={className}>
      <path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.8 4.5c2.1 0 3.8 1.1 5.2 3 1.4-1.9 3.1-3 5.2-3 3.8 0 5.9 3.9 4.4 7.3C19.5 16.4 12 21 12 21Z" />
    </svg>
  )
}

// --- Dashboard shell (spec 0004) ---

/** Shared props for the stroke style icons below (outlined, like ArrowLeftIcon). */
const strokeProps = {
  ...svgProps,
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2.25,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const

export function HomeIcon({ className = 'size-5' }: IconProps) {
  return (
    <svg {...svgProps} className={className}>
      <path d="M11.3 3.3a1 1 0 0 1 1.4 0l8 7.6a1 1 0 0 1-.7 1.7H19V20a1 1 0 0 1-1 1h-4v-5h-4v5H6a1 1 0 0 1-1-1v-7.4H4a1 1 0 0 1-.7-1.7l8-7.6Z" />
    </svg>
  )
}

export function GamepadIcon({ className = 'size-5' }: IconProps) {
  return (
    <svg {...svgProps} className={className}>
      <path d="M7.5 6h9a5.5 5.5 0 0 1 5.4 6.6l-.8 4a3 3 0 0 1-5.2 1.4L14 16h-4l-1.9 2a3 3 0 0 1-5.2-1.4l-.8-4A5.5 5.5 0 0 1 7.5 6Zm-.5 3.5v1.5H5.5v2H7v1.5h2V13h1.5v-2H9V9.5H7Zm9 1a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 0 0 0-2.5Zm-2.5 1.5a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z" />
    </svg>
  )
}

export function ChartIcon({ className = 'size-5' }: IconProps) {
  return (
    <svg {...svgProps} className={className}>
      <rect x="4" y="12" width="4" height="8" rx="1" />
      <rect x="10" y="4" width="4" height="16" rx="1" />
      <rect x="16" y="9" width="4" height="11" rx="1" />
    </svg>
  )
}

export function GearIcon({ className = 'size-5' }: IconProps) {
  return (
    <svg {...svgProps} className={className}>
      <path d="M10.3 2.5h3.4l.5 2.6a7.5 7.5 0 0 1 1.9 1.1l2.5-.9 1.7 2.9-2 1.8a7.6 7.6 0 0 1 0 2.2l2 1.8-1.7 2.9-2.5-.9a7.5 7.5 0 0 1-1.9 1.1l-.5 2.6h-3.4l-.5-2.6a7.5 7.5 0 0 1-1.9-1.1l-2.5.9-1.7-2.9 2-1.8a7.6 7.6 0 0 1 0-2.2l-2-1.8 1.7-2.9 2.5.9a7.5 7.5 0 0 1 1.9-1.1l.5-2.6ZM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z" />
    </svg>
  )
}

export function InfoIcon({ className = 'size-5' }: IconProps) {
  return (
    <svg {...svgProps} className={className}>
      <path d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20Zm-1.2 8.5V17h2.4v-6.5h-2.4ZM12 6.3a1.45 1.45 0 1 0 0 2.9 1.45 1.45 0 0 0 0-2.9Z" />
    </svg>
  )
}

export function BoltIcon({ className = 'size-5' }: IconProps) {
  return (
    <svg {...svgProps} className={className}>
      <path d="M13.5 2 4.5 13.5H11L9.5 22l10-12.5H13L13.5 2Z" />
    </svg>
  )
}

export function TargetIcon({ className = 'size-5' }: IconProps) {
  return (
    <svg {...strokeProps} className={className}>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="1" fill="currentColor" />
    </svg>
  )
}

export function KeyboardIcon({ className = 'size-5' }: IconProps) {
  return (
    <svg {...svgProps} className={className}>
      <path d="M4 5.5h16A2.5 2.5 0 0 1 22.5 8v8a2.5 2.5 0 0 1-2.5 2.5H4A2.5 2.5 0 0 1 1.5 16V8A2.5 2.5 0 0 1 4 5.5ZM5 9v2h2V9H5Zm4 0v2h2V9H9Zm4 0v2h2V9h-2Zm4 0v2h2V9h-2ZM7 13v2h10v-2H7Z" />
    </svg>
  )
}

export function StarIcon({ className = 'size-5' }: IconProps) {
  return (
    <svg {...svgProps} className={className}>
      <path d="m12 2.8 2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3-4.6-4.4 6.3-.9L12 2.8Z" />
    </svg>
  )
}

export function ChevronLeftIcon({ className = 'size-5' }: IconProps) {
  return (
    <svg {...strokeProps} className={className}>
      <path d="m15 5-7 7 7 7" />
    </svg>
  )
}

export function ChevronRightIcon({ className = 'size-5' }: IconProps) {
  return (
    <svg {...strokeProps} className={className}>
      <path d="m9 5 7 7-7 7" />
    </svg>
  )
}

export function ArrowRightIcon({ className = 'size-5' }: IconProps) {
  return (
    <svg {...strokeProps} className={className}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  )
}
