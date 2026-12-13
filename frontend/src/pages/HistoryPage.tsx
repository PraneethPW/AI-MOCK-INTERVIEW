import { deleteRecordings } from '../lib/recordings'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, FileText, MessagesSquare, Plus, Trash2 } from 'lucide-react'
import { EmptyState, ErrorMessage, Loading, ModeBadge, PageTitle } from '../components/UI'
import { api, date, message, type Interview } from '../lib/api'
import { useResource } from '../lib/useResource'
export default function HistoryPage() {
  const sessions = useResource<Interview[]>('/interviews')
  const [filter, setFilter] = useState('all')
  const [confirm, setConfirm] = useState<string | null>(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const items =
    sessions.data?.filter(
      (i) =>
        filter === 'all' || (filter === 'completed' ? i.status === 'completed' : i.status !== 'completed'),
    ) || []
  async function remove(id: string) {
    setBusy(id)
    setError('')
    try {
      await api(`/interviews/${id}`, { method: 'DELETE' })
      await deleteRecordings(id).catch(() => {})
      setConfirm(null)
      sessions.reload()
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy('')
    }
  }
  return (
    <>
      <PageTitle
        eyebrow="EVERY CONVERSATION COUNTS"
        title="Your practice, in progress."
        description="Pick up a conversation or look back at how far you’ve come."
      >
        <Link to="/app/interview" className="button button-dark">
          <Plus size={17} /> New interview
        </Link>
      </PageTitle>
      <div className="history-toolbar">
        <div className="segmented-control">
          <button className={filter === 'all' ? 'selected' : ''} onClick={() => setFilter('all')}>
            All sessions
          </button>
          <button className={filter === 'active' ? 'selected' : ''} onClick={() => setFilter('active')}>
            In progress
          </button>
          <button className={filter === 'completed' ? 'selected' : ''} onClick={() => setFilter('completed')}>
            Completed
          </button>
        </div>
        <span className="muted">{sessions.data?.length || 0} conversations</span>
      </div>
      <ErrorMessage retry={sessions.reload}>{sessions.error}</ErrorMessage>
      <ErrorMessage>{error}</ErrorMessage>
      {sessions.loading ? (
        <Loading />
      ) : items.length ? (
        <div className="history-grid">
          {items.map((item) => (
            <article className="panel history-card" key={item.id}>
              <div className="history-card-top">
                <span className="list-icon">
                  {item.status === 'completed' ? <FileText size={21} /> : <MessagesSquare size={21} />}
                </span>
                <span className={`status-label ${item.status}`}>
                  {item.status === 'completed'
                    ? 'Completed'
                    : item.status === 'ready'
                      ? 'Ready for review'
                      : 'In progress'}
                </span>
              </div>
              <h2>{item.role}</h2>
              <p>
                {date(item.createdAt)} · <span className="capitalize">{item.difficulty}</span>
              </p>
              <div className="history-card-stats">
                <span>
                  <strong>{item.answers.length}</strong> / {item.length} answers
                </span>
                <ModeBadge mode={item.mode} />
              </div>
              <div className="history-card-bottom">
                <Link
                  className="text-button"
                  to={item.status === 'completed' ? `/app/reports/${item.id}` : `/app/interviews/${item.id}`}
                >
                  {item.status === 'completed' ? 'Open feedback' : 'Continue session'}
                  <ArrowUpRight size={16} />
                </Link>
                {confirm === item.id ? (
                  <div className="delete-confirm">
                    <span>Delete?</span>
                    <button disabled={busy === item.id} onClick={() => remove(item.id)}>
                      Yes
                    </button>
                    <button onClick={() => setConfirm(null)}>Cancel</button>
                  </div>
                ) : (
                  <button
                    className="icon-button"
                    aria-label={`Delete ${item.role} interview`}
                    onClick={() => setConfirm(item.id)}
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<MessagesSquare size={30} />}
          title={filter === 'all' ? 'Your next conversation is waiting.' : 'Nothing here just yet.'}
          description={
            filter === 'all'
              ? 'Build a practice interview around your resume and get feedback you can act on.'
              : 'Your sessions will appear here as you practise.'
          }
          href="/app/interview"
          action="Start an interview"
        />
      )}
    </>
  )
}
