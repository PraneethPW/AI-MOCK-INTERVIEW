import { useEffect, useRef } from 'react'
import {
  AudioLines,
  Camera,
  Download,
  FlipHorizontal2,
  LoaderCircle,
  Mic,
  MicOff,
  PhoneOff,
  Play,
  RefreshCw,
  ShieldCheck,
  Square,
  Video,
  VideoOff,
  Volume2,
} from 'lucide-react'
import { ErrorMessage } from './UI'
import { Orb } from './Orb'
import { useVideoInterview, type MediaState } from '../lib/useVideoInterview'
import { downloadRecording } from '../lib/recordings'
export type VideoPanelProps = {
  interviewId: string
  questionId: string
  questionText: string
  busy: boolean
  ready: boolean
  speaking: boolean
  voiceEnabled: boolean
  onVoiceChange: (enabled: boolean) => void
  onReadQuestion: () => void
  onTranscript: (text: string) => void
  onState: (state: MediaState) => void
  onRecordStart: () => void
  onJoined: (joined: boolean) => void
}
export default function VideoInterviewPanel(props: VideoPanelProps) {
  const media = useVideoInterview({
    interviewId: props.interviewId,
    questionId: props.questionId,
    onTranscript: props.onTranscript,
    onState: props.onState,
    onRecordStart: props.onRecordStart,
  })
  const video = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    if (!video.current) return
    video.current.srcObject = media.stream
    if (media.stream) void video.current.play().catch(() => {})
  }, [media.stream])
  const locked = props.busy || media.recording || media.transcribing
  const clock = `${Math.floor(media.elapsed / 60)}:${String(media.elapsed % 60).padStart(2, '0')}`
  const cameras = media.devices.filter((device) => device.kind === 'videoinput')
  const microphones = media.devices.filter((device) => device.kind === 'audioinput')
  async function join() {
    const joined = await media.connect()
    if (joined) props.onJoined(true)
  }
  return (
    <section className="video-room panel" aria-label="Video interview room">
      <div className="video-room-heading">
        <div>
          <span className={`video-live-dot ${media.stream ? 'connected' : ''}`} />
          <strong>Video interview</strong>
          <span>
            {media.recording
              ? 'Recording your answer'
              : media.transcribing
                ? 'Preparing your transcript'
                : media.stream
                  ? 'Camera connected'
                  : 'Camera & microphone check'}
          </span>
        </div>
        <span className="video-local-label">
          <ShieldCheck size={13} /> Video stays on this device
        </span>
      </div>
      {!props.ready && (
        <div className="video-question-banner">
          <span>CURRENT QUESTION</span>
          <p>{props.questionText}</p>
        </div>
      )}
      <div className="video-stage">
        <div className={`interviewer-tile ${props.speaking ? 'is-speaking' : ''}`}>
          <Orb small />
          <div className="interviewer-identity">
            <span>
              <AudioLines size={14} /> INTERPREPAI
            </span>
            <p>
              {props.speaking
                ? 'Asking your question…'
                : media.recording
                  ? 'Your turn. Take your time.'
                  : 'Your AI interviewer'}
            </p>
          </div>
          <span className="ai-speaking-indicator">
            {[0, 1, 2, 3, 4].map((i) => (
              <i key={i} />
            ))}
          </span>
        </div>
        <div className="candidate-tile">
          <video
            ref={video}
            className={media.facing === 'user' ? 'mirrored' : ''}
            autoPlay
            muted
            playsInline
            aria-label="Live camera preview"
          />
          {(!media.stream || media.cameraOff) && (
            <div className="camera-placeholder">
              <span>{media.cameraOff ? <VideoOff size={30} /> : <Camera size={32} />}</span>
              <h3>{media.cameraOff ? 'Camera paused' : 'Bring yourself into the conversation.'}</h3>
              {!media.stream && (
                <>
                  <p>Use your webcam, or open this page on your phone to use its camera.</p>
                  <button
                    type="button"
                    className="button button-lime"
                    onClick={join}
                    disabled={media.connecting || !media.supported}
                  >
                    {media.connecting ? (
                      <>
                        <LoaderCircle className="spin" size={17} /> Waiting for permission…
                      </>
                    ) : (
                      <>
                        <Video size={17} /> Join video interview
                      </>
                    )}
                  </button>
                  {media.connecting && (
                    <button type="button" className="text-button" onClick={media.disconnect}>
                      Cancel camera request
                    </button>
                  )}
                  {!media.supported && (
                    <p>
                      Camera recording is unavailable here. Open this page directly in Safari, Chrome, Edge,
                      or Firefox.
                    </p>
                  )}
                </>
              )}
            </div>
          )}
          <div className="candidate-label">
            <span>You {media.facing === 'environment' ? '· Rear camera' : ''}</span>
            <span>
              {media.muted ? <MicOff size={14} /> : <Mic size={14} />}
              {media.recording && (
                <b>
                  <span /> REC {clock}
                </b>
              )}
            </span>
          </div>
        </div>
      </div>
      {media.stream && (
        <>
          <div className="video-device-controls">
            <div className="video-control-group">
              <button
                className={`media-toggle ${media.cameraOff ? 'is-off' : ''}`}
                type="button"
                aria-label={media.cameraOff ? 'Turn camera on' : 'Turn camera off'}
                aria-pressed={!media.cameraOff}
                onClick={media.toggleCamera}
                disabled={locked}
              >
                {media.cameraOff ? <VideoOff size={18} /> : <Video size={18} />}
              </button>
              <button
                className={`media-toggle ${media.muted ? 'is-off' : ''}`}
                type="button"
                aria-label={media.muted ? 'Unmute microphone' : 'Mute microphone'}
                aria-pressed={!media.muted}
                onClick={media.toggleMicrophone}
                disabled={locked}
              >
                {media.muted ? <MicOff size={18} /> : <Mic size={18} />}
              </button>
              <button
                type="button"
                className={`media-toggle flip-camera ${cameras.length > 1 ? 'has-multiple-cameras' : ''}`}
                aria-label="Switch front or rear camera"
                onClick={() =>
                  media.connect('', media.microphoneId, media.facing === 'user' ? 'environment' : 'user')
                }
                disabled={locked}
              >
                <FlipHorizontal2 size={18} />
              </button>
              <button
                type="button"
                className="media-toggle leave-camera"
                aria-label="Disconnect camera and microphone"
                onClick={() => {
                  media.disconnect()
                  props.onJoined(false)
                }}
                disabled={locked}
              >
                <PhoneOff size={18} />
              </button>
            </div>
            <div className="video-answer-actions">
              {!props.ready &&
                (media.recording ? (
                  <button type="button" className="button stop-recording" onClick={() => void media.finish()}>
                    <Square size={14} fill="currentColor" /> Stop & transcribe <span>{clock}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className="button button-dark"
                    onClick={media.startRecording}
                    disabled={props.busy || media.transcribing || media.muted || media.cameraOff}
                  >
                    {media.transcribing ? (
                      <>
                        <LoaderCircle className="spin" size={16} /> Transcribing…
                      </>
                    ) : (
                      <>
                        <span className="record-button-dot" />
                        {media.take ? 'Record again' : 'Record answer'}
                      </>
                    )}
                  </button>
                ))}
            </div>
          </div>
          <div className="video-input-selects">
            <div>
              <label htmlFor="video-camera">Camera</label>
              <select
                id="video-camera"
                value={media.cameraId}
                onChange={(e) => media.connect(e.target.value, media.microphoneId)}
                disabled={locked}
              >
                {cameras.length ? (
                  cameras.map((device, index) => (
                    <option value={device.deviceId} key={device.deviceId}>
                      {device.label || `Camera ${index + 1}`}
                    </option>
                  ))
                ) : (
                  <option value={media.cameraId}>Default camera</option>
                )}
              </select>
            </div>
            <div>
              <label htmlFor="video-microphone">Microphone</label>
              <select
                id="video-microphone"
                value={media.microphoneId}
                onChange={(e) => media.connect(media.cameraId, e.target.value)}
                disabled={locked}
              >
                {microphones.length ? (
                  microphones.map((device, index) => (
                    <option value={device.deviceId} key={device.deviceId}>
                      {device.label || `Microphone ${index + 1}`}
                    </option>
                  ))
                ) : (
                  <option value={media.microphoneId}>Default microphone</option>
                )}
              </select>
            </div>
          </div>
        </>
      )}
      <div className="video-voice-controls">
        <div>
          <Volume2 size={15} />
          <label>
            <input
              type="checkbox"
              checked={props.voiceEnabled}
              onChange={(e) => props.onVoiceChange(e.target.checked)}
              disabled={media.recording}
            />{' '}
            Read new questions aloud
          </label>
        </div>
        {!props.ready && (
          <button type="button" className="text-button" onClick={props.onReadQuestion} disabled={locked}>
            <Play size={13} />
            {props.speaking ? 'Stop speaking' : 'Listen to question'}
          </button>
        )}
      </div>
      {!media.browserSpeechSupported && !media.serverTranscriptionEnabled && (
        <p className="info-message">
          This browser can record video but does not expose speech recognition. Use a browser with speech
          recognition, or type the transcript below after recording.
        </p>
      )}
      <ErrorMessage>{media.error}</ErrorMessage>
      {media.notice && <p className="info-message">{media.notice}</p>}
      {media.take && (
        <details className="recording-review" open>
          <summary>
            Review your recorded answer <span>{media.take.seconds}s · Saved on this device</span>
          </summary>
          <video
            src={media.take.url}
            controls
            playsInline
            preload="metadata"
            aria-label="Recorded answer playback"
          />
          <div>
            <button type="button" className="text-button" onClick={() => downloadRecording(media.take!)}>
              <Download size={14} /> Download video
            </button>
            {media.serverTranscriptionEnabled && (
              <button
                type="button"
                className="text-button"
                onClick={() => void media.transcribe(media.take!, true)}
                disabled={locked || props.ready}
              >
                <RefreshCw size={14} /> Retry transcription
              </button>
            )}
          </div>
        </details>
      )}
      <p className="video-privacy">
        Allow camera and microphone access to join. Record up to 3 minutes per answer, review the transcript
        below, then submit. Speech recognition may use your browser’s speech service. Video is saved only in
        this browser for replay and download.
      </p>
    </section>
  )
}
