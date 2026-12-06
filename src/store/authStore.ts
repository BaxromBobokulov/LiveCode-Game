import { create } from 'zustand'
import { SUPABASE_STORAGE_KEY, accountsEnabled, getSupabase } from '../lib/supabase'
import { flushScoreQueue } from '../lib/scores'
import { removeStoredItem } from '../lib/storage'
import { RESEND_SECONDS, authErrorKind, isNewUser, normalizeEmail, type AuthErrorKind } from '../lib/authHelpers'
import { trackAuthCodeSent, trackAuthSignedIn, trackAuthSignedOut } from '../lib/analytics'

/**
 * Accounts (spec 0009). Kept apart from gameStore: runs live there, the
 * session lives here. gameStore only reads `status` and `userId` when a run ends.
 *
 * disabled: env unset, final. loading: Supabase not ready yet. unavailable:
 * its chunk failed to load (one retry when the browser comes back online).
 */
export type AuthStatus = 'disabled' | 'loading' | 'unavailable' | 'signedOut' | 'signedIn'

export type SendResult = 'sent' | 'skipped' | AuthErrorKind

type AuthStore = {
  status: AuthStatus
  userId: string | null
  email: string | null
  /** The profile name, or null until loaded. */
  name: string | null
  /** The sign in screen is open (it shows over the dashboard). */
  authOpen: boolean
  /** The last code sent, so Back then Continue with the same email does not hit the rate limit (AC-3). */
  lastSent: { email: string; at: number } | null
  openAuth: () => void
  closeAuth: () => void
  /** Sends a code. `skipped`: one went to this email less than a minute ago, go to the code step anyway. */
  sendCode: (name: string, email: string, options?: { resend?: boolean }) => Promise<SendResult>
  /** Checks a code. On a first sign in, also saves `name` to the profile (AC-6). */
  verifyCode: (name: string, email: string, token: string) => Promise<'ok' | AuthErrorKind>
  signOut: () => Promise<void>
  /** Saves a new display name. False when it did not save. */
  rename: (name: string) => Promise<boolean>
}

/** Bumped by every rename, so a profile load that started earlier never overwrites a newer name. */
let renameCount = 0

export const useAuthStore = create<AuthStore>()((set, get) => ({
  status: accountsEnabled ? 'loading' : 'disabled',
  userId: null,
  email: null,
  name: null,
  authOpen: false,
  lastSent: null,

  openAuth: () => {
    if (get().status === 'signedOut') set({ authOpen: true })
  },

  closeAuth: () => set({ authOpen: false }),

  sendCode: async (name, rawEmail, { resend = false } = {}) => {
    const email = normalizeEmail(rawEmail)
    const last = get().lastSent
    if (!resend && last && last.email === email && Date.now() - last.at < RESEND_SECONDS * 1000) return 'skipped'
    const supabase = await getSupabase()
    if (!supabase) return 'network'
    try {
      const { error } = await supabase.auth.signInWithOtp({ email, options: { data: { full_name: name.trim() } } })
      if (error) return authErrorKind(error)
    } catch {
      return 'network'
    }
    set({ lastSent: { email, at: Date.now() } })
    trackAuthCodeSent(resend)
    return 'sent'
  },

  verifyCode: async (name, rawEmail, token) => {
    const supabase = await getSupabase()
    if (!supabase) return 'network'
    try {
      const { data, error } = await supabase.auth.verifyOtp({ email: normalizeEmail(rawEmail), token, type: 'email' })
      if (error || !data.user) return authErrorKind(error)
      const newUser = isNewUser(data.user)
      trackAuthSignedIn(newUser)
      // The profile was made when the code was sent; keep a name edited since then (AC-6).
      if (newUser) void saveName(data.user.id, name)
      set({ authOpen: false, lastSent: null })
      return 'ok'
    } catch {
      return 'network'
    }
  },

  signOut: async () => {
    trackAuthSignedOut()
    const supabase = await getSupabase()
    let cleared = false
    if (supabase) {
      try {
        const { error } = await supabase.auth.signOut({ scope: 'local' })
        cleared = !error
      } catch {
        cleared = false
      }
    }
    // signOut still calls the network; offline it keeps the session. Clear it ourselves (AC-7).
    if (!cleared) removeStoredItem(SUPABASE_STORAGE_KEY)
    set({ status: 'signedOut', userId: null, email: null, name: null })
  },

  rename: async (name) => {
    const userId = get().userId
    return userId ? saveName(userId, name) : false
  },
}))

/** Writes the profile name and shows it. False when it did not save. */
async function saveName(userId: string, rawName: string): Promise<boolean> {
  const name = rawName.trim()
  renameCount += 1
  renamesInFlight += 1
  let saved = false
  try {
    const supabase = await getSupabase()
    if (supabase) {
      // .select().single(): an update RLS blocks matches no row and returns no error; this turns it into one.
      const { data, error } = await supabase.from('profiles').update({ name }).eq('id', userId).select('name').single()
      if (!error && data) {
        saved = true
        if (useAuthStore.getState().userId === userId) useAuthStore.setState({ name: String(data.name) })
      }
    }
  } catch {
    saved = false
  } finally {
    renamesInFlight -= 1
  }
  // A failed save leaves whatever is stored; show that instead of nothing.
  if (!saved && useAuthStore.getState().name === null) void loadProfileName(userId)
  return saved
}

let renamesInFlight = 0

/** Loads the profile name for the signed in user. Any failure shows "Player" (retried on the next load). */
async function loadProfileName(userId: string): Promise<void> {
  const before = renameCount
  let name = 'Player'
  try {
    const supabase = await getSupabase()
    const result = supabase ? await supabase.from('profiles').select('name').eq('id', userId).single() : null
    if (result && !result.error && result.data) name = String(result.data.name)
  } catch {
    // Keep "Player".
  }
  const state = useAuthStore.getState()
  // A rename started or running since this load began wins: it sets the newer name itself.
  if (state.userId === userId && renameCount === before && renamesInFlight === 0) useAuthStore.setState({ name })
}

let started = false

/** Connects to Supabase once, at app startup (main.tsx). Does nothing when accounts are off. */
export function initAuth(): void {
  if (started || !accountsEnabled || typeof window === 'undefined') return
  started = true
  void connect(true)
}

async function connect(retryWhenOnline: boolean): Promise<void> {
  useAuthStore.setState({ status: 'loading' })
  const supabase = await getSupabase()
  if (!supabase) {
    useAuthStore.setState({ status: 'unavailable' })
    if (retryWhenOnline) window.addEventListener('online', () => void connect(false), { once: true })
    return
  }
  supabase.auth.onAuthStateChange((event, session) => {
    // Only set state in here: awaiting a Supabase call inside this callback can hang the auth lock.
    const user = session?.user
    if (!user) {
      if (event === 'INITIAL_SESSION' || event === 'SIGNED_OUT') {
        useAuthStore.setState({ status: 'signedOut', userId: null, email: null, name: null })
      }
      return
    }
    const previous = useAuthStore.getState().userId
    useAuthStore.setState({ status: 'signedIn', userId: user.id, email: user.email ?? null })
    // Supabase repeats SIGNED_IN on tab focus and token refresh; only a new user needs loading.
    if (previous !== user.id) {
      setTimeout(() => {
        void loadProfileName(user.id)
        void flushScoreQueue(user.id)
      }, 0)
    }
  })
}
