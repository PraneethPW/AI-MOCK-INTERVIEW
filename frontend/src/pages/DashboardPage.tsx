import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, Check, FileText, MessagesSquare, MoveUpRight } from 'lucide-react'
import { useIdentity } from '../lib/identity'
import { ErrorMessage, Loading, ModeBadge, PageTitle } from '../components/UI'
import { Orb } from '../components/Orb'
import { date, type Interview, type Resume } from '../lib/api'
import { useResource } from '../lib/useResource'
export default function DashboardPage() {
  const user = useIdentity()
  const resumes = useResource<Resume[]>('/resumes')
  const interviews = useResource<Interview[]>('/interviews')
  const completed = interviews.data?.filter((i) => i.status === 'completed') || []
  const name = user.guest ? 'your next chapter' : user.name.split(' ')[0]
  return (
    <>
      <PageTitle
        eyebrow="A LITTLE PREPARATION GOES A LONG WAY"
        title={`Hello, ${name}.`}
        description="Good to have you here. Let’s turn your experience into your next opportunity."
      />
      <div className="dashboard-banner">
        <div>
          <span className="pill-label">YOUR NEXT MOVE STARTS HERE</span>
          <h2>
            You have the experience.
            <br />
            <span className="serif">Let’s find the words.</span>
          </h2>
          <p>Build a better interview around the story only you can tell.</p>
          <Link className="button button-lime" to="/app/resume">
            Prepare with your resume <ArrowUpRight size={18} />
          </Link>
        </div>
        <Orb small />
      </div>
      <div className="stats-grid">
        <div className="stat-card">
          <span>
            Resumes in your workspace <FileText size={18} />
          </span>
          <strong>{resumes.data?.length ?? '—'}</strong>
          <p>Your experience, ready to explore.</p>
        </div>
        <div className="stat-card">
          <span>
            Interviews completed <MessagesSquare size={18} />
          </span>
          <strong>{interviews.loading ? '—' : completed.length.toString().padStart(2, '0')}</strong>
          <p>Every conversation is a step forward.</p>
        </div>
        <div className="stat-card">
          <span>
            Answers practised <MoveUpRight size={18} />
          </span>
          <strong>
            {interviews.loading
              ? '—'
              : (interviews.data?.reduce((n, i) => n + i.answers.length, 0) || 0).toString().padStart(2, '0')}
          </strong>
          <p>A little more prepared, each time.</p>
        </div>
      </div>
      <div className="dashboard-columns">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">KEEP THE MOMENTUM</p>
              <h2>Your recent interviews</h2>
            </div>
            <Link to="/app/history" className="text-button">
              View all <ArrowUpRight size={15} />
            </Link>
          </div>
          <ErrorMessage retry={interviews.reload}>{interviews.error}</ErrorMessage>
          {interviews.loading ? (
            <Loading />
          ) : interviews.data?.length ? (
            <div className="recent-list">
              {interviews.data.slice(0, 4).map((item) => (
                <Link
                  key={item.id}
                  to={item.status === 'completed' ? `/app/reports/${item.id}` : `/app/interviews/${item.id}`}
                  className="recent-item"
                >
                  <span className="list-icon">
                    <MessagesSquare size={19} />
                  </span>
                  <div>
                    <h3>{item.role}</h3>
                    <p>
                      {date(item.createdAt)} · {item.answers.length}/{item.length} answers
                    </p>
                  </div>
                  <span className={`status-label ${item.status}`}>
                    {item.status === 'completed'
                      ? 'View report'
                      : item.status === 'ready'
                        ? 'Ready for review'
                        : 'Continue'}
                  </span>
                  <ArrowUpRight size={17} />
                </Link>
              ))}
            </div>
          ) : (
            <div className="inline-empty">
              <MessagesSquare size={30} />
              <h3>Your first conversation is waiting.</h3>
              <p>Upload a resume and start an interview made around you.</p>
              <Link to="/app/resume" className="text-button">
                Let’s get started <ArrowRight size={16} />
              </Link>
            </div>
          )}
        </section>
        <section className="panel next-steps-panel">
          <p className="eyebrow">YOUR PREPARATION CHECKLIST</p>
          <h2>
            Small steps.
            <br />
            Real progress.
          </h2>
          {[
            {
              done: Boolean(resumes.data?.length),
              title: 'Bring your story',
              text: 'Upload and review your resume.',
              href: '/app/resume',
            },
            {
              done: Boolean(interviews.data?.length),
              title: 'Start a conversation',
              text: 'Practise with your AI interviewer.',
              href: '/app/interview',
            },
            {
              done: Boolean(completed.length),
              title: 'Make it count',
              text: 'Review feedback and try again.',
              href: '/app/history',
            },
          ].map((step, i) => (
            <Link to={step.href} className="checklist-item" key={step.title}>
              <span className={step.done ? 'done' : ''}>{step.done ? <Check size={15} /> : i + 1}</span>
              <div>
                <strong>{step.title}</strong>
                <p>{step.text}</p>
              </div>
              <ArrowUpRight size={15} />
            </Link>
          ))}
          <ErrorMessage retry={resumes.reload}>{resumes.error}</ErrorMessage>
          {resumes.data?.[0] && (
            <div className="latest-resume">
              <FileText size={17} />
              <span>{resumes.data[0].sourceName}</span>
              <ModeBadge mode={resumes.data[0].mode} />
            </div>
          )}
        </section>
      </div>
    </>
  )
}
