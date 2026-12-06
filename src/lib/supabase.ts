// The Supabase client (spec 0009). This is the only file that imports
// @supabase/supabase-js, the same rule analytics.ts follows for PostHog.
// The library loads as its own chunk after the first screen, and nothing here
// ever throws: with no env vars, offline or blocked, getSupabase() gives null.

import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * Where Supabase keeps the session in localStorage. Fixed, so the app can see
 * a saved session (and clear it on an offline log out) without loading the chunk.
 */
export const SUPABASE_STORAGE_KEY = 'sb-livecode-game-auth'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

/** False when either env var is unset: accounts are off and the chunk is never downloaded (AC-1). */
export const accountsEnabled = Boolean(url && key)

let client: Promise<SupabaseClient | null> | null = null

/**
 * The ready client, or null when accounts are off or the chunk failed to
 * load. After a failed load the next call tries again.
 */
export function getSupabase(): Promise<SupabaseClient | null> {
  if (!accountsEnabled || typeof window === 'undefined') return Promise.resolve(null)
  if (!client) {
    client = import('@supabase/supabase-js')
      .then(({ createClient }) =>
        createClient(url!, key!, {
          auth: {
            storageKey: SUPABASE_STORAGE_KEY,
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: false,
          },
        }),
      )
      .catch(() => {
        client = null
        return null
      })
  }
  return client
}
