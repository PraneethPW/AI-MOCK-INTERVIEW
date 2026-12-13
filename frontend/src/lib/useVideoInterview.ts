import { useEffect, useRef, useState } from 'react'
import { ApiError, message, post } from './api'
import { saveRecording, type LocalRecording } from './recordings'
export type VideoTake = LocalRecording & { url: string; audio: Blob; browserTranscript: string }
export type MediaState = { busy: boolean; recording: boolean; seconds?: number; questionId?: string }
type Callbacks = {
  interviewId: string
  questionId: string
  onTranscript: (text: string) => void
  onState: (state: MediaState) => void
  onRecordStart: () => void
}
const stopTracks = (stream: MediaStream | null) => stream?.getTracks().forEach((track) => track.stop())
function captureResult(recorder: MediaRecorder): Promise<Blob> {
  const result = new Promise<Blob>((resolve, reject) => {
    const parts: Blob[] = []
    recorder.ondataavailable = (event) => {
      if (event.data.size) parts.push(event.data)
    }
    recorder.onstop = () => resolve(new Blob(parts, { type: recorder.mimeType }))
    recorder.onerror = () =>
      reject(new Error('Recording stopped unexpectedly. Please check your devices and try again.'))
  })
  void result.catch(() => {})
  return result
}
function recorderType(types: string[]) {
  return types.find((type) => MediaRecorder.isTypeSupported(type))
}
function deviceMessage(error: unknown) {
  const name = error instanceof DOMException ? error.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError')
    return 'Camera or microphone access was denied. Allow both in your browser’s site settings, then try again. On a phone, open this page directly in Safari or Chrome.'
  if (name === 'NotFoundError' || name === 'OverconstrainedError')
    return 'That camera or microphone is unavailable. Connect your device or choose another input.'
  if (name === 'NotReadableError' || name === 'AbortError')
    return 'The camera or microphone may be in use by another app. Close it there and try again.'
  return message(error)
}
export function useVideoInterview(callbacks: Callbacks) {
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [connecting, setConnecting] = useState(false)
  const [recording, setRecording] = useState(false)
  const [transcribing, setTranscribing] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [cameraOff, setCameraOff] = useState(false)
  const [muted, setMuted] = useState(false)
  const [facing, setFacing] = useState<'user' | 'environment'>('user')
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])
  const [cameraId, setCameraId] = useState('')
  const [microphoneId, setMicrophoneId] = useState('')
  const [take, setTake] = useState<VideoTake | null>(null)
  const activeStream = useRef<MediaStream | null>(null)
  const generation = useRef(0)
  const mounted = useRef(true)
  const latest = useRef(callbacks)
  const timer = useRef<ReturnType<typeof setInterval> | null>(null)
  const deadline = useRef<ReturnType<typeof setTimeout> | null>(null)
  const abort = useRef<AbortController | null>(null)
  const currentUrl = useRef('')
  const recognition = useRef<InstanceType<NonNullable<Window['SpeechRecognition']>> | null>(null)
  const browserWords = useRef('')
  const resolveSpeech = useRef<(() => void) | null>(null)
  const speechDeadline = useRef<ReturnType<typeof setTimeout> | null>(null)
  const speechServiceUnavailable = useRef(false)
  function startBrowserSpeech() {
    browserWords.current = ''
    const Constructor = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!Constructor) return
    try {
      const input = new Constructor()
      recognition.current = input
      input.continuous = true
      input.interimResults = false
      input.lang = navigator.language || 'en-US'
      input.onresult = (event) => {
        browserWords.current = Array.from(event.results)
          .filter((result) => result.isFinal)
          .map((result) => result[0].transcript)
          .join(' ')
          .slice(0, 6000)
      }
      input.onend = () => {
        if (recognition.current === input) recognition.current = null
        resolveSpeech.current?.()
      }
      input.onerror = () => {
        if (recognition.current === input) recognition.current = null
        resolveSpeech.current?.()
      }
      input.start()
    } catch {
      recognition.current = null
    }
  }
  async function finishBrowserSpeech() {
    const input = recognition.current
    if (!input) return browserWords.current
    await new Promise<void>((resolve) => {
      const done = () => {
        if (speechDeadline.current) clearTimeout(speechDeadline.current)
        resolveSpeech.current = null
        resolve()
      }
      resolveSpeech.current = done
      speechDeadline.current = setTimeout(() => {
        input.onresult = null
        input.onend = null
        input.onerror = null
        input.abort()
        if (recognition.current === input) recognition.current = null
        done()
      }, 3000)
      try {
        input.stop()
      } catch {
        done()
      }
    })
    return browserWords.current
  }
  const capture = useRef<{
    video: MediaRecorder
    audio: MediaRecorder
    videoResult: Promise<Blob>
    audioResult: Promise<Blob>
    started: number
    questionId: string
    interviewId: string
  } | null>(null)
  useEffect(() => {
    latest.current = callbacks
  })
  const serverTranscriptionEnabled = import.meta.env.VITE_VIDEO_TRANSCRIPTION_MODE === 'server'
  const browserSpeechSupported = Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)
  const supported =
    typeof navigator.mediaDevices?.getUserMedia === 'function' && typeof window.MediaRecorder !== 'undefined'
  function clearTimers() {
    if (timer.current) clearInterval(timer.current)
    if (deadline.current) clearTimeout(deadline.current)
    timer.current = null
    deadline.current = null
  }
  function disconnect() {
    generation.current++
    stopTracks(activeStream.current)
    activeStream.current = null
    setStream(null)
    setConnecting(false)
    setCameraOff(false)
    setMuted(false)
  }
  async function connect(camera = '', microphone = '', direction = facing) {
    if (!supported) {
      setError(
        'This browser cannot record video. Open this HTTPS page in a current Safari, Chrome, Edge, or Firefox browser.',
      )
      return
    }
    const attempt = ++generation.current
    setError('')
    setConnecting(true)
    stopTracks(activeStream.current)
    activeStream.current = null
    setStream(null)
    try {
      const next = await navigator.mediaDevices.getUserMedia({
        video: {
          ...(camera ? { deviceId: { exact: camera } } : { facingMode: { ideal: direction } }),
          width: { ideal: 960 },
          height: { ideal: 540 },
          frameRate: { ideal: 24, max: 30 },
        },
        audio: {
          ...(microphone ? { deviceId: { exact: microphone } } : {}),
          echoCancellation: true,
          noiseSuppression: true,
        },
      })
      if (!mounted.current || generation.current !== attempt) {
        stopTracks(next)
        return
      }
      activeStream.current = next
      setStream(next)
      setCameraOff(false)
      setMuted(false)
      const video = next.getVideoTracks()[0],
        audio = next.getAudioTracks()[0]
      setCameraId(video.getSettings().deviceId || camera)
      setMicrophoneId(audio.getSettings().deviceId || microphone)
      setFacing(
        video.getSettings().facingMode === 'environment'
          ? 'environment'
          : video.getSettings().facingMode === 'user'
            ? 'user'
            : direction,
      )
      next.getTracks().forEach((track) =>
        track.addEventListener('ended', () => {
          if (activeStream.current === next && mounted.current) {
            setError('A camera or microphone was disconnected. Reconnect your devices to continue.')
            stopTracks(next)
            activeStream.current = null
            setStream(null)
            if (capture.current) void finish()
          }
        }),
      )
      const available = await navigator.mediaDevices.enumerateDevices()
      if (mounted.current && generation.current === attempt) {
        setDevices(available.filter((device) => device.kind === 'videoinput' || device.kind === 'audioinput'))
        return true
      }
    } catch (error) {
      if (mounted.current && generation.current === attempt) setError(deviceMessage(error))
    } finally {
      if (mounted.current && generation.current === attempt) setConnecting(false)
    }
  }
  function toggleCamera() {
    const next = !cameraOff
    activeStream.current?.getVideoTracks().forEach((track) => {
      track.enabled = !next
    })
    setCameraOff(next)
  }
  function toggleMicrophone() {
    const next = !muted
    activeStream.current?.getAudioTracks().forEach((track) => {
      track.enabled = !next
    })
    setMuted(next)
  }
  async function transcribe(next: VideoTake, forceServer = false) {
    if (!mounted.current) return
    setTranscribing(true)
    setError('')
    latest.current.onState({
      busy: true,
      recording: false,
      seconds: next.seconds,
      questionId: next.questionId,
    })
    const controller = new AbortController()
    abort.current = controller
    try {
      if (!serverTranscriptionEnabled) {
        if (next.browserTranscript.trim().length < 2)
          throw new Error(
            'Browser speech recognition did not capture clear words. Your video is saved. Try Record again or Dictate below, or enter the transcript yourself. Use a browser with speech recognition enabled.',
          )
        if (latest.current.questionId === next.questionId) latest.current.onTranscript(next.browserTranscript)
        setNotice(
          'Transcript captured with browser speech recognition. Review it before submitting your answer.',
        )
        return
      }
      if (!forceServer && speechServiceUnavailable.current && next.browserTranscript.trim().length >= 2) {
        if (latest.current.questionId === next.questionId) latest.current.onTranscript(next.browserTranscript)
        setNotice('Used browser speech recognition. Review the transcript before submitting your answer.')
        return
      }
      const data = new FormData()
      data.set(
        'audio',
        next.audio,
        next.audio.type.includes('mp4')
          ? 'answer.m4a'
          : next.audio.type.includes('ogg')
            ? 'answer.ogg'
            : 'answer.webm',
      )
      data.set('questionId', next.questionId)
      const result = await post<{ text: string }>(
        `/interviews/${next.interviewId}/transcribe`,
        data,
        controller.signal,
      )
      if (mounted.current && latest.current.questionId === next.questionId)
        latest.current.onTranscript(result.text)
    } catch (error) {
      if (mounted.current && !controller.signal.aborted) {
        if (error instanceof ApiError && [402, 503].includes(error.status))
          speechServiceUnavailable.current = true
        if (next.browserTranscript.trim().length >= 2 && latest.current.questionId === next.questionId) {
          latest.current.onTranscript(next.browserTranscript)
          setNotice(
            'Used browser speech recognition because server transcription is unavailable. Review the transcript before submitting.',
          )
        } else setError(message(error))
      }
    } finally {
      if (mounted.current) {
        setTranscribing(false)
        latest.current.onState({
          busy: false,
          recording: false,
          seconds: next.seconds,
          questionId: next.questionId,
        })
      }
    }
  }
  async function finish() {
    const session = capture.current
    if (!session) return
    capture.current = null
    clearTimers()
    setRecording(false)
    setTranscribing(true)
    const seconds = Math.min(180, Math.max(1, Math.round((Date.now() - session.started) / 1000)))
    try {
      if (session.video.state !== 'inactive') session.video.stop()
      if (session.audio.state !== 'inactive') session.audio.stop()
      const [blob, audio, browserTranscript] = await Promise.all([
        session.videoResult,
        session.audioResult,
        finishBrowserSpeech(),
      ])
      if (!mounted.current) return
      if (!blob.size || !audio.size)
        throw new Error('The recording was empty. Check your microphone and try again.')
      if (blob.size > 32 * 1024 * 1024 || audio.size > 3 * 1024 * 1024)
        throw new Error('This recording is too large. Record a shorter answer.')
      if (currentUrl.current) URL.revokeObjectURL(currentUrl.current)
      const url = URL.createObjectURL(blob)
      currentUrl.current = url
      const next: VideoTake = {
        id: `${session.interviewId}:${session.questionId}`,
        interviewId: session.interviewId,
        questionId: session.questionId,
        blob,
        audio,
        browserTranscript,
        seconds,
        createdAt: new Date().toISOString(),
        url,
      }
      setTake(next)
      try {
        await saveRecording(next)
      } catch {
        if (mounted.current)
          setNotice(
            'This browser could not save the video for later. Download your recording before leaving this page.',
          )
      }
      await transcribe(next)
    } catch (error) {
      if (mounted.current) setError(message(error))
    } finally {
      if (mounted.current) {
        setTranscribing(false)
        latest.current.onState({ busy: false, recording: false, seconds, questionId: session.questionId })
      }
    }
  }
  function startRecording() {
    const source = activeStream.current
    if (!source || recording || transcribing || cameraOff || muted) return
    setError('')
    setNotice('')
    latest.current.onRecordStart()
    try {
      const videoType = recorderType(['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'])
      const audioType = recorderType(['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'])
      if (!videoType || !audioType)
        throw new Error(
          'This browser cannot record this camera and microphone combination. Try Safari or Chrome, or use a typed answer.',
        )
      const video = new MediaRecorder(source, {
        mimeType: videoType,
        videoBitsPerSecond: 650_000,
        audioBitsPerSecond: 48_000,
      })
      const audio = new MediaRecorder(new MediaStream(source.getAudioTracks()), {
        mimeType: audioType,
        audioBitsPerSecond: 48_000,
      })
      const session = {
        video,
        audio,
        videoResult: captureResult(video),
        audioResult: captureResult(audio),
        started: Date.now(),
        questionId: callbacks.questionId,
        interviewId: callbacks.interviewId,
      }
      capture.current = session
      video.start(1000)
      audio.start(1000)
      startBrowserSpeech()
      setElapsed(0)
      setRecording(true)
      latest.current.onState({ busy: true, recording: true, questionId: session.questionId })
      timer.current = setInterval(() => {
        if (mounted.current) setElapsed(Math.min(180, Math.floor((Date.now() - session.started) / 1000)))
      }, 1000)
      deadline.current = setTimeout(() => {
        if (mounted.current) {
          setNotice('The three-minute limit was reached. Your answer is ready to review.')
          void finish()
        }
      }, 180_000)
    } catch (error) {
      const session = capture.current
      capture.current = null
      if (session?.video.state !== 'inactive') session?.video.stop()
      if (session?.audio.state !== 'inactive') session?.audio.stop()
      clearTimers()
      setRecording(false)
      latest.current.onState({ busy: false, recording: false })
      setError(message(error))
    }
  }
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      if (speechDeadline.current) clearTimeout(speechDeadline.current)
      if (recognition.current) {
        recognition.current.onresult = null
        recognition.current.onend = null
        recognition.current.onerror = null
        recognition.current.abort()
        recognition.current = null
      }
      resolveSpeech.current?.()
      abort.current?.abort()
      clearTimers()
      const session = capture.current
      capture.current = null
      if (session?.video.state !== 'inactive') session?.video.stop()
      if (session?.audio.state !== 'inactive') session?.audio.stop()
      stopTracks(activeStream.current)
      if (currentUrl.current) URL.revokeObjectURL(currentUrl.current)
    }
  }, [])
  return {
    stream,
    connecting,
    recording,
    transcribing,
    elapsed,
    error,
    notice,
    cameraOff,
    muted,
    facing,
    devices,
    cameraId,
    microphoneId,
    take: take?.questionId === callbacks.questionId ? take : null,
    supported,
    serverTranscriptionEnabled,
    browserSpeechSupported,
    connect,
    disconnect,
    toggleCamera,
    toggleMicrophone,
    startRecording,
    finish,
    transcribe,
  }
}
