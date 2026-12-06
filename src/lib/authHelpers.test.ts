import { describe, expect, it } from 'vitest'
import { authErrorKind, codeDigits, isEmailLike, isNewUser, maskEmail, nameError, normalizeEmail } from './authHelpers'

describe('normalizeEmail and isEmailLike (spec 0009, AC-3)', () => {
  it('trims and lowercases once', () => {
    expect(normalizeEmail('  Baxrom@Gmail.COM ')).toBe('baxrom@gmail.com')
  })

  it('accepts a plain address and rejects obvious mistakes', () => {
    expect(isEmailLike('a@b.co')).toBe(true)
    expect(isEmailLike('a@b')).toBe(false)
    expect(isEmailLike('a b@c.d')).toBe(false)
    expect(isEmailLike('')).toBe(false)
  })
})

describe('nameError (AC-3, AC-19)', () => {
  it('needs 2 to 24 characters after trimming', () => {
    expect(nameError(' A ')).not.toBeNull()
    expect(nameError('Al')).toBeNull()
    expect(nameError('x'.repeat(24))).toBeNull()
    expect(nameError('x'.repeat(25))).not.toBeNull()
    expect(nameError('   ')).not.toBeNull()
  })
})

describe('maskEmail (AC-4)', () => {
  it('keeps the first 2 characters and the whole domain', () => {
    expect(maskEmail('baxrom@gmail.com')).toBe('ba••••@gmail.com')
  })

  it('keeps a short local part whole', () => {
    expect(maskEmail('a@x.com')).toBe('a••••@x.com')
  })
})

describe('codeDigits (AC-4)', () => {
  it('keeps only digits, at most six', () => {
    expect(codeDigits(' 12a3-45 678')).toBe('123456')
    expect(codeDigits('abc')).toBe('')
  })
})

describe('authErrorKind (AC-5)', () => {
  it('sorts rate limits, network, wrong code and the rest', () => {
    expect(authErrorKind({ status: 429, code: 'over_email_send_rate_limit' })).toBe('rateLimit')
    expect(authErrorKind({ status: 400, code: 'over_request_rate_limit' })).toBe('rateLimit')
    expect(authErrorKind({ name: 'AuthRetryableFetchError', status: 0 })).toBe('network')
    expect(authErrorKind({ name: 'AuthUnknownError' })).toBe('network')
    expect(authErrorKind({ status: 403, code: 'otp_expired' })).toBe('wrongCode')
    expect(authErrorKind({ status: 400, code: 'otp_expired' })).toBe('wrongCode')
    expect(authErrorKind({ status: 422, code: 'validation_failed' })).toBe('other')
    expect(authErrorKind(null)).toBe('other')
  })
})

describe('isNewUser (AC-21)', () => {
  it('is true when the email was confirmed at this sign in', () => {
    expect(isNewUser({ email_confirmed_at: '2026-12-06T10:00:00Z', last_sign_in_at: '2026-12-06T10:00:01Z' })).toBe(true)
  })

  it('is false for an account confirmed long before', () => {
    expect(isNewUser({ email_confirmed_at: '2026-11-01T10:00:00Z', last_sign_in_at: '2026-12-06T10:00:00Z' })).toBe(false)
    expect(isNewUser({ email_confirmed_at: null, last_sign_in_at: '2026-12-06T10:00:00Z' })).toBe(false)
  })
})
