import {
  useEffect,
  useId,
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import background from '../../assets/auth-background.webp'
import logo from '../../assets/livecode-logo.webp'
import mascot from '../../assets/start-mascot.webp'
import { ArrowLeftIcon, MailIcon, PlayIcon, UserIcon } from '../../components/icons'
import {
  AUTH_ERROR_MESSAGES,
  CODE_LENGTH,
  NAME_MAX,
  RESEND_SECONDS,
  codeDigits,
  isEmailLike,
  maskEmail,
  nameError,
  normalizeEmail,
} from '../../lib/authHelpers'
import { useAuthStore } from '../../store/authStore'

/**
 * Sign in with an emailed code (spec 0009, AC-3 to AC-6, AC-22). Shown over the
 * still mounted dashboard while `authOpen` is true; closing it reveals the
 * same view. Two steps: email (name + email), then the 6 digit code.
 */
export function AuthScreen() {
  const closeAuth = useAuthStore((state) => state.closeAuth)
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const titleId = useId()

  // Esc leaves from either step (AC-22).
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') closeAuth()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [closeAuth])

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-canvas"
    >
      <Backdrop />
      <div className="relative flex min-h-full items-center justify-center px-4 pt-28 pb-10">
        <div className="relative w-full max-w-md rounded-4xl border border-accent/60 bg-canvas/85 px-6 pt-24 pb-8 text-center shadow-[0_0_60px_-8px_rgb(59_130_246/0.6)] backdrop-blur-sm sm:px-10">
          {/* <Mascot /> */}
          <button
            type="button"
            onClick={() => (step === 'code' ? setStep('email') : closeAuth())}
            className="absolute top-5 left-5 flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-sm font-medium text-muted transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            <ArrowLeftIcon className="size-4" />
            Back
          </button>
          <Wordmark />
          {step === 'email' ? (
            <EmailStep
              titleId={titleId}
              name={name}
              email={email}
              onName={setName}
              onEmail={setEmail}
              onSent={(normalized) => {
                setEmail(normalized)
                setStep('code')
              }}
            />
          ) : (
            <CodeStep titleId={titleId} name={name} email={email} />
          )}
        </div>
      </div>
    </div>
  )
}

function EmailStep(props: {
  titleId: string
  name: string
  email: string
  onName: (value: string) => void
  onEmail: (value: string) => void
  onSent: (normalizedEmail: string) => void
}) {
  const { titleId, name, email, onName, onEmail, onSent } = props
  const sendCode = useAuthStore((state) => state.sendCode)
  const [nameIssue, setNameIssue] = useState<string | null>(null)
  const [emailIssue, setEmailIssue] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    const normalized = normalizeEmail(email)
    const badName = nameError(name)
    const badEmail = isEmailLike(normalized) ? null : 'Enter a valid email address.'
    setNameIssue(badName)
    setEmailIssue(badEmail)
    setError(null)
    if (badName || badEmail) return
    setBusy(true)
    const result = await sendCode(name, normalized)
    setBusy(false)
    if (result === 'sent' || result === 'skipped') onSent(normalized)
    else setError(AUTH_ERROR_MESSAGES[result])
  }

  return (
    <form onSubmit={submit} noValidate className="mt-6 flex flex-col gap-4">
      <h2 id={titleId} className="text-xl font-semibold text-ink">
        Welcome to LiveCode
      </h2>
      <Field
        icon={<UserIcon />}
        label="Name"
        hint="Only used the first time you sign in."
        issue={nameIssue}
        input={{
          type: 'text',
          value: name,
          onChange: (e) => onName(e.target.value),
          autoComplete: 'name',
          maxLength: NAME_MAX + 8,
          autoFocus: true,
          placeholder: 'Your name',
        }}
      />
      <Field
        icon={<MailIcon />}
        label="Email"
        issue={emailIssue}
        input={{
          type: 'email',
          value: email,
          onChange: (e) => onEmail(e.target.value),
          autoComplete: 'email',
          inputMode: 'email',
          placeholder: 'Email',
        }}
      />
      <p role="alert" className="min-h-5 text-sm text-danger">
        {error}
      </p>
      <PrimaryButton disabled={busy}>
        <PlayIcon className="size-5" />
        {busy ? 'Sending...' : 'Continue'}
      </PrimaryButton>
      <p className="mt-2 flex items-center gap-3 text-sm text-muted">
        <span aria-hidden className="h-px flex-1 bg-line" />
        No password. Sign in with your email.
        <span aria-hidden className="h-px flex-1 bg-line" />
      </p>
    </form>
  )
}

