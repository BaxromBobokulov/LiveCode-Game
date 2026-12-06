// Pure helpers for the sign in screens (spec 0009). No Supabase import, no DOM,
// so every rule here is unit tested in plain Node.

/** Shortest and longest display name, after trimming (AC-3, AC-19). The database checks the same range. */
export const NAME_MIN = 2
export const NAME_MAX = 24

/** Digits in an emailed sign in code (AC-4). */
export const CODE_LENGTH = 6

/** Seconds before the same email can get another code (AC-5). Matches Supabase's per email limit. */
export const RESEND_SECONDS = 60

/** Trimmed and lowercased once; this exact string is used for send, verify and the mask (AC-3). */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

/** A simple shape check (`a@b.c`), on top of the input's own `type="email"`. */
export function isEmailLike(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

/** An error for the Name field, or null when the trimmed name is usable. */
export function nameError(name: string): string | null {
  const length = name.trim().length
  if (length < NAME_MIN) return `Use at least ${NAME_MIN} characters.`
  if (length > NAME_MAX) return `Use at most ${NAME_MAX} characters.`
  return null
}

/**
 * The email shown on the code step (AC-4): the first 2 characters of the
 * local part (or all of it when shorter), then `••••`, then the full domain.
 * `baxrom@gmail.com` → `ba••••@gmail.com`, `a@x.com` → `a••••@x.com`.
 */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf('@')
  if (at < 0) return email
  return `${email.slice(0, Math.min(2, at))}••••${email.slice(at)}`
}

/** Only the digits of a typed or pasted value, at most one code long. */
export function codeDigits(value: string): string {
  return value.replace(/\D/g, '').slice(0, CODE_LENGTH)
}

/** What went wrong with a Supabase Auth call, for the message to show (AC-5). */
export type AuthErrorKind = 'rateLimit' | 'network' | 'wrongCode' | 'other'

/** The fields of a Supabase AuthError this needs. */
export type AuthErrorLike = { status?: number; code?: string; name?: string }

/**
 * Sorts an Auth error (AC-5): 429 or an `over_*` code is a rate limit; a fetch
 * that never got an answer (no status) is the network; `otp_expired` or 403
 * is a wrong or expired code (Supabase answers the same for both).
 */
export function authErrorKind(error: AuthErrorLike | null | undefined): AuthErrorKind {
  if (!error) return 'other'
  if (error.status === 429 || error.code?.startsWith('over_')) return 'rateLimit'
  if (error.name === 'AuthRetryableFetchError' || !error.status) return 'network'
  if (error.code === 'otp_expired' || error.status === 403) return 'wrongCode'
  return 'other'
}

export const AUTH_ERROR_MESSAGES: Record<AuthErrorKind, string> = {
  rateLimit: 'Too many tries. Wait a minute and try again.',
  network: "Can't reach the server. Check your connection.",
  wrongCode: "That code didn't work. Check it or send a new one.",
  other: 'Something went wrong. Try again.',
}

/**
 * True when this verify was the account's first ever sign in (AC-21): the
 * email was confirmed within 10 s of the last sign in. A returning account
 * was confirmed long before.
 */
export function isNewUser(user: { email_confirmed_at?: string | null; last_sign_in_at?: string | null }): boolean {
  if (!user.email_confirmed_at || !user.last_sign_in_at) return false
  const gap = Math.abs(Date.parse(user.last_sign_in_at) - Date.parse(user.email_confirmed_at))
  return Number.isFinite(gap) && gap <= 10_000
}
