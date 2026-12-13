import { ArrowUpRight, AudioLines, LoaderCircle, TriangleAlert } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'
import type { Mode } from '../lib/api'
export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link to="/" className={`logo ${light ? 'logo-light' : ''}`} aria-label="INTERPREPAI home">
      <span className="logo-icon">
        <AudioLines size={23} strokeWidth={2.3} />
      </span>
      <span>
        interpre<span className="logo-ai">p</span>ai<span className="logo-dot">®</span>
      </span>
    </Link>
  )
}
export function ErrorMessage({ children, retry }: { children: ReactNode; retry?: () => void }) {
  if (!children) return null
  return (
    <div className="error-message" role="alert">
      <TriangleAlert size={18} />
      <span>{children}</span>
      {retry && (
        <button className="text-button" onClick={retry}>
          Try again
        </button>
      )}
    </div>
  )
}
export function Loading({ label = 'Getting things ready…' }: { label?: string }) {
  return (
    <div className="loading-state" role="status">
      <LoaderCircle className="spin" size={24} />
      <span>{label}</span>
    </div>
  )
}
export function ModeBadge({ mode }: { mode: Mode }) {
  return (
    <span className={`mode-badge ${mode}`}>
      <span />
      {mode === 'ai' ? 'AI powered' : 'Practice mode'}
    </span>
  )
}
export function PageTitle({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string
  title: string
  description: string
  children?: ReactNode
}) {
  return (
    <div className="page-title">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {children}
    </div>
  )
}
export function EmptyState({
  icon,
  title,
  description,
  href,
  action,
}: {
  icon: ReactNode
  title: string
  description: string
  href: string
  action: string
}) {
  return (
    <div className="empty-state">
      <span className="empty-icon">{icon}</span>
      <h2>{title}</h2>
      <p>{description}</p>
      <Link className="button button-dark" to={href}>
        {action}
        <ArrowUpRight size={17} />
      </Link>
    </div>
  )
}