function CodeStep({ titleId, name, email }: { titleId: string; name: string; email: string }) {
  const sendCode = useAuthStore((state) => state.sendCode)
  const verifyCode = useAuthStore((state) => state.verifyCode)
  const lastSentAt = useAuthStore((state) => state.lastSent?.at ?? 0)
  const [digits, setDigits] = useState<string[]>(() => Array(CODE_LENGTH).fill(''))
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const boxes = useRef<(HTMLInputElement | null)[]>([])

  // The resend countdown (AC-5), from the last successful send.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  const secondsLeft = Math.max(0, Math.ceil((lastSentAt + RESEND_SECONDS * 1000 - now) / 1000))

  useEffect(() => {
    boxes.current[0]?.focus()
  }, [])

  const focusBox = (index: number) => boxes.current[Math.max(0, Math.min(CODE_LENGTH - 1, index))]?.focus()

  const verify = async (code: string) => {
    if (busy || code.length !== CODE_LENGTH) return
    setBusy(true)
    setError(null)
    const result = await verifyCode(name, email, code)
    setBusy(false)
    if (result === 'ok') return
    setError(AUTH_ERROR_MESSAGES[result])
    if (result === 'wrongCode') {
      setDigits(Array(CODE_LENGTH).fill(''))
      focusBox(0)
    }
  }

  /** Puts digits in from `start`; a full code fills every box. Verifies once all six are in (AC-4). */
  const place = (start: number, typed: string) => {
    const incoming = codeDigits(typed)
    if (!incoming) return
    const from = incoming.length === CODE_LENGTH ? 0 : start
    const next = [...digits]
    for (let i = 0; i < incoming.length && from + i < CODE_LENGTH; i++) next[from + i] = incoming[i]
    setDigits(next)
    focusBox(from + incoming.length)
    const code = next.join('')
    if (code.length === CODE_LENGTH) void verify(code)
  }

  const onKeyDown = (index: number, event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Backspace' && !digits[index] && index > 0) {
      event.preventDefault()
      const next = [...digits]
      next[index - 1] = ''
      setDigits(next)
      focusBox(index - 1)
    } else if (event.key === 'ArrowLeft') focusBox(index - 1)
    else if (event.key === 'ArrowRight') focusBox(index + 1)
  }

  const onPaste = (index: number, event: ClipboardEvent<HTMLInputElement>) => {
    event.preventDefault()
    place(index, event.clipboardData.getData('text'))
  }

  const resend = async () => {
    if (secondsLeft > 0 || busy) return
    setError(null)
    const result = await sendCode(name, email, { resend: true })
    if (result !== 'sent' && result !== 'skipped') setError(AUTH_ERROR_MESSAGES[result])
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        void verify(digits.join(''))
      }}
      className="mt-6 flex flex-col gap-4"
    >
      <h2 id={titleId} className="text-xl font-semibold text-ink sm:text-2xl">
        We sent a code to your email
      </h2>
      <p className="-mt-2 text-accent/90">{maskEmail(email)}</p>
      <fieldset className="mt-2">
        <legend className="sr-only">6 digit code</legend>
        {/* Six equal columns that shrink with the card, so all boxes fit at 360 px wide. */}
        <div className="mx-auto grid max-w-sm grid-cols-6 gap-2 sm:gap-3">
          {digits.map((digit, index) => (
            <input
              key={index}
              ref={(el) => {
                boxes.current[index] = el
              }}
              value={digit}
              onChange={(e) => {
                const value = codeDigits(e.target.value)
                if (value) place(index, value.length > 1 ? value : value.slice(-1))
                else {
                  const next = [...digits]
                  next[index] = ''
                  setDigits(next)
                }
              }}
              onKeyDown={(e) => onKeyDown(index, e)}
              onPaste={(e) => onPaste(index, e)}
              onFocus={(e) => e.target.select()}
              inputMode="numeric"
              autoComplete={index === 0 ? 'one-time-code' : 'off'}
              aria-label={`Digit ${index + 1} of ${CODE_LENGTH}`}
              disabled={busy}
              className="aspect-square w-full min-w-0 rounded-xl border-2 border-line bg-canvas/70 text-center text-2xl font-bold text-ink caret-accent transition-[border-color,box-shadow] outline-none focus:border-accent focus:shadow-[0_0_18px_rgb(59_130_246/0.65)] disabled:opacity-60"
            />
          ))}
        </div>
      </fieldset>
      <p role="alert" className="min-h-5 text-sm text-danger">
        {error}
      </p>
      <PrimaryButton disabled={busy || digits.join('').length !== CODE_LENGTH}>{busy ? 'Checking...' : 'Verify'}</PrimaryButton>
      <button
        type="button"
        onClick={() => void resend()}
        disabled={secondsLeft > 0}
        className="mx-auto cursor-pointer rounded text-sm font-medium text-muted underline decoration-muted/50 underline-offset-4 transition-colors hover:text-ink disabled:cursor-default disabled:no-underline disabled:hover:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
      >
        {secondsLeft > 0 ? `Resend code in ${secondsLeft}s` : 'Resend code'}
      </button>
    </form>
  )
}

