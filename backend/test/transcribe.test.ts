import { test, mock, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { audioFormat, transcribeAudio } from '../src/services/transcribe.js'
import { HttpError } from '../src/models.js'
process.env.OPENROUTER_API_KEY = 'test-key-not-a-real-credential'
const webm = Buffer.concat([Buffer.from('1a45dfa3', 'hex'), Buffer.alloc(44)])
afterEach(() => mock.restoreAll())
test('validates browser audio containers and rejects video or renamed binary uploads', () => {
  assert.equal(audioFormat(webm, 'audio/webm;codecs=opus'), 'webm')
  const mp4 = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypM4A '), Buffer.alloc(30)])
  assert.equal(audioFormat(mp4, 'audio/mp4'), 'm4a')
  assert.throws(() => audioFormat(webm, 'video/webm'), HttpError)
  assert.throws(() => audioFormat(Buffer.alloc(64), 'audio/webm'), HttpError)
  assert.throws(() => audioFormat(Buffer.alloc(4), 'audio/mp4'), HttpError)
})
test('transcribes audio through the server-only provider and returns the actual transcript', async () => {
  mock.method(globalThis, 'fetch', async (url: unknown, options: RequestInit) => {
    assert.equal(url, 'https://openrouter.ai/api/v1/audio/transcriptions')
    const payload = JSON.parse(options.body as string)
    assert.equal(payload.input_audio.format, 'webm')
    assert.equal(payload.input_audio.data, webm.toString('base64'))
    return new Response(JSON.stringify({ text: ' I designed a reliable API with idempotency keys. ' }), {
      status: 200,
    })
  })
  assert.equal(await transcribeAudio(webm, 'audio/webm'), 'I designed a reliable API with idempotency keys.')
})
test('silence and provider errors do not invent a candidate answer', async () => {
  mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({ text: '' }), { status: 200 }))
  await assert.rejects(
    () => transcribeAudio(webm, 'audio/webm'),
    (error: unknown) => error instanceof HttpError && error.status === 422,
  )
  mock.restoreAll()
  mock.method(globalThis, 'fetch', async () => new Response('{}', { status: 429 }))
  await assert.rejects(
    () => transcribeAudio(webm, 'audio/webm'),
    (error: unknown) => error instanceof HttpError && error.status === 502,
  )
})
