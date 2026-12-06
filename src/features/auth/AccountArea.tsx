import { useEffect, useId, useRef, useState } from 'react'
import { LogoutIcon, UserIcon } from '../../components/icons'
import { useAuthStore } from '../../store/authStore'

/**
 * Who is signed in (spec 0009, AC-7): desktop sidebar above the trophy card,
 * mobile top bar on the right. Signed out it offers Sign in; signed in it
 * shows the name and a small menu with Log out. Nothing at all when accounts
 * are off; a placeholder of the same size while Supabase loads (AC-2).
 */
export function AccountArea({ placement }: { placement: 'sidebar' | 'topbar' }) {
  const status = useAuthStore((state) => state.status)
  const openAuth = useAuthStore((state) => state.openAuth)
  const sidebar = placement === 'sidebar'

  if (status === 'disabled') return null

  if (status === 'loading' || status === 'unavailable') {
    return (
      <div
        aria-hidden
        className={sidebar ? 'h-14 rounded-2xl border border-line bg-surface/50' : 'size-10 rounded-full border border-line bg-surface/50'}
      />
    )
  }

  if (status === 'signedOut') {
    return (
      <button
        type="button"
        onClick={openAuth}
        className={`flex cursor-pointer items-center justify-center gap-2 font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink motion-reduce:transition-none ${
          sidebar
            ? 'h-14 w-full rounded-2xl border border-accent/60 bg-accent-strong/15 text-ink hover:bg-accent-strong/30'
            : 'h-10 rounded-full bg-accent-strong px-4 text-sm text-white hover:bg-accent'
        }`}
      >
        <UserIcon className={sidebar ? 'size-5' : 'size-4'} />
        Sign in
      </button>
    )
  }

  return <AccountMenu sidebar={sidebar} />
}

function AccountMenu({ sidebar }: { sidebar: boolean }) {
  const name = useAuthStore((state) => state.name)
  const email = useAuthStore((state) => state.email)
  const signOut = useAuthStore((state) => state.signOut)
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const menuId = useId()
  const shown = name ?? '...'

  // Closes on a click outside or Esc.
  useEffect(() => {
    if (!open) return
    const onDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`Account: ${shown}`}
        className={`flex cursor-pointer items-center gap-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink motion-reduce:transition-none ${
          sidebar ? 'h-14 w-full rounded-2xl border border-line bg-surface/70 px-3 hover:bg-surface' : 'rounded-full'
        }`}
      >
        <Avatar name={name} />
        {sidebar && (
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold text-ink">{shown}</span>
            <span className="block text-xs text-muted">Signed in</span>
          </span>
        )}
      </button>
      {open && (
        <div
          id={menuId}
          className={`absolute z-40 w-60 rounded-2xl border border-line bg-surface p-2 shadow-xl shadow-canvas/60 ${
            sidebar ? 'bottom-full left-0 mb-2' : 'top-full right-0 mt-2'
          }`}
        >
          <div className="px-3 py-2">
            <p className="truncate font-semibold text-ink">{shown}</p>
            {email && <p className="truncate text-sm text-muted">{email}</p>}
          </div>
          <button
            type="button"
            onClick={() => {
              setOpen(false)
              void signOut()
            }}
            className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-left font-medium text-ink transition-colors hover:bg-canvas/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            <LogoutIcon className="size-5 text-muted" />
            Log out
          </button>
        </div>
      )}
    </div>
  )
}

/** The first letter of the name in a blue circle. */
function Avatar({ name }: { name: string | null }) {
  return (
    <span
      aria-hidden
      className="grid size-10 shrink-0 place-items-center rounded-full bg-linear-to-b from-accent to-accent-strong text-base font-bold text-white uppercase"
    >
      {name ? name.trim().charAt(0) : ''}
    </span>
  )
}
