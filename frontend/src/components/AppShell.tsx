import { useEffect, useState } from 'react'
import { NavLink, Link, Outlet } from 'react-router-dom'
import { ArrowUpRight, FileText, House, LogOut, MessagesSquare, Menu, X, ShieldCheck } from 'lucide-react'
import { api, ensureWorkspace, message, resetIdentity, type Identity } from '../lib/api'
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
  const load = () => {
    setError('')
    ensureWorkspace()
      .then(setIdentity)
      .catch((e) => setError(message(e)))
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
    return () => {
      active = false
    }
  }, [])
  async function logout() {
    try {
      await api('/auth/logout', { method: 'POST' })
      resetIdentity()
      window.location.assign('/')
    } catch (e) {
      setError(message(e))
    }
  }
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
            {identity?.guest ? (
              <Link to="/signup" className="button button-small button-outline">
                Save to an account <ArrowUpRight size={14} />
              </Link>
            ) : identity ? (
              <>
                <span className="account-name">{identity.name}</span>
                <button className="icon-button" onClick={logout} aria-label="Sign out">
                  <LogOut size={18} />
                </button>
              </>
            ) : null}
            <span className="avatar">{identity?.guest ? 'Y' : identity?.name.slice(0, 1) || '…'}</span>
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
