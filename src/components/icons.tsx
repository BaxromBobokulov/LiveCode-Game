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

/** Sign in screen: the Name field (spec 0009). */
export function UserIcon({ className = 'size-5' }: IconProps) {
  return (
    <svg {...svgProps} className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 20.5a7.5 7.5 0 0 1 15 0" />
    </svg>
  )
}

/** Sign in screen: the Email field (spec 0009). */
export function MailIcon({ className = 'size-5' }: IconProps) {
  return (
    <svg {...svgProps} className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <path d="m4 7 8 6 8-6" strokeLinecap="round" />
    </svg>
  )
}

/** Account menu: Log out (spec 0009). */
export function LogoutIcon({ className = 'size-5' }: IconProps) {
  return (
    <svg
      {...svgProps}
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10" />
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

export function SpeakerIcon({ className = 'size-5' }: IconProps) {
  return (
    <svg {...strokeProps} className={className}>
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4v-5Z" fill="currentColor" />
      <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
    </svg>
  )
}

export function SpeakerOffIcon({ className = 'size-5' }: IconProps) {
  return (
    <svg {...strokeProps} className={className}>
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4v-5Z" fill="currentColor" />
      <path d="m16 9.5 5 5M21 9.5l-5 5" />
    </svg>
  )
}

export function ExternalLinkIcon({ className = 'size-5' }: IconProps) {
  return (
    <svg {...strokeProps} className={className}>
      <path d="M14 4.5h5.5V10M19.5 4.5 11 13M17 14v4.5a1 1 0 0 1-1 1H5.5a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1H10" />
    </svg>
  )
}

export function RocketIcon({ className = 'size-5' }: IconProps) {
  return (
    <svg {...svgProps} className={className}>
      {/* body with a window */}
      <path d="M20.5 3.5c-4.6-.4-8.6 1.5-11.2 5.4L7 12.3l4.7 4.7 3.4-2.3c3.9-2.6 5.8-6.6 5.4-11.2ZM15.2 7.3a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Z" />
      {/* fins */}
      <path d="M8.4 9.6 5 9.3 2.8 11.5l3.6 1.3 2-3.2ZM14.4 15.6l.3 3.4-2.2 2.2-1.3-3.6 3.2-2Z" />
      {/* flame */}
      <path d="M6.2 15.2a2.4 2.4 0 0 1 2.6 2.6c-.3 1.7-2.4 2.4-4.8 2.2-.2-2.4.5-4.5 2.2-4.8Z" />
    </svg>
  )
}

export function TrashIcon({ className = 'size-5' }: IconProps) {
  return (
    <svg {...svgProps} className={className}>
      <path d="M9.5 2.5h5a1 1 0 0 1 1 1V5H20a1 1 0 1 1 0 2H4a1 1 0 0 1 0-2h4.5V3.5a1 1 0 0 1 1-1ZM5.5 8.5h13l-.9 11.1a2 2 0 0 1-2 1.9H8.4a2 2 0 0 1-2-1.9l-.9-11.1Zm4 2.5v7.5h1.6V11H9.5Zm3.4 0v7.5h1.6V11h-1.6Z" />
    </svg>
  )
}

/** An open book (Library, spec 0006). */
export function BookIcon({ className = 'size-5' }: IconProps) {
  return (
    <svg {...strokeProps} className={className}>
      <path d="M12 6.5C10.3 5.2 8 4.5 4.5 4.5A1.5 1.5 0 0 0 3 6v11a1.5 1.5 0 0 0 1.5 1.5c3.5 0 5.8.7 7.5 2 1.7-1.3 4-2 7.5-2A1.5 1.5 0 0 0 21 17V6a1.5 1.5 0 0 0-1.5-1.5c-3.5 0-5.8.7-7.5 2Z" />
      <path d="M12 6.5v14" />
    </svg>
  )
}

/** A closed padlock (a badge not earned yet). */
export function LockIcon({ className = 'size-5' }: IconProps) {
  return (
    <svg {...strokeProps} className={className}>
      <rect x="5" y="10.5" width="14" height="10" rx="2" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
    </svg>
  )
}

export function CheckCircleIcon({ className = 'size-5' }: IconProps) {
  return (
    <svg {...svgProps} className={className}>
      <path d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20Zm4.3 6.3-5.6 5.6-2.9-2.9-1.5 1.5 4.4 4.4 7.1-7.1-1.5-1.5Z" />
    </svg>
  )
}
