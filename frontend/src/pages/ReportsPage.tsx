import LocalRecordings from '../components/LocalRecordings'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Download,
  FileText,
  MessagesSquare,
  MoveUpRight,
  Sparkles,
} from 'lucide-react'
import { ErrorMessage, Loading, ModeBadge, PageTitle } from '../components/UI'
import { date, type Interview } from '../lib/api'
import { useResource } from '../lib/useResource'
function download(interview: Interview) {
  const report = interview.report!
  const lines = [
    `# INTERPREPAI — ${interview.role}`,
    date(interview.createdAt),
    `Mode: ${report.mode}`,
    report.score === null
      ? 'Practice observations (unscored)'
      : `Practice coaching estimate: ${report.score}/100`,
    '',
    report.summary,
    '',
    '## What came through',
    ...report.strengths.map((s) => `- ${s}`),
    '',
    '## Room to grow',
    ...report.improvements.map((s) => `- ${s}`),
    '',
    '## Your next steps',
    ...report.nextSteps.map((s, i) => `${i + 1}. ${s}`),
    '',
    '## Conversation',
    ...interview.answers.flatMap((a, i) => [
      `### Question ${i + 1}`,
      interview.questions.find((q) => q.id === a.questionId)?.text || '',
      '',
      a.text,
      '',
      `Answer mode: ${a.mode}`,
      a.feedback.score === null ? 'Unscored' : `Practice estimate: ${a.feedback.score}/100`,
      ...a.feedback.improvements.map((s) => `- ${s}`),
      '',
    ]),
  ]
  const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `interprepai-${interview.role.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${interview.id.slice(0, 8)}.md`
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export default function ReportsPage() {
  const { id } = useParams()
  const resource = useResource<Interview>(`/interviews/${id}`)
  if (resource.error) return <ErrorMessage retry={resource.reload}>{resource.error}</ErrorMessage>
  if (!resource.data) return <Loading label="Bringing your feedback together…" />
  const interview = resource.data
  const report = interview.report
  if (!report)
    return (
      <div className="empty-state">
        <FileText size={32} />
        <h1>Your feedback is still ahead.</h1>
        <p>Finish your conversation to see your report.</p>
        <Link className="button button-dark" to={`/app/interviews/${id}`}>
          Continue interview <ArrowUpRight size={17} />
        </Link>
      </div>
    )
  const aiScores = interview.answers.filter((a) => a.mode === 'ai' && a.feedback.score !== null).length
  return (
    <>
      <Link to="/app/history" className="text-button back-link">
        <ArrowLeft size={15} /> My interviews
      </Link>
      <PageTitle
        eyebrow="03 / A LITTLE MORE PREPARED"
        title="Every answer moves you forward."
        description={`${interview.role} · ${date(interview.createdAt)} · ${interview.answers.length} answers`}
      >
        <button className="button button-outline" onClick={() => download(interview)}>
          <Download size={17} /> Download report
        </button>
      </PageTitle>
      <div className="report-overview">
        <div className="report-score">
          <span className="eyebrow">
            {report.score === null ? 'PRACTICE OBSERVATIONS' : 'PRACTICE COACHING ESTIMATE'}
          </span>
          <div>
            {report.score === null ? (
              <MessagesSquare size={52} />
            ) : (
              <>
                <strong>{report.score}</strong>
                <span>/ 100</span>
              </>
            )}
          </div>
          <p>
            {report.score === null
              ? 'A conversation to learn from.'
              : `Based on ${aiScores} AI-evaluated ${aiScores === 1 ? 'answer' : 'answers'}.`}
          </p>
        </div>
        <div className="report-summary">
          <ModeBadge mode={report.mode} />
          <h2>Your story, reflected back.</h2>
          <p>{report.summary}</p>
          <span className="report-disclaimer">
            Coaching feedback for practice. Scores reflect answer content and are not hiring predictions.
          </span>
        </div>
      </div>
      <div className="report-feedback-grid">
        <section className="panel feedback-positive">
          <span className="section-icon">
            <Check size={20} />
          </span>
          <h2>What came through.</h2>
          <ul>
            {report.strengths.map((s, i) => (
              <li key={i}>
                <span>0{i + 1}</span>
                {s}
              </li>
            ))}
          </ul>
        </section>
        <section className="panel feedback-growth">
          <span className="section-icon">
            <MoveUpRight size={20} />
          </span>
          <h2>Room to grow.</h2>
          <ul>
            {report.improvements.map((s, i) => (
              <li key={i}>
                <span>0{i + 1}</span>
                {s}
              </li>
            ))}
          </ul>
        </section>
      </div>
      <section className="panel report-next">
        <div>
          <p className="eyebrow">TURN FEEDBACK INTO PROGRESS</p>
          <h2>Your next small steps.</h2>
        </div>
        <ol>
          {report.nextSteps.map((s, i) => (
            <li key={i}>
              <span>{i + 1}</span>
              {s}
            </li>
          ))}
        </ol>
        <Link
          className="button button-dark"
          to={`/app/interview?resume=${interview.resumeId}&role=${encodeURIComponent(interview.role)}`}
        >
          Put it into practice <ArrowUpRight size={18} />
        </Link>
      </section>
      <LocalRecordings interview={interview} />
      <section className="answer-review">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">THE DETAILS MATTER</p>
            <h2>Your conversation, revisited.</h2>
          </div>
          <Sparkles size={22} />
        </div>
        {interview.answers.map((answer, i) => (
          <details className="panel answer-review-item" key={answer.id} open={i === 0}>
            <summary>
              <span>{String(i + 1).padStart(2, '0')}</span>
              <strong>{interview.questions.find((q) => q.id === answer.questionId)?.text}</strong>
              <span className="review-score">
                {answer.feedback.score === null ? 'Unscored' : `${answer.feedback.score}/100`}
              </span>
            </summary>
            <div className="review-content">
              <span className="eyebrow">YOUR ANSWER</span>
              <p className="answer-text">{answer.text}</p>
              <ModeBadge mode={answer.mode} />
              <div className="review-feedback">
                <div>
                  <h3>What worked</h3>
                  <ul>
                    {answer.feedback.strengths.map((s, j) => (
                      <li key={j}>{s}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3>Try next time</h3>
                  <ul>
                    {answer.feedback.improvements.map((s, j) => (
                      <li key={j}>{s}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </details>
        ))}
      </section>
    </>
  )
}
