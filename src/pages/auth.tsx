import { useState, useEffect, useRef } from 'react'
import { APP_NAME } from '../data/seed'
import { useApp } from '../store/app-context'
import { Icon } from '../components/Icon'

const EMAIL_RE = /^\S+@\S+\.\S+$/

function passwordProblem(pw: string): string | null {
  if (pw.length < 8) return 'Password must be at least 8 characters.'
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return 'Password must include a letter and a number.'
  return null
}

function AuthShell({
  title,
  children,
  footer,
}: {
  title: string
  children: React.ReactNode
  footer?: React.ReactNode
}) {
  return (
    <div className="auth-shell">
      <div className="auth-card">
        <div className="auth-brand">
          <span className="brand-mark" aria-hidden="true">
            C
          </span>
          <span className="auth-title">{APP_NAME}</span>
          <span className="auth-sub">Academic workspace</span>
        </div>
        <h1 className="section-title" style={{ marginBottom: 14 }}>
          {title}
        </h1>
        {children}
        {footer}
      </div>
    </div>
  )
}

function ErrorBanner({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <div className="form-error" role="alert">
      <Icon name="alert" size={15} />
      <span>{message}</span>
    </div>
  )
}

function TextField({
  id,
  label,
  type = 'text',
  value,
  onChange,
  error,
  autoComplete,
}: {
  id: string
  label: string
  type?: string
  value: string
  onChange(v: string): void
  error?: string
  autoComplete?: string
}) {
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        type={type}
        className="input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-err` : undefined}
      />
      {error && (
        <p className="field-error" id={`${id}-err`}>
          {error}
        </p>
      )}
    </div>
  )
}

