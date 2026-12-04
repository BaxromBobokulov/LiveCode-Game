import { createContext } from 'react'

/** The dashboard's pages. Library is a page but not a nav item (spec 0006, AC-5). */
export type View = 'home' | 'games' | 'stats' | 'settings' | 'about' | 'library'

/**
 * Lets a game button deep inside the dashboard open another view (spec 0006,
 * AC-4). Provided by DashboardShell; null outside it.
 */
export const DashboardNavContext = createContext<{ openView: (view: View) => void } | null>(null)
