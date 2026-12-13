import { lazy, Suspense, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  Check,
  CheckCircle2,
  ChevronDown,
  FileText,
  LoaderCircle,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Volume2,
  Video,
  Keyboard,
} from 'lucide-react'
import { EmptyState, ErrorMessage, Loading, ModeBadge, PageTitle } from '../components/UI'
import { Orb } from '../components/Orb'
import { message, post, type Interview, type Resume } from '../lib/api'
import { useResource } from '../lib/useResource'
import { useDictation } from '../lib/useDictation'
import type { MediaState } from '../lib/useVideoInterview'
const VideoInterviewPanel = lazy(() => import('../components/VideoInterviewPanel'))
export default function InterviewPage() {
  const { id } = useParams()
  return id ? <SessionLoader key={id} id={id} /> : <Setup />
}
function Setup() {
  const resumes = useResource<Resume[]>('/resumes')
  const [query] = useSearchParams()
  const [selected, setSelected] = useState(query.get('resume') || '')
  const [role, setRole] = useState(query.get('role') || 'Software Engineer')
  const [format, setFormat] = useState<'video' | 'text'>('video')
  const [difficulty, setDifficulty] = useState('intermediate')
  const [length, setLength] = useState(6)
  const [jd, setJd] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const resumeId = resumes.data?.some((resume) => resume.id === selected)
    ? selected
    : resumes.data?.[0]?.id || ''
  async function start(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const session = await post<Interview>('/interviews', {
        resumeId,
        format,
        role,
        difficulty,
        length,
        jobDescription: jd,
      })
      navigate(`/app/interviews/${session.id}`)
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <PageTitle
        eyebrow="02 / THE CONVERSATION STARTS HERE"
        title="Make it your interview."
        description="Choose your direction. We’ll build the conversation around your experience."
      />
      <ErrorMessage retry={resumes.reload}>{resumes.error}</ErrorMessage>
      {resumes.loading ? (
        <Loading />
      ) : !resumes.data?.length ? (
        <EmptyState
          icon={<FileText size={30} />}
          title="First, bring your story."
          description="Add a resume so your interviewer can ask about your actual skills, projects, and experience."
          href="/app/resume"
          action="Upload my resume"
        />
      ) : (
        <div className="setup-layout">
          <form onSubmit={start} className="panel setup-form">
            <div className="panel-heading">
              <h2>Your session, your pace.</h2>
              <span className="section-icon">
                <AudioLines size={22} />
              </span>
            </div>
            <label className="field-label" htmlFor="interview-resume">
              Choose your resume
            </label>
            <select
              id="interview-resume"
              value={resumeId}
              onChange={(e) => setSelected(e.target.value)}
              disabled={busy}
            >
              {resumes.data.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.sourceName} — {r.name}
                </option>
              ))}
            </select>
            <fieldset className="interview-format-picker">
              <legend>Interview format</legend>
              <label className={`interview-format-choice ${format === 'video' ? 'selected' : ''}`}>
                <input
                  type="radio"
                  name="interview-format"
                  value="video"
                  checked={format === 'video'}
                  onChange={() => setFormat('video')}
                  disabled={busy}
                />
                <Video size={21} />
                <span>
                  <strong>Video interview</strong>
                  <small>Webcam or phone camera · Speak your answers</small>
                </span>
                <span className="format-recommended">RECOMMENDED</span>
              </label>
              <label className={`interview-format-choice ${format === 'text' ? 'selected' : ''}`}>
                <input
                  type="radio"
                  name="interview-format"
                  value="text"
                  checked={format === 'text'}
                  onChange={() => setFormat('text')}
                  disabled={busy}
                />
                <Keyboard size={21} />
                <span>
                  <strong>Type or dictate</strong>
                  <small>Practise without a camera</small>
                </span>
              </label>
            </fieldset>
            <label className="field-label" htmlFor="interview-role">
              Target role
            </label>
            <input
              id="interview-role"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              required
              minLength={2}
              maxLength={120}
              disabled={busy}
            />
            <div className="form-columns">
              <div>
                <label className="field-label" htmlFor="difficulty">
                  Experience level
                </label>
                <select
                  id="difficulty"
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                  disabled={busy}
                >
                  <option value="beginner">Getting started</option>
                  <option value="intermediate">Building experience</option>
                  <option value="advanced">Going deeper</option>
                </select>
              </div>
              <div>
                <label className="field-label" htmlFor="session-length">
                  Session length
                </label>
                <select
                  id="session-length"
                  value={length}
                  onChange={(e) => setLength(Number(e.target.value))}
                  disabled={busy}
                >
                  <option value={4}>4 questions · Quick practice</option>
                  <option value={6}>6 questions · Balanced</option>
                  <option value={8}>8 questions · Deep dive</option>
                </select>
              </div>
            </div>
            <p className="field-hint">Follow-up questions count toward your session length.</p>
            <label className="field-label" htmlFor="job-description">
              Job description <span className="muted">(optional)</span>
            </label>
            <textarea
              id="job-description"
              value={jd}
              onChange={(e) => setJd(e.target.value)}
              rows={4}
              maxLength={6000}
              placeholder="Paste the role description to give your interview more focus…"
              disabled={busy}
            />
            <ErrorMessage>{error}</ErrorMessage>
            <button className="button button-dark full-width" disabled={busy || !resumeId} type="submit">
              {busy ? (
                <>
                  <LoaderCircle size={18} className="spin" /> Preparing your first question…
                </>
              ) : (
                <>
                  Let’s start the conversation <ArrowUpRight size={18} />
                </>
              )}
            </button>
            <p className="form-footnote">Your progress is saved after every submitted answer.</p>
          </form>
          <aside className="setup-preview">
            <Orb small />
            <p className="eyebrow">A CONVERSATION, NOT A SCRIPT</p>
            <h2>
              There’s no perfect answer.
              <br />
              <span className="serif">Just your story.</span>
            </h2>
            <ul>
              <li>
                <Check size={16} /> Questions grounded in your resume
              </li>
              <li>
                <Check size={16} /> Follow-ups shaped by your answers
              </li>
              <li>
                <Check size={16} /> Webcam or phone camera, with spoken answers
              </li>
              <li>
                <Check size={16} /> Specific feedback to practise with
              </li>
            </ul>
            <Link to="/app/resume" className="text-button">
              Review my resume first <ArrowRight size={15} />
            </Link>
          </aside>
        </div>
      )}
    </>
  )
}
function SessionLoader({ id }: { id: string }) {
  const session = useResource<Interview>(`/interviews/${id}`)
  if (session.error) return <ErrorMessage retry={session.reload}>{session.error}</ErrorMessage>
  if (!session.data) return <Loading label="Opening your conversation…" />
  if (session.data.status === 'completed') return <Navigate to={`/app/reports/${id}`} replace />
  return <Room initial={session.data} />
}
function draftValue(key: string) {
  try {
    return sessionStorage.getItem(key) || ''
  } catch {
    return ''
  }
}
function Room({ initial }: { initial: Interview }) {
  const [interview, setInterview] = useState(initial)
  const [format, setFormat] = useState<'video' | 'text'>(initial.format || 'text')
  const [mediaState, setMediaState] = useState<MediaState>({ busy: false, recording: false })
  const [videoJoined, setVideoJoined] = useState(false)
  const [voiceEnabled, setVoiceEnabled] = useState(true)
  const question = interview.questions.at(-1)!
  const draftKey = `interprepai.draft.v1.${interview.id}.${question.id}`
  const [text, setText] = useState(() => draftValue(draftKey))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [ending, setEnding] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const request = useRef<{
    questionId: string
    text: string
    requestId: string
    inputMethod: 'video' | 'text'
    recordedSeconds?: number
  } | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const navigate = useNavigate()
  const dictation = useDictation()
  const latest = interview.answers.at(-1)
  const ready = interview.status === 'ready'
  function updateText(value: string) {
    setText(value)
    try {
      sessionStorage.setItem(draftKey, value)
    } catch {
      /* Draft persistence is optional. */
    }
  }
  useEffect(
    () => () => {
      window.speechSynthesis?.cancel()
    },
    [],
  )
  useEffect(() => {
    if (format !== 'video' || !videoJoined || !voiceEnabled || ready || !window.speechSynthesis) return
    const utterance = new SpeechSynthesisUtterance(question.text)
    utterance.onstart = () => setSpeaking(true)
    utterance.onend = () => setSpeaking(false)
    utterance.onerror = () => setSpeaking(false)
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(utterance)
    return () => {
      utterance.onstart = null
      utterance.onend = null
      utterance.onerror = null
      window.speechSynthesis.cancel()
    }
  }, [format, videoJoined, voiceEnabled, ready, question.id, question.text])
  function readQuestion() {
    if (!window.speechSynthesis) return
    if (speaking) {
      window.speechSynthesis.cancel()
      setSpeaking(false)
      return
    }
    const utterance = new SpeechSynthesisUtterance(question.text)
    utterance.onend = () => setSpeaking(false)
    utterance.onerror = () => setSpeaking(false)
    window.speechSynthesis.speak(utterance)
    setSpeaking(true)
  }
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy || mediaState.busy || text.trim().length < 10) return
    dictation.stop()
    window.speechSynthesis?.cancel()
    setSpeaking(false)
    setBusy(true)
    setError('')
    if (
      !request.current ||
      request.current.questionId !== question.id ||
      request.current.text !== text.trim()
    )
      request.current = {
        questionId: question.id,
        text: text.trim(),
        requestId: crypto.randomUUID(),
        inputMethod: mediaState.questionId === question.id && mediaState.seconds ? 'video' : 'text',
        recordedSeconds: mediaState.questionId === question.id ? mediaState.seconds : undefined,
      }
    try {
      const result = await post<Interview>(`/interviews/${interview.id}/answers`, request.current)
      setInterview(result)
      setText('')
      try {
        sessionStorage.removeItem(draftKey)
      } catch {
        /* Optional. */
      }
      request.current = null
      requestAnimationFrame(() => heading.current?.focus())
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy(false)
    }
  }
  async function finish() {
    if (busy || mediaState.busy) return
    dictation.stop()
    setBusy(true)
    setError('')
    try {
      await post<Interview>(`/interviews/${interview.id}/complete`)
      navigate(`/app/reports/${interview.id}`)
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <div className="session-top">
        <Link to="/app/history" className="text-button">
          <ArrowLeft size={15} /> My interviews
        </Link>
        <span className="saved-indicator">
          <CheckCircle2 size={14} /> Submitted answers saved
        </span>
      </div>
      <PageTitle
        eyebrow="YOUR EXPERIENCE. YOUR CONVERSATION."
        title={interview.role}
        description={`${interview.difficulty.charAt(0).toUpperCase() + interview.difficulty.slice(1)} practice · ${interview.length} questions including follow-ups`}
      >
        <ModeBadge mode={interview.mode} />
      </PageTitle>
      <div
        className="interview-progress"
        aria-label={`${interview.answers.length} of ${interview.length} answers completed`}
      >
        <div>
          {Array.from({ length: interview.length }, (_, i) => (
            <span
              key={i}
              className={
                i < interview.answers.length
                  ? 'complete'
                  : i === interview.answers.length && !ready
                    ? 'current'
                    : ''
              }
            />
          ))}
        </div>
        <span>
          {interview.answers.length} / {interview.length} answered
        </span>
      </div>
      {interview.mode === 'practice' && (
        <div className="info-message">
          The AI connection is unavailable for this turn. Practice mode uses resume details and simple
          observations; it does not assign AI scores.
        </div>
      )}
      <div className="interview-format-toolbar">
        <span>
          {format === 'video' ? (
            <>
              <Video size={16} /> Video interview · Webcam & phone camera
            </>
          ) : (
            <>
              <Keyboard size={16} /> Typed practice
            </>
          )}
        </span>
        <button
          className="text-button"
          type="button"
          onClick={() => {
            setFormat(format === 'video' ? 'text' : 'video')
            setVideoJoined(false)
            window.speechSynthesis?.cancel()
            setSpeaking(false)
          }}
          disabled={busy || mediaState.busy}
        >
          {format === 'video' ? 'Switch to typed practice' : 'Switch to video interview'}{' '}
          <ArrowUpRight size={14} />
        </button>
      </div>
      {format === 'video' && (
        <Suspense fallback={<Loading label="Opening your video room…" />}>
          <VideoInterviewPanel
            interviewId={interview.id}
            questionId={question.id}
            questionText={question.text}
            busy={busy}
            ready={ready}
            speaking={speaking}
            voiceEnabled={voiceEnabled}
            onVoiceChange={(enabled) => {
              setVoiceEnabled(enabled)
              if (!enabled) {
                window.speechSynthesis?.cancel()
                setSpeaking(false)
              }
            }}
            onReadQuestion={readQuestion}
            onTranscript={updateText}
            onState={setMediaState}
            onJoined={(joined) => {
              setVideoJoined(joined)
              if (!joined) {
                window.speechSynthesis?.cancel()
                setSpeaking(false)
              }
            }}
            onRecordStart={() => {
              dictation.stop()
              window.speechSynthesis?.cancel()
              setSpeaking(false)
            }}
          />
        </Suspense>
      )}
      <div className="interview-layout">
        <section className="interview-main">
          <div className="panel question-panel">
            <div className="question-heading">
              <span className="ai-mark">
                <AudioLines size={23} />
              </span>
              <div>
                <strong>INTERPREPAI</strong>
                <span>
                  {ready
                    ? 'Your practice, completed'
                    : question.type === 'follow-up'
                      ? 'Let’s go a little deeper'
                      : 'A question about your experience'}
                </span>
              </div>
              {!ready && 'speechSynthesis' in window && (
                <button
                  className={`icon-button ${speaking ? 'active' : ''}`}
                  aria-label={speaking ? 'Stop reading question' : 'Read question aloud'}
                  onClick={readQuestion}
                  disabled={busy || mediaState.busy}
                >
                  <Volume2 size={20} />
                </button>
              )}
            </div>
            {ready ? (
              <>
                <span className="question-category">A LITTLE MORE PREPARED</span>
                <h2 ref={heading} tabIndex={-1}>
                  You showed up. You practised.
                  <br />
                  <span className="serif">That’s progress.</span>
                </h2>
                <p className="muted">Let’s bring your conversation together with feedback you can use.</p>
                <button className="button button-dark" onClick={finish} disabled={busy || mediaState.busy}>
                  {busy ? (
                    <>
                      <LoaderCircle className="spin" size={18} /> Preparing your feedback…
                    </>
                  ) : (
                    <>
                      Review my interview <ArrowUpRight size={18} />
                    </>
                  )}
                </button>
              </>
            ) : (
              <>
                <span className="question-category">
                  QUESTION {interview.answers.length + 1} <span> / </span>{' '}
                  {question.type.replace('-', ' ').toUpperCase()}
                </span>
                <h2 ref={heading} tabIndex={-1}>
                  {question.text}
                </h2>
                <details className="question-context">
                  <summary>
                    <FileText size={14} /> Why this question? <ChevronDown size={14} />
                  </summary>
                  <p>{question.grounding}</p>
                </details>
              </>
            )}
          </div>
          {!ready && (
            <form className="panel answer-panel" onSubmit={submit}>
              <div className="answer-label">
                <label htmlFor="answer">Your answer</label>
                <span>Take a breath. Tell your story.</span>
              </div>
              {format === 'video' && (
                <p className="transcript-guidance">
                  Your spoken answer appears here after recording. Review or edit the transcript before
                  submitting.
                </p>
              )}
              <textarea
                id="answer"
                value={text}
                onChange={(e) => updateText(e.target.value)}
                placeholder="Start with the context, explain what you did, and share the outcome…"
                minLength={10}
                maxLength={6000}
                required
                disabled={busy || mediaState.busy}
                autoComplete="off"
              />
              <div className="answer-toolbar">
                <div>
                  {dictation.supported && (
                    <button
                      type="button"
                      className={`dictation-button ${dictation.listening ? 'listening' : ''}`}
                      onClick={() =>
                        dictation.listening ? dictation.stop() : dictation.start(text, updateText)
                      }
                      disabled={busy || mediaState.busy}
                    >
                      {dictation.listening ? <MicOff size={16} /> : <Mic size={16} />}{' '}
                      {dictation.listening ? 'Stop dictation' : 'Dictate'}
                    </button>
                  )}
                  <span className="character-count">{text.length.toLocaleString()} / 6,000</span>
                </div>
                <button
                  type="submit"
                  className="button button-dark"
                  disabled={busy || mediaState.busy || text.trim().length < 10}
                >
                  {busy ? (
                    <>
                      <LoaderCircle className="spin" size={17} /> Thinking it through…
                    </>
                  ) : (
                    <>
                      Submit answer <Send size={16} />
                    </>
                  )}
                </button>
              </div>
              {dictation.supported && (
                <p className="field-hint">
                  Dictation may use your browser’s speech service. Review your text before submitting.
                </p>
              )}
              <ErrorMessage>{dictation.error}</ErrorMessage>
            </form>
          )}
          <ErrorMessage>{error}</ErrorMessage>
          {interview.answers.length > 0 && (
            <details className="panel transcript-panel">
              <summary>
                Your conversation so far{' '}
                <span>
                  {interview.answers.length} answers <ChevronDown size={15} />
                </span>
              </summary>
              <div>
                {interview.answers.map((answer, i) => (
                  <article key={answer.id}>
                    <p className="eyebrow">QUESTION {i + 1}</p>
                    <h3>{interview.questions.find((q) => q.id === answer.questionId)?.text}</h3>
                    <p className="answer-text">{answer.text}</p>
                  </article>
                ))}
              </div>
            </details>
          )}
        </section>
        <aside className="interview-aside">
          <div className="panel coach-panel">
            <span className="section-icon">
              <Sparkles size={20} />
            </span>
            <p className="eyebrow">{latest ? 'FROM YOUR LAST ANSWER' : 'A MOMENT OF GUIDANCE'}</p>
            <h3>{latest ? 'Something to build on.' : 'Keep it yours.'}</h3>
            {latest ? (
              <>
                <ModeBadge mode={latest.mode} />
                {latest.feedback.score !== null && (
                  <div className="mini-score">
                    <strong>{latest.feedback.score}</strong>
                    <span>
                      / 100
                      <br />
                      Practice estimate
                    </span>
                  </div>
                )}
                <h4>What came through</h4>
                <ul>
                  {latest.feedback.strengths.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
                <h4>For your next answer</h4>
                <ul>
                  {latest.feedback.improvements.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </>
            ) : (
              <>
                <p>A useful answer often has three things:</p>
                <ol>
                  <li>
                    <strong>The context.</strong>
                    <span>What were you trying to achieve?</span>
                  </li>
                  <li>
                    <strong>Your contribution.</strong>
                    <span>What did you decide or do?</span>
                  </li>
                  <li>
                    <strong>The outcome.</strong>
                    <span>What changed, and how do you know?</span>
                  </li>
                </ol>
                <div className="gentle-note">No rush. Clear beats complicated.</div>
              </>
            )}
          </div>
          {!ready && interview.answers.length > 0 && (
            <div className="end-session">
              {ending ? (
                <>
                  <p>
                    End now and review {interview.answers.length}{' '}
                    {interview.answers.length === 1 ? 'answer' : 'answers'}?
                  </p>
                  <div>
                    <button className="text-button" onClick={finish} disabled={busy || mediaState.busy}>
                      Yes, review <ArrowRight size={14} />
                    </button>
                    <button className="text-button" onClick={() => setEnding(false)}>
                      Keep going
                    </button>
                  </div>
                </>
              ) : (
                <button
                  className="text-button"
                  onClick={() => setEnding(true)}
                  disabled={busy || mediaState.busy}
                >
                  End & review this session <ArrowUpRight size={14} />
                </button>
              )}
            </div>
          )}
          <p className="aside-footnote">
            You can leave and return to this session from My interviews. Your current draft stays in this tab.
          </p>
        </aside>
      </div>
    </>
  )
}