function PasswordField({
  id,
  label,
  value,
  onChange,
  error,
  hint,
  autoComplete,
}: {
  id: string
  label: string
  value: string
  onChange(v: string): void
  error?: string
  hint?: string
  autoComplete?: string
}) {
  const [show, setShow] = useState(false)
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <div className="input-wrap">
        <input
          id={id}
          type={show ? 'text' : 'password'}
          className="input"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-err` : undefined}
        />
        <button
          type="button"
          className="pw-toggle"
          aria-pressed={show}
          aria-label={show ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          onClick={() => setShow(!show)}
        >
          {show ? 'Hide' : 'Show'}
        </button>
      </div>
      {error && (
        <p className="field-error" id={`${id}-err`}>
          {error}
        </p>
      )}
      {hint && !error && <p className="field-hint">{hint}</p>}
    </div>
  )
}

function DemoNote() {
  const { authMode } = useApp()
  if (authMode === 'supabase') {
    return (
      <div className="demo-note">
        <Icon name="check" size={14} />
        <span>
          Secured by Supabase Auth. Passwords are never stored by CampusHub; academic data is
          protected by row-level security.
        </span>
      </div>
    )
  }
  return (
    <div className="demo-note">
      <Icon name="alert" size={14} />
      <span>
        Demo build — accounts live only on this device. Demo login:{' '}
        <code>demo@campushub.app</code> / <code>demo-2026</code>. Connect a real auth backend
        before handling genuine credentials.
      </span>
    </div>
  )
}

export function SignInPage() {
  const { signIn, signUp } = useApp()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({})
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed. Try again.')
    } finally {
      setBusy(false)
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const fe: typeof fieldErrors = {}
    if (!EMAIL_RE.test(email.trim())) fe.email = 'Enter a valid email address.'
    const pw = passwordProblem(password)
    if (pw) fe.password = pw
    setFieldErrors(fe)
    if (Object.keys(fe).length > 0) return
    void run(() => signIn(email, password))
  }

  function demo() {
    void run(async () => {
      try {
        await signIn('demo@campushub.app', 'demo-2026')
      } catch {
        await signUp('Demo Student', 'demo@campushub.app', 'demo-2026')
      }
    })
  }

  return (
    <AuthShell
      title="Sign in"
      footer={
        <>
          <p className="auth-alt">
            <a href="#/forgot-password">Forgot password?</a> · <a href="#/signup">Create account</a>
          </p>
          <DemoNote />
        </>
      }
    >
      <form onSubmit={submit} noValidate>
        <ErrorBanner message={error} />
        <TextField
          id="si-email"
          label="Email"
          type="email"
          value={email}
          onChange={setEmail}
          error={fieldErrors.email}
          autoComplete="email"
        />
        <PasswordField
          id="si-password"
          label="Password"
          value={password}
          onChange={setPassword}
          error={fieldErrors.password}
          autoComplete="current-password"
        />
        <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={busy}>
          {busy ? (
            <>
              <span className="spinner" aria-hidden="true" /> Signing in…
            </>
          ) : (
            'Sign in'
          )}
        </button>
      </form>
      <button
        type="button"
        className="btn"
        style={{ width: '100%', marginTop: 10 }}
        onClick={demo}
        disabled={busy}
      >
        Use demo account
      </button>
    </AuthShell>
  )
}

export function SignUpPage() {
  const { signUp } = useApp()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string | undefined>>({})
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const fe: Record<string, string | undefined> = {}
    if (!name.trim()) fe.name = 'Enter your name.'
    if (!EMAIL_RE.test(email.trim())) fe.email = 'Enter a valid email address.'
    const pw = passwordProblem(password)
    if (pw) fe.password = pw
    if (confirm !== password) fe.confirm = 'Passwords do not match.'
    setFieldErrors(fe)
    if (Object.values(fe).some(Boolean)) return
    setBusy(true)
    setError(null)
    try {
      await signUp(name, email, password)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the account.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell
      title="Create account"
      footer={
        <>
          <p className="auth-alt">
            Already registered? <a href="#/signin">Sign in</a>
          </p>
          <DemoNote />
        </>
      }
    >
      <form onSubmit={submit} noValidate>
        <ErrorBanner message={error} />
        <TextField id="su-name" label="Full name" value={name} onChange={setName} error={fieldErrors.name} autoComplete="name" />
        <TextField
          id="su-email"
          label="Email"
          type="email"
          value={email}
          onChange={setEmail}
          error={fieldErrors.email}
          autoComplete="email"
        />
        <PasswordField
          id="su-password"
          label="Password"
          value={password}
          onChange={setPassword}
          error={fieldErrors.password}
          hint="At least 8 characters, with a letter and a number."
          autoComplete="new-password"
        />
        <PasswordField
          id="su-confirm"
          label="Confirm password"
          value={confirm}
          onChange={setConfirm}
          error={fieldErrors.confirm}
          autoComplete="new-password"
        />
        <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={busy}>
          {busy ? (
            <>
              <span className="spinner" aria-hidden="true" /> Creating account…
            </>
          ) : (
            'Create account'
          )}
        </button>
      </form>
    </AuthShell>
  )
}

export function ForgotPasswordPage() {
  const { resetPassword, authMode } = useApp()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string | undefined>>({})
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)
  // Did the user arrive with a Supabase recovery session already active?
  // (Only meaningful in Supabase mode; drives the success copy.)
  const hadSession = useRef(false)
  useEffect(() => {
    if (authMode !== 'supabase') return
    let alive = true
    import('../lib/supabase-client').then(({ getSupabase }) => {
      const supabase = getSupabase()
      if (!supabase || !alive) return
      void supabase.auth.getUser().then(({ data: { user } }) => {
        if (alive) hadSession.current = Boolean(user)
      })
    })
    return () => {
      alive = false
    }
  }, [authMode])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const fe: Record<string, string | undefined> = {}
    if (!EMAIL_RE.test(email.trim())) fe.email = 'Enter a valid email address.'
    const pw = passwordProblem(password)
    if (pw) fe.password = pw
    if (confirm !== password) fe.confirm = 'Passwords do not match.'
    setFieldErrors(fe)
    if (Object.values(fe).some(Boolean)) return
    setBusy(true)
    setError(null)
    try {
      await resetPassword(email, password)
      setDone(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reset the password.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell
      title="Reset password"
      footer={
        <p className="auth-alt">
          Remembered it? <a href="#/signin">Sign in</a>
        </p>
      }
    >
      {done ? (
        <>
          <div className="form-success" role="status">
            <Icon name="check" size={15} />
            <span>
              {authMode === 'supabase' && !hadSession
                ? 'Recovery link sent — check your inbox. Opening it signs you in so you can set the new password.'
                : 'Password updated. You can sign in now.'}
            </span>
          </div>
          <a href="#/signin" className="btn btn-primary" style={{ width: '100%' }}>
            Go to sign in
          </a>
        </>
      ) : (
        <form onSubmit={submit} noValidate>
          <ErrorBanner message={error} />
          <p className="field-hint" style={{ marginBottom: 12 }}>
            {authMode === 'supabase'
              ? 'If your account exists, a recovery link will be emailed. Already opened one? You can set the new password directly below.'
              : 'Demo build: resetting replaces the password stored for this account on this device.'}
          </p>
          <TextField
            id="fp-email"
            label="Email"
            type="email"
            value={email}
            onChange={setEmail}
            error={fieldErrors.email}
            autoComplete="email"
          />
          <PasswordField
            id="fp-password"
            label="New password"
            value={password}
            onChange={setPassword}
            error={fieldErrors.password}
            hint="At least 8 characters, with a letter and a number."
            autoComplete="new-password"
          />
          <PasswordField
            id="fp-confirm"
            label="Confirm new password"
            value={confirm}
            onChange={setConfirm}
            error={fieldErrors.confirm}
            autoComplete="new-password"
          />
          <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={busy}>
            {busy ? (
              <>
                <span className="spinner" aria-hidden="true" /> Updating…
              </>
            ) : (
              'Set new password'
            )}
          </button>
        </form>
      )}
    </AuthShell>
  )
}