function Field(props: {
  icon: ReactNode
  label: string
  hint?: string
  issue: string | null
  input: InputHTMLAttributes<HTMLInputElement>
}) {
  const { icon, label, hint, issue, input } = props
  const id = useId()
  const noteId = `${id}-note`
  return (
    <div className="text-left">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <div className="relative">
        <span aria-hidden className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted">
          {icon}
        </span>
        <input
          id={id}
          {...input}
          aria-invalid={issue ? true : undefined}
          aria-describedby={issue || hint ? noteId : undefined}
          className={`h-14 w-full rounded-2xl border bg-canvas/60 pr-4 pl-12 text-base text-ink placeholder:text-muted/80 transition-[border-color,box-shadow] outline-none focus:border-accent focus:shadow-[0_0_16px_rgb(59_130_246/0.45)] ${
            issue ? 'border-danger' : 'border-line'
          }`}
        />
      </div>
      {(issue || hint) && (
        <p id={noteId} className={`mt-1.5 pl-1 text-xs ${issue ? 'text-danger' : 'text-muted'}`}>
          {issue ?? hint}
        </p>
      )}
    </div>
  )
}

function PrimaryButton({ disabled, children }: { disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="submit"
      disabled={disabled}
      className="inline-flex h-14 w-full cursor-pointer items-center justify-center gap-2.5 rounded-full bg-linear-to-b from-accent to-accent-strong text-lg font-bold text-white shadow-[0_8px_30px_-6px_rgb(59_130_246/0.7)] transition-[filter,transform] hover:brightness-110 active:scale-[0.98] disabled:cursor-default disabled:opacity-60 disabled:hover:brightness-100 disabled:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink motion-reduce:transition-none"
    >
      {children}
    </button>
  )
}

/** The mascot sitting on the card's top edge, with a soft glow behind it. */
function Mascot() {
  return (
    <div aria-hidden className="pointer-events-none absolute -top-24 left-1/2 w-44 -translate-x-1/2">
      <div className="absolute inset-x-4 top-6 bottom-2 rounded-full bg-accent/35 blur-2xl" />
      <img src={mascot} alt="" className="relative h-auto w-full drop-shadow-[0_8px_20px_rgb(10_17_40/0.6)]" />
    </div>
  )
}

/** The LiveCode logo (wordmark with its gold swoosh), centered on the card. */
function Wordmark() {
  return <img src={logo} alt="LiveCode" width={600} height={207} className="mx-auto h-auto w-56 sm:w-60" />
}

/**
 * Navy night sky picture (stars, code marks, clouds at the bottom) filling the
 * screen behind the card. Anchored to the bottom so the clouds stay in view
 * when a tall phone screen crops the sides. Decorative only; `bg-canvas` on
 * the dialog shows until it loads.
 */
function Backdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden">
      <img src={background} alt="" className="size-full object-cover object-bottom" />
    </div>
  )
}
