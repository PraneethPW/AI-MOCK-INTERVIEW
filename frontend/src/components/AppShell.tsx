import { useEffect, useState } from 'react'
import { NavLink, Link, Outlet, Navigate, useLocation } from 'react-router-dom'
import { ArrowUpRight, FileText, House, LogOut, MessagesSquare, Menu, X, ShieldCheck } from 'lucide-react'
import { api, ensureWorkspace, message, type Identity } from '../lib/api'
import { ErrorMessage, Loading, Logo } from './UI'
import { IdentityContext } from '../lib/identity'
const navigation = [
  { path: '/app', label: 'Overview', icon: House, end: true },
  { path: '/app/resume', label: 'Resume lab', icon: FileText, end: false },
  { path: '/app/history', label: 'My interviews', icon: MessagesSquare, end: false },
]
export default function AppShell() {
  const [identity, setIdentity] = useState<Identity | null>(null)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(false)
  const [checked, setChecked] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [signingOut, setSigningOut] = useState(false)
  const location = useLocation()
  const load = () => {
    setError('')
    setChecked(false)
    setAttempt((value) => value + 1)
  }
  useEffect(() => {
    let active = true
    ensureWorkspace()
      .then((user) => {
        if (active) setIdentity(user)
      })
      .catch((e) => {
        if (active) setError(message(e))
      })
      .finally(() => {
        if (active) setChecked(true)
      })
    return () => {
      active = false
    }
  }, [attempt])
  useEffect(() => {
    const expired = () => {
      setIdentity(null)
      setError('')
      setChecked(true)
    }
    const accountChanged = (event: StorageEvent) => {
      if (event.key === 'interprepai:auth-change') window.location.reload()
    }
    window.addEventListener('interprepai:session-expired', expired)
    window.addEventListener('storage', accountChanged)
    return () => {
      window.removeEventListener('interprepai:session-expired', expired)
      window.removeEventListener('storage', accountChanged)
    }
  }, [])
  async function logout() {
    if (signingOut) return
    setSigningOut(true)
    try {
      await api('/auth/logout', { method: 'POST' })
      try {
        localStorage.setItem('interprepai:auth-change', crypto.randomUUID())
      } catch {
        /* Sign-out still works when browser storage is unavailable. */
      }
      window.location.replace('/')
    } catch (e) {
      setError(message(e))
      setSigningOut(false)
    }
  }
  if (checked && !identity && !error)
    return (
      <Navigate to="/login" replace state={{ from: location.pathname + location.search + location.hash }} />
    )
  if (!identity)
    return (
      <main className="fatal-error">
        <Logo />
        <ErrorMessage retry={load}>{error}</ErrorMessage>
        {!error && <Loading label="Opening your personal workspace…" />}
      </main>
    )
  return (
    <div className="workspace">
      <aside className={`sidebar ${open ? 'is-open' : ''}`}>
        <div className="sidebar-brand">
          <Logo />
          <button
            className="icon-button mobile-only"
            aria-label="Close navigation"
            onClick={() => setOpen(false)}
          >
            <X size={20} />
          </button>
        </div>
        <p className="sidebar-label">YOUR PREPARATION SPACE</p>
        <nav>
          {navigation.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.end}
              onClick={() => setOpen(false)}
              className={({ isActive }) => `side-link ${isActive ? 'active' : ''}`}
            >
              <item.icon size={19} />
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-note">
          <span className="mini-star">✳</span>
          <h3>
            Your story.
            <br />
            Told with confidence.
          </h3>
          <p>A little preparation today. A better conversation tomorrow.</p>
          <Link to="/app/resume" className="text-button" onClick={() => setOpen(false)}>
            Start practising <ArrowUpRight size={16} />
          </Link>
        </div>
        <div className="sidebar-bottom">
          <ShieldCheck size={16} />
          <span>Your progress is saved privately</span>
        </div>
      </aside>
      {open && (
        <button className="sidebar-overlay" aria-label="Close navigation" onClick={() => setOpen(false)} />
      )}
      <div className="workspace-main">
        <header className="workspace-header">
          <div className="header-breadcrumb">
            <button
              className="icon-button mobile-only"
              aria-label="Open navigation"
              onClick={() => setOpen(true)}
            >
              <Menu size={21} />
            </button>
            <span>Workspace</span>
            <span className="breadcrumb-divider">/</span>
            <span>Make your next move.</span>
          </div>
          <div className="account-area">
            <span className="account-name" title={identity.name}>
              {identity.name}
            </span>
            <span className="avatar" aria-hidden="true">
              {identity.name.slice(0, 1)}
            </span>
            <button className="button button-small button-outline" onClick={logout} disabled={signingOut}>
              <LogOut size={16} /> {signingOut ? 'Logging out…' : 'Log out'}
            </button>
          </div>
        </header>
        <main className="workspace-content">
          <ErrorMessage retry={load}>{error}</ErrorMessage>
          {identity ? (
            <IdentityContext.Provider value={identity}>
              <Outlet />
            </IdentityContext.Provider>
          ) : !error ? (
            <Loading />
          ) : null}
        </main>
        <footer className="workspace-footer">
          <span>INTERPREPAI — Built for your next chapter.</span>
          <Link to="/">
            Back to home <ArrowUpRight size={13} />
          </Link>
        </footer>
      </div>
    </div>
  )
}
