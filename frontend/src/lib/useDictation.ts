import { useEffect, useRef, useState } from 'react'
type SpeechResult = { isFinal: boolean; 0: { transcript: string } }
type SpeechEvent = { results: ArrayLike<SpeechResult> }
type Recognition = {
  continuous: boolean
  interimResults: boolean
  lang: string
  onresult: ((event: SpeechEvent) => void) | null
  onend: (() => void) | null
  onerror: ((event: { error: string }) => void) | null
  start: () => void
  abort: () => void
  stop: () => void
}
declare global {
  interface Window {
    SpeechRecognition?: new () => Recognition
    webkitSpeechRecognition?: new () => Recognition
  }
}
export function useDictation() {
  const [listening, setListening] = useState(false)
  const [error, setError] = useState('')
  const instance = useRef<Recognition | null>(null)
  const supported = Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)
  function stop() {
    if (instance.current) {
      instance.current.onresult = null
      instance.current.onend = null
      instance.current.abort()
      instance.current = null
    }
    setListening(false)
  }
  function start(current: string, onText: (text: string) => void) {
    const Constructor = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!Constructor) return
    stop()
    setError('')
    const recognition = new Constructor()
    instance.current = recognition
    recognition.continuous = true
    recognition.interimResults = true
    recognition.lang = 'en-US'
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((r) => r[0].transcript)
        .join(' ')
      onText(`${current}${current ? ' ' : ''}${transcript}`.slice(0, 6000))
    }
    recognition.onend = () => setListening(false)
    recognition.onerror = (event) => {
      setListening(false)
      setError(
        event.error === 'not-allowed'
          ? 'Microphone permission was denied. You can continue by typing.'
          : 'Dictation stopped. Review your text or continue typing.',
      )
    }
    try {
      recognition.start()
      setListening(true)
    } catch {
      setError('Dictation could not start. You can continue by typing.')
    }
  }
  useEffect(
    () => () => {
      instance.current?.abort()
    },
    [],
  )
  return { supported, listening, error, start, stop }
}
