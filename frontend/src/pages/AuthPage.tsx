import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowUpRight, Check, Eye, EyeOff, LoaderCircle } from 'lucide-react'
import { Logo, ErrorMessage, Loading } from '../components/UI'
import { Orb } from '../components/Orb'
import { ensureWorkspace, message, post } from '../lib/api'
export default function AuthPage({ mode }: { mode: 'login' | 'signup' }) {
  const signup = mode === 'signup'
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(true)
  const navigate = useNavigate()
  const location = useLocation()
  const requested = (location.state as { from?: unknown } | null)?.from
  const destination =
    typeof requested === 'string' && /^\/app(?:\/|[?#]|$)/.test(requested) ? requested : '/app'
  useEffect(() => {
    let active = true
    ensureWorkspace()
      .then((identity) => {
        if (active && identity) navigate(destination, { replace: true })
      })
      .catch(() => {
        /* Keep the login form available if session lookup fails. */
      })
      .finally(() => {
        if (active) setChecking(false)
      })
    return () => {
      active = false
    }
  }, [navigate, destination])
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await post(`/auth/${mode}`, { name, email, password })
      try {
        localStorage.setItem('interprepai:auth-change', crypto.randomUUID())
      } catch {
        /* Account access does not depend on browser storage. */
      }
      navigate(destination, { replace: true })
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy(false)
    }
  }
  if (checking)
    return (
      <main className="fatal-error">
        <Loading label="Checking your session…" />
      </main>
    )
  return (
    <main className="auth-page">
      <section className="auth-story">
        <Logo light />
        <Orb />
        <div>
          <p className="eyebrow">YOUR NEXT CHAPTER STARTS HERE</p>
          <h2>
            Big ambitions.
            <br />
            <span className="serif">A little preparation.</span>
          </h2>
          <p>Your experience is worth a great conversation.</p>
          <span className="auth-story-note">
            <Check size={15} /> Resume aware. Conversation driven.
          </span>
        </div>
      </section>
      <section className="auth-form-side">
        <Link to="/" className="text-button">
          <ArrowLeft size={15} /> Back to home
        </Link>
        <div className="auth-form-wrap">
          <nav className="auth-options" aria-label="Account access">
            <Link
              to="/login"
              state={{ from: destination }}
              aria-current={!signup ? 'page' : undefined}
              onClick={() => setError('')}
            >
              Log in
            </Link>
            <Link
              to="/signup"
              state={{ from: destination }}
              aria-current={signup ? 'page' : undefined}
              onClick={() => setError('')}
            >
              Register
            </Link>
          </nav>
          <p className="eyebrow">{signup ? 'MAKE ROOM FOR YOUR NEXT MOVE' : 'PICK UP YOUR NEXT CHAPTER'}</p>
          <h1>{signup ? 'Your story continues.' : 'Good to see you again.'}</h1>
          <p>
            {signup
              ? 'Save your resume, interviews, and progress in one place.'
              : 'Your preparation space is ready when you are.'}
          </p>
          <form onSubmit={submit}>
            {signup && (
              <>
                <label className="field-label" htmlFor="name">
                  Your name
                </label>
                <input
                  id="name"
                  name="name"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  minLength={2}
                  maxLength={80}
                  disabled={busy}
                />
              </>
            )}
            <label className="field-label" htmlFor="email">
              Email address
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              maxLength={254}
              disabled={busy}
            />
            <label className="field-label" htmlFor="password">
              Password
            </label>
            <div className="password-field">
              <input
                id="password"
                name="password"
                type={show ? 'text' : 'password'}
                autoComplete={signup ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={8}
                maxLength={128}
                required
                disabled={busy}
              />
              <button
                type="button"
                className="icon-button"
                aria-label={show ? 'Hide password' : 'Show password'}
                onClick={() => setShow(!show)}
              >
                {show ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {signup && <p className="field-hint">Use at least 8 characters.</p>}
            <ErrorMessage>{error}</ErrorMessage>
            <button className="button button-dark full-width" type="submit" disabled={busy}>
              {busy ? (
                <LoaderCircle size={18} className="spin" />
              ) : signup ? (
                'Create my account'
              ) : (
                'Open my workspace'
              )}
              {!busy && <ArrowUpRight size={18} />}
            </button>
          </form>
          <p className="auth-switch">
            {signup ? 'Already have an account?' : 'New here?'}{' '}
            <Link
              to={signup ? '/login' : '/signup'}
              state={{ from: destination }}
              onClick={() => setError('')}
            >
              {signup ? 'Log in' : 'Create an account'}
            </Link>
          </p>
          <p className="auth-privacy">
            Your account keeps your resumes, interviews, and feedback in your personal preparation space.
          </p>
        </div>
        <p className="auth-copyright">INTERPREPAI — Built for the possibilities ahead.</p>
      </section>
    </main>
  )
}
