import { useState, useRef, type FormEvent, type DragEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  FileText,
  LoaderCircle,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react'
import { ErrorMessage, ModeBadge, PageTitle, Loading } from '../components/UI'
import { api, date, message, post, sampleResume, type Resume } from '../lib/api'
import { useResource } from '../lib/useResource'
export default function ResumePage() {
  const stored = useResource<Resume[]>('/resumes')
  const [selected, setSelected] = useState<Resume | null>(null)
  const [inputMode, setInputMode] = useState<'upload' | 'paste'>('upload')
  const [file, setFile] = useState<File | null>(null)
  const [text, setText] = useState('')
  const [role, setRole] = useState('Software Engineer')
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState('')
  const [confirm, setConfirm] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)
  function chooseFile(next?: File) {
    if (!next) return
    if (!/\.(pdf|docx|txt)$/i.test(next.name)) {
      setError('Choose a PDF, DOCX, or TXT file.')
      return
    }
    if (next.size > 5 * 1024 * 1024) {
      setError('Your resume must be 5 MB or smaller.')
      return
    }
    setFile(next)
    setError('')
  }
  function drop(event: DragEvent) {
    event.preventDefault()
    setDragging(false)
    if (!busy) chooseFile(event.dataTransfer.files[0])
  }
  async function analyze(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setError('')
    setBusy(true)
    try {
      const data = new FormData()
      data.set('targetRole', role)
      if (inputMode === 'upload' && file) data.set('resume', file)
      else data.set('resumeText', text)
      const result = await post<Resume>('/resumes', data)
      setSelected(result)
      stored.reload()
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy(false)
    }
  }
  async function remove(id: string) {
    try {
      await api(`/resumes/${id}`, { method: 'DELETE' })
      if (selected?.id === id) setSelected(null)
      setConfirm(null)
      stored.reload()
    } catch (e) {
      setError(message(e))
    }
  }
  return (
    <>
      <PageTitle
        eyebrow="01 / YOUR STORY, UNDERSTOOD"
        title="The resume lab."
        description="Good interviews begin with your experience. Let’s take a closer look."
      />
      <div className="resume-layout">
        <section className="panel upload-panel">
          <div className="panel-heading">
            <div>
              <span className="section-icon">
                <FileText size={21} />
              </span>
              <h2>Bring your experience.</h2>
              <p>We’ll turn it into a conversation.</p>
            </div>
            {selected && (
              <button
                className="icon-button"
                aria-label="Clear selected resume"
                onClick={() => setSelected(null)}
              >
                <Plus size={20} />
              </button>
            )}
          </div>
          <form onSubmit={analyze}>
            <label className="field-label" htmlFor="target-role">
              Your target role
            </label>
            <input
              id="target-role"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="e.g. Product Designer"
              required
              minLength={2}
              maxLength={120}
              disabled={busy}
            />
            <div className="segmented-control" role="group" aria-label="Resume input method">
              <button
                type="button"
                className={inputMode === 'upload' ? 'selected' : ''}
                onClick={() => setInputMode('upload')}
                disabled={busy}
              >
                Upload a file
              </button>
              <button
                type="button"
                className={inputMode === 'paste' ? 'selected' : ''}
                onClick={() => setInputMode('paste')}
                disabled={busy}
              >
                Paste resume text
              </button>
            </div>
            {inputMode === 'upload' ? (
              <>
                <input
                  ref={input}
                  type="file"
                  id="resume-file"
                  className="sr-only"
                  accept=".pdf,.docx,.txt"
                  onChange={(e) => chooseFile(e.target.files?.[0])}
                  disabled={busy}
                />
                <label
                  htmlFor="resume-file"
                  className={`dropzone ${dragging ? 'dragging' : ''} ${file ? 'has-file' : ''}`}
                  onDragOver={(e) => {
                    e.preventDefault()
                    setDragging(true)
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={drop}
                >
                  <span className="upload-icon">
                    {file ? <FileText size={29} /> : <UploadCloud size={29} />}
                  </span>
                  <strong>{file ? file.name : 'Drop your resume here'}</strong>
                  <span>
                    {file
                      ? `${(file.size / 1024).toFixed(0)} KB · Click to replace`
                      : 'or click to browse your files'}
                  </span>
                  <small>PDF, DOCX, TXT · Up to 5 MB</small>
                </label>
                {file && (
                  <button
                    className="text-button remove-file"
                    type="button"
                    onClick={() => {
                      setFile(null)
                      if (input.current) input.current.value = ''
                    }}
                    disabled={busy}
                  >
                    <X size={13} /> Remove file
                  </button>
                )}
              </>
            ) : (
              <>
                <label className="sr-only" htmlFor="resume-text">
                  Resume text
                </label>
                <textarea
                  id="resume-text"
                  className="resume-textarea"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  minLength={80}
                  maxLength={40000}
                  required
                  placeholder="Paste your resume here, including experience, projects, skills and education…"
                  disabled={busy}
                />
                <small className="field-hint">
                  {text.length.toLocaleString()} / 40,000 characters · At least 80 characters
                </small>
              </>
            )}
            <ErrorMessage>{error}</ErrorMessage>
            <button
              className="button button-dark full-width"
              type="submit"
              disabled={busy || (inputMode === 'upload' ? !file : text.trim().length < 80)}
            >
              {busy ? (
                <>
                  <LoaderCircle className="spin" size={17} /> Reading your story…
                </>
              ) : (
                <>
                  Understand my resume <Sparkles size={17} />
                </>
              )}
            </button>
            <div className="sample-row">
              <span>Just looking around?</span>
              <button
                type="button"
                className="text-button"
                disabled={busy}
                onClick={() => {
                  setText(sampleResume)
                  setInputMode('paste')
                  setError('')
                }}
              >
                Try a sample resume <ArrowUpRight size={14} />
              </button>
            </div>
            <p className="privacy-note">
              <ShieldCheck size={15} />
              <span>
                Resume text is saved privately. AI analysis sends it to the configured AI provider. Delete it
                whenever you choose.
              </span>
            </p>
          </form>
        </section>
        {selected ? (
          <section className="panel resume-insights" aria-live="polite">
            <div className="panel-heading">
              <p className="eyebrow">
                <span className="status-dot" /> YOUR STORY, CONNECTED
              </p>
              <ModeBadge mode={selected.mode} />
            </div>
            <h2>{selected.name}</h2>
            <p className="resume-summary">{selected.summary}</p>
            {selected.mode === 'practice' && (
              <div className="info-message">
                AI is unavailable for this analysis. These are locally detected details and general practice
                suggestions.
              </div>
            )}
            <h3 className="insight-label">SKILLS TO TALK ABOUT</h3>
            <div className="skill-tags">
              {selected.skills.length ? (
                selected.skills.map((skill) => <span key={skill}>{skill}</span>)
              ) : (
                <p className="muted">No named skills detected. Your experience will guide the questions.</p>
              )}
            </div>
            <h3 className="insight-label">EXPERIENCES WE CAN EXPLORE</h3>
            <div className="highlight-list">
              {selected.highlights.map((h, i) => (
                <div key={i}>
                  <span>{String(i + 1).padStart(2, '0')}</span>
                  <p>{h}</p>
                </div>
              ))}
            </div>
            <h3 className="insight-label">A FEW WAYS TO STRENGTHEN YOUR STORY</h3>
            <ul className="insight-suggestions">
              {selected.suggestions.map((s, i) => (
                <li key={i}>
                  <Sparkles size={15} />
                  {s}
                </li>
              ))}
            </ul>
            <details className="extracted-text">
              <summary>
                Review extracted resume text <FileText size={14} />
              </summary>
              <pre>{selected.text}</pre>
            </details>
            <Link
              to={`/app/interview?resume=${selected.id}&role=${encodeURIComponent(role)}`}
              className="button button-lime full-width"
            >
              Start my interview <ArrowUpRight size={18} />
            </Link>
          </section>
        ) : (
          <section className="resume-placeholder">
            <div className="resume-placeholder-art">
              <div className="placeholder-sheet">
                <div />
                <i />
                <i />
                <i />
                <span>
                  <Check size={20} />
                </span>
              </div>
              <span className="placeholder-spark">✳</span>
            </div>
            <p className="eyebrow">MORE THAN WORDS ON A PAGE</p>
            <h2>
              Your experience.
              <br />
              <span className="serif">A new perspective.</span>
            </h2>
            <p>
              See the skills, projects, and moments that make your story yours. Then practise talking about
              them.
            </p>
            <div className="placeholder-chips">
              <span>
                <Check size={13} /> Resume insights
              </span>
              <span>
                <Check size={13} /> Personalised questions
              </span>
            </div>
          </section>
        )}
      </div>
      <section className="saved-resumes">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">PICK UP WHERE YOU LEFT OFF</p>
            <h2>Your saved resumes</h2>
          </div>
          <span className="muted">{stored.data?.length || 0} saved</span>
        </div>
        <ErrorMessage retry={stored.reload}>{stored.error}</ErrorMessage>
        {stored.loading ? (
          <Loading />
        ) : stored.data?.length ? (
          <div className="saved-resume-grid">
            {stored.data.map((resume) => (
              <article
                className={`saved-resume ${selected?.id === resume.id ? 'selected' : ''}`}
                key={resume.id}
              >
                <button
                  className="resume-select"
                  onClick={() => {
                    setSelected(resume)
                    window.scrollTo({ top: 0, behavior: 'smooth' })
                  }}
                >
                  <span className="list-icon">
                    <FileText size={22} />
                  </span>
                  <div>
                    <strong>{resume.sourceName}</strong>
                    <p>
                      {resume.name} · {date(resume.createdAt)}
                    </p>
                  </div>
                  <ArrowRight size={17} />
                </button>
                <div className="saved-resume-footer">
                  <Link to={`/app/interview?resume=${resume.id}`} className="text-button">
                    Start interview <ArrowUpRight size={14} />
                  </Link>
                  {confirm === resume.id ? (
                    <div className="delete-confirm">
                      <span>Delete?</span>
                      <button onClick={() => remove(resume.id)}>Yes</button>
                      <button onClick={() => setConfirm(null)}>Cancel</button>
                    </div>
                  ) : (
                    <button
                      className="icon-button"
                      aria-label={`Delete ${resume.sourceName}`}
                      onClick={() => setConfirm(resume.id)}
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="muted">Your resumes will appear here after analysis.</p>
        )}
      </section>
    </>
  )
}
