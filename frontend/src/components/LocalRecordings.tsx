import { useEffect, useState } from 'react'
import { Download, Trash2, Video } from 'lucide-react'
import { deleteRecordings, downloadRecording, getRecordings, type LocalRecording } from '../lib/recordings'
import type { Interview } from '../lib/api'
export default function LocalRecordings({ interview }: { interview: Interview }) {
  const [clips, setClips] = useState<LocalRecording[]>([])
  useEffect(() => {
    let active = true
    getRecordings(interview.id)
      .then((records) => {
        if (active) setClips(records)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [interview.id])
  if (!clips.length && !interview.answers.some((answer) => answer.inputMethod === 'video')) return null
  return (
    <section className="panel local-recordings">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">YOUR PRACTICE, ON CAMERA</p>
          <h2>Watch your answers back.</h2>
        </div>
        <Video size={22} />
      </div>
      <p className="muted">
        Recordings stay in the browser where you recorded them. Download a copy to keep them or watch on
        another device.
      </p>
      {clips.length ? (
        clips.map((clip) => (
          <Recording
            key={clip.id}
            clip={clip}
            number={interview.questions.findIndex((question) => question.id === clip.questionId) + 1}
            onDelete={() => setClips((current) => current.filter((item) => item.id !== clip.id))}
          />
        ))
      ) : (
        <p className="recordings-empty">
          No recordings were found in this browser. Open the report on the device used for the video
          interview.
        </p>
      )}
    </section>
  )
}
function Recording({
  clip,
  number,
  onDelete,
}: {
  clip: LocalRecording
  number: number
  onDelete: () => void
}) {
  const [url, setUrl] = useState('')
  const [confirm, setConfirm] = useState(false)
  const [error, setError] = useState('')
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url)
    },
    [url],
  )
  async function remove() {
    try {
      await deleteRecordings(clip.interviewId, clip.questionId)
      onDelete()
    } catch {
      setError('The recording could not be deleted. Please try again.')
    }
  }
  return (
    <details
      className="local-recording-item"
      onToggle={(event) => {
        if (event.currentTarget.open && !url) setUrl(URL.createObjectURL(clip.blob))
      }}
    >
      <summary>
        <span>
          <Video size={15} /> Question {number}
        </span>
        <span>{clip.seconds}s · Video answer</span>
      </summary>
      {url && (
        <video src={url} controls playsInline preload="none" aria-label={`Question ${number} recording`} />
      )}
      <div className="local-recording-actions">
        <button className="text-button" type="button" onClick={() => downloadRecording(clip)}>
          <Download size={14} /> Download video
        </button>
        {confirm ? (
          <div className="delete-confirm">
            <span>Delete from this device?</span>
            <button type="button" onClick={remove}>
              Yes
            </button>
            <button type="button" onClick={() => setConfirm(false)}>
              Cancel
            </button>
          </div>
        ) : (
          <button className="text-button" type="button" onClick={() => setConfirm(true)}>
            <Trash2 size={14} /> Delete recording
          </button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
    </details>
  )
}
