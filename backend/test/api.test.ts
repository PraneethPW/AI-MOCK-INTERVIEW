import { before, after, test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import Database from 'better-sqlite3'
import { spawn, type ChildProcess } from 'node:child_process'
import { readFile, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Interview, Resume } from '../src/models.js'
const directory = await mkdtemp(join(tmpdir(), 'interprepai-test-'))
const port = 5099
const base = `http://127.0.0.1:${port}/api`
let server: ChildProcess
let cookie = ''
let ownerId = ''
let otherCookie = ''
let saved: Resume
let session: Interview
const fixture = await readFile(new URL('./fixtures/resume.txt', import.meta.url), 'utf8')
async function start() {
  server = spawn(process.execPath, ['--import', 'tsx', 'src/server.ts'], {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    env: {
      ...process.env,
      PORT: String(port),
      DATABASE_URL: '',
      OPENROUTER_API_KEY: '',
      SQLITE_PATH: join(directory, 'test.sqlite'),
      NODE_ENV: 'test',
      CLIENT_URL: 'http://127.0.0.1:5188',
    },
    stdio: 'pipe',
  })
  let output = ''
  server.stdout?.on('data', (d) => (output += String(d)))
  server.stderr?.on('data', (d) => (output += String(d)))
  for (let n = 0; n < 100; n++) {
    try {
      if ((await fetch(`${base}/health`)).ok) return
    } catch {
      /* Wait for server startup. */
    }
    await new Promise((r) => setTimeout(r, 60))
  }
  throw new Error(`Test server did not start: ${output}`)
}
async function stop() {
  if (!server || server.exitCode !== null) return
  await new Promise<void>((resolve) => {
    server.once('exit', () => resolve())
    server.kill('SIGTERM')
  })
}
async function call(path: string, body?: unknown, method = body ? 'POST' : 'GET', overrideCookie = cookie) {
  const res = await fetch(base + path, {
    method,
    headers: {
      ...(overrideCookie ? { Cookie: overrideCookie } : {}),
      ...(body && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
  })
  if (overrideCookie === cookie && res.headers.get('set-cookie'))
    cookie = res.headers.get('set-cookie')!.split(';')[0]
  return { status: res.status, body: await res.json(), headers: res.headers }
}
before(start)
after(async () => {
  await stop()
  await rm(directory, { recursive: true, force: true })
})
test('anonymous and legacy guest sessions cannot access a workspace', async () => {
  assert.equal((await call('/auth/me')).body, null)
  for (const path of ['/resumes', '/interviews']) assert.equal((await call(path)).status, 401)
  assert.equal((await call('/resumes', { resumeText: fixture })).status, 401)
  assert.equal((await call('/auth/guest', {}, 'POST')).status, 404)
  const token = randomBytes(32).toString('hex')
  const db = new Database(join(directory, 'test.sqlite'))
  try {
    db.prepare('INSERT INTO interprepai_sessions(token_hash, owner, expires_at) VALUES (?, ?, ?)').run(
      createHash('sha256').update(token).digest('hex'),
      randomUUID(),
      new Date(Date.now() + 60_000).toISOString(),
    )
  } finally {
    db.close()
  }
  const legacy = `interprepai_session=${token}`
  assert.equal((await call('/auth/me', undefined, 'GET', legacy)).body, null)
  assert.equal((await call('/resumes', undefined, 'GET', legacy)).status, 401)
})
test('registration creates a personal account with HttpOnly session cookies', async () => {
  const signup = await call('/auth/signup', {
    name: 'Test Candidate',
    email: 'test@example.com',
    password: 'a-long-test-password',
  })
  assert.equal(signup.status, 201)
  ownerId = signup.body.id
  assert.equal(signup.body.email, 'test@example.com')
  assert.match(signup.headers.get('set-cookie')!, /HttpOnly/i)
  assert.match(signup.headers.get('set-cookie')!, /SameSite=Lax/i)
  assert.equal((await call('/auth/me')).body.id, ownerId)
})
test('invalid, oversized, unreadable and scanned resume uploads are rejected', async () => {
  const bad = new FormData()
  bad.set('resume', new Blob(['not a pdf']), 'fake.pdf')
  assert.equal((await call('/resumes', bad)).status, 400)
  const unsupported = new FormData()
  unsupported.set('resume', new Blob(['text']), 'resume.exe')
  assert.equal((await call('/resumes', unsupported)).status, 400)
  const big = new FormData()
  big.set('resume', new Blob([new Uint8Array(5 * 1024 * 1024 + 1)]), 'big.txt')
  const oversized = await call('/resumes', big)
  assert.equal(oversized.status, 400)
  assert.match(oversized.body.message, /5 MB/)
  assert.equal((await call('/resumes', { resumeText: 'too short' })).status, 422)
  assert.equal((await call('/resumes', { resumeText: 'x'.repeat(40001) })).status, 400)
})
test('PDF, DOCX, TXT and pasted resumes extract actual content', async () => {
  for (const extension of ['pdf', 'docx', 'txt']) {
    const data = new FormData()
    data.set(
      'resume',
      new Blob([await readFile(new URL(`./fixtures/resume.${extension}`, import.meta.url))]),
      `resume.${extension}`,
    )
    const result = await call('/resumes', data)
    assert.equal(result.status, 201, `${extension}: ${result.body.message}`)
    assert.match(result.body.text, /PostgreSQL/)
    assert.ok(result.body.skills.includes('React'))
    assert.equal(result.body.mode, 'practice')
  }
  const pasted = await call('/resumes', { resumeText: fixture, targetRole: 'Software Engineer' })
  assert.equal(pasted.status, 201)
  saved = pasted.body
})
test('resume grounded questions adapt to answers and retries are idempotent', async () => {
  const created = await call('/interviews', {
    resumeId: saved.id,
    role: 'Software Engineer',
    length: 4,
    difficulty: 'intermediate',
  })
  assert.equal(created.status, 201)
  session = created.body
  assert.ok(session.questions[0].grounding.length > 0)
  const payload = {
    questionId: session.questions[0].id,
    requestId: crypto.randomUUID(),
    text: 'I used a retry queue with idempotency keys and version checks for optimistic updates. I measured the impact with controlled network disconnect tests.',
  }
  const answered = await call(`/interviews/${session.id}/answers`, payload)
  assert.equal(answered.status, 200)
  session = answered.body
  assert.equal(session.questions[1].type, 'follow-up')
  assert.match(session.questions[1].text, /retry queue/)
  assert.equal(session.answers[0].feedback.score, null)
  const replay = await call(`/interviews/${session.id}/answers`, payload)
  assert.equal(replay.body.answers.length, 1)
  assert.equal(replay.body.questions.length, 2)
  const stale = await call(`/interviews/${session.id}/answers`, {
    ...payload,
    requestId: crypto.randomUUID(),
  })
  assert.equal(stale.status, 409)
})
test('all sessions and resumes are scoped to their owner', async () => {
  const other = await call(
    '/auth/signup',
    { name: 'Other Candidate', email: 'other@example.com', password: 'another-test-password' },
    'POST',
    '',
  )
  assert.equal(other.status, 201)
  otherCookie = other.headers.get('set-cookie')!.split(';')[0]
  assert.equal((await call(`/interviews/${session.id}`, undefined, 'GET', otherCookie)).status, 404)
  assert.equal((await call(`/interviews/${session.id}`, undefined, 'DELETE', otherCookie)).status, 404)
  assert.equal((await call(`/interviews/${session.id}/complete`, {}, 'POST', otherCookie)).status, 404)
  assert.equal((await call(`/resumes/${saved.id}`, undefined, 'DELETE', otherCookie)).status, 404)
  assert.equal((await call('/interviews', undefined, 'GET', otherCookie)).body.length, 0)
  assert.equal((await call('/resumes', undefined, 'GET', otherCookie)).body.length, 0)
  assert.equal((await call('/auth/me', undefined, 'GET', otherCookie)).body.email, 'other@example.com')
  assert.equal(
    (
      await call(
        '/interviews',
        { resumeId: saved.id, role: 'Software Engineer', length: 4 },
        'POST',
        otherCookie,
      )
    ).status,
    404,
  )
})
test('video sessions validate metadata and protect audio transcription by ownership', async () => {
  assert.equal(session.format, 'video')
  const body = new FormData()
  body.set(
    'audio',
    new Blob([Buffer.concat([Buffer.from('1a45dfa3', 'hex'), Buffer.alloc(44)])], { type: 'audio/webm' }),
    'answer.webm',
  )
  body.set('questionId', session.questions.at(-1)!.id)
  const own = await call(`/interviews/${session.id}/transcribe`, body)
  assert.equal(own.status, 503)
  assert.equal((await call(`/interviews/${session.id}/transcribe`, body, 'POST', otherCookie)).status, 404)
  const invalid = new FormData()
  invalid.set('audio', new Blob(['bad'], { type: 'audio/webm' }), 'answer.webm')
  invalid.set('questionId', session.questions.at(-1)!.id)
  assert.equal((await call(`/interviews/${session.id}/transcribe`, invalid)).status, 400)
  assert.equal(
    (
      await call(`/interviews/${session.id}/answers`, {
        questionId: session.questions.at(-1)!.id,
        requestId: crypto.randomUUID(),
        text: 'Recorded answer metadata must be bounded.',
        inputMethod: 'video',
        recordedSeconds: 181,
      })
    ).status,
    400,
  )
})
test('session bounds, persistent reports, deletion guards and completion retries', async () => {
  assert.equal((await call(`/resumes/${saved.id}`, undefined, 'DELETE')).status, 409)
  for (let i = 1; i < 4; i++) {
    const result = await call(`/interviews/${session.id}/answers`, {
      questionId: session.questions.at(-1)!.id,
      requestId: crypto.randomUUID(),
      text: `My contribution in stage ${i} was to implement version checks, test concurrent changes and document the measured result for the team.`,
    })
    assert.equal(result.status, 200)
    session = result.body
  }
  assert.equal(session.status, 'ready')
  assert.equal(session.questions.length, 4)
  const finished = await call(`/interviews/${session.id}/complete`, {}, 'POST')
  assert.equal(finished.status, 200)
  session = finished.body
  assert.equal(session.status, 'completed')
  assert.equal(session.report?.score, null)
  assert.equal(session.report?.mode, 'practice')
  assert.equal((await call(`/interviews/${session.id}/complete`, {}, 'POST')).body.version, session.version)
  assert.equal(
    (
      await call(`/interviews/${session.id}/answers`, {
        questionId: session.questions.at(-1)!.id,
        requestId: crypto.randomUUID(),
        text: 'An extra answer should not be accepted.',
      })
    ).status,
    409,
  )
  await stop()
  await start()
  assert.equal((await call(`/interviews/${session.id}`)).body.report.summary, session.report!.summary)
})
test('logout revokes the session and login restores only the account workspace', async () => {
  assert.equal((await call('/auth/me')).body.id, ownerId)
  assert.ok((await call('/interviews')).body.some((i: Interview) => i.id === session.id))
  const old = cookie
  await call('/auth/logout', {}, 'POST')
  cookie = ''
  assert.equal((await call('/interviews', undefined, 'GET', old)).status, 401)
  assert.equal(
    (await call('/auth/login', { email: 'test@example.com', password: 'incorrect-password' })).status,
    401,
  )
  assert.equal(
    (await call('/auth/login', { email: 'test@example.com', password: 'a-long-test-password' })).status,
    200,
  )
  assert.equal((await call(`/interviews/${session.id}`)).status, 200)
})
test('cross site writes and invalid schemas are rejected', async () => {
  const response = await fetch(`${base}/auth/logout`, {
    method: 'POST',
    headers: { Cookie: cookie, Origin: 'https://untrusted.example' },
  })
  assert.equal(response.status, 403)
  assert.equal((await call('/interviews', { resumeId: saved.id, role: 'x', length: 999 })).status, 400)
  assert.equal((await call('/interviews/not-a-uuid')).status, 400)
})
