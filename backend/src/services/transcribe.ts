import { HttpError } from '../models.js'

export function audioFormat(buffer: Buffer, mime: string): string {
  if (buffer.length < 32)
    throw new HttpError(400, 'The recording is empty or too short. Record your answer again.')
  const header = buffer.subarray(0, 12)
  if (/audio\/(webm|ogg)/.test(mime)) {
    if (header.subarray(0, 4).toString('hex') === '1a45dfa3' && mime.includes('webm')) return 'webm'
    if (header.subarray(0, 4).toString() === 'OggS' && mime.includes('ogg')) return 'ogg'
  }
  if (/audio\/(mp4|m4a|x-m4a)/.test(mime) && header.subarray(4, 8).toString() === 'ftyp') return 'm4a'
  if (
    /audio\/(wav|wave|x-wav)/.test(mime) &&
    header.subarray(0, 4).toString() === 'RIFF' &&
    header.subarray(8, 12).toString() === 'WAVE'
  )
    return 'wav'
  throw new HttpError(
    400,
    'This recording format could not be read. Record again using this browser’s microphone.',
  )
}

export async function transcribeAudio(buffer: Buffer, mime: string): Promise<string> {
  const format = audioFormat(buffer, mime)
  if (!process.env.OPENROUTER_API_KEY)
    throw new HttpError(
      503,
      'Speech transcription is unavailable in practice mode. You can replay your recording and type the answer below.',
    )
  try {
    const response = await fetch('https://openrouter.ai/api/v1/audio/transcriptions', {
      method: 'POST',
      signal: AbortSignal.timeout(55_000),
      headers: {
        Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
        'X-OpenRouter-Title': 'INTERPREPAI',
      },
      body: JSON.stringify({
        model: process.env.OPENROUTER_TRANSCRIPTION_MODEL || 'openai/whisper-1',
        input_audio: { data: buffer.toString('base64'), format },
        response_format: 'json',
      }),
    })
    if (response.status === 402)
      throw new HttpError(
        402,
        'Server speech transcription is unavailable. Your video is saved. Use browser dictation or enter the transcript below, then submit your answer.',
      )
    if (!response.ok) throw new Error('Speech provider unavailable')
    const result = (await response.json()) as { text?: unknown }
    if (typeof result.text !== 'string' || result.text.trim().length < 2)
      throw new HttpError(
        422,
        'No clear speech was detected. Check that your microphone is unmuted and try recording again.',
      )
    if (result.text.length > 6000)
      throw new HttpError(
        422,
        'This answer is too long. Record a shorter answer, or enter a concise transcript below.',
      )
    return result.text.trim()
  } catch (error) {
    if (error instanceof HttpError) throw error
    throw new HttpError(
      502,
      'Speech transcription could not finish. Your recording is still available on this device. Retry transcription or enter the transcript below.',
    )
  }
}
