import { test, mock, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import type { Interview, Resume } from '../src/models.js'
import { evaluateTurn, firstQuestion } from '../src/services/ai.js'
process.env.OPENROUTER_API_KEY = 'test-key-not-a-real-credential'
const resume = {
  text: 'Designed a Node.js API with PostgreSQL indexes and built a React app.',
  skills: ['React', 'PostgreSQL'],
  highlights: ['Built a React app.'],
} as Resume
const interview = {
  role: 'Software Engineer',
  difficulty: 'intermediate',
  jobDescription: 'Build accessible applications.',
  length: 4,
  questions: [
    {
      id: 'q1',
      type: 'project',
      text: 'How did you build the React app?',
      focus: 'project',
      grounding: 'Built a React app.',
    },
  ],
  answers: [],
} as unknown as Interview
const text = 'I used a retry queue with idempotency keys to avoid duplicate writes.'
const feedback = {
  score: 80,
  strengths: ['Explained the design.'],
  improvements: ['Give a measured result.'],
}
afterEach(() => mock.restoreAll())
function response(value: unknown) {
  return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(value) } }] }), {
    headers: { 'Content-Type': 'application/json' },
  })
}
test('AI follow-up must quote the actual answer, and a valid response preserves AI mode', async () => {
  mock.method(globalThis, 'fetch', async (_url: unknown, options: RequestInit) => {
    const body = JSON.parse(options.body as string)
    const context = JSON.parse(body.messages[1].content)
    assert.equal(context.candidateAnswer, text)
    assert.equal(context.jobDescription, interview.jobDescription)
    assert.equal(body.response_format.type, 'json_schema')
    return response({
      feedback,
      nextQuestion: {
        text: 'How did your retry queue with idempotency keys handle reconnects?',
        type: 'follow-up',
        focus: 'Reliability',
        grounding: 'retry queue with idempotency keys',
      },
    })
  })
  const result = await evaluateTurn(resume, interview, text)
  assert.equal(result.mode, 'ai')
  assert.equal(result.feedback.score, 80)
  assert.equal(result.nextQuestion?.type, 'follow-up')
})
test('an unrelated AI question is rejected even when it is labelled follow-up', async () => {
  const fn = mock.method(globalThis, 'fetch', async () =>
    response({
      feedback,
      nextQuestion: {
        text: 'How did PostgreSQL indexes improve latency?',
        type: 'follow-up',
        focus: 'Database',
        grounding: 'PostgreSQL indexes',
      },
    }),
  )
  const result = await evaluateTurn(resume, interview, text)
  assert.equal(fn.mock.callCount(), 2)
  assert.equal(result.mode, 'practice')
  assert.equal(result.feedback.score, null)
  assert.ok(result.nextQuestion?.text.includes('retry queue'))
})
test('provider failures fall back without a fabricated score or an unbounded retry', async () => {
  const fn = mock.method(globalThis, 'fetch', async () => new Response('{}', { status: 429 }))
  const result = await evaluateTurn(resume, interview, text)
  assert.equal(fn.mock.callCount(), 1)
  assert.equal(result.mode, 'practice')
  assert.equal(result.feedback.score, null)
})
test('first AI question uses a single focused question', async () => {
  const fn = mock.method(globalThis, 'fetch', async () =>
    response({
      text: 'What did you build? Why did you build it?',
      type: 'project',
      focus: 'Project',
      grounding: 'Built a React app.',
    }),
  )
  const result = await firstQuestion(resume, interview, '')
  assert.equal(fn.mock.callCount(), 2)
  assert.equal(result.mode, 'practice')
})
test('the last answer cannot create an additional AI question', async () => {
  const final = {
    ...interview,
    answers: Array.from({ length: 3 }, (_, i) => ({
      id: String(i),
      questionId: 'q1',
      text: 'An earlier answer.',
    })),
  } as Interview
  mock.method(globalThis, 'fetch', async () => response({ feedback, nextQuestion: null }))
  const result = await evaluateTurn(resume, final, text)
  assert.equal(result.mode, 'ai')
  assert.equal(result.nextQuestion, null)
})
