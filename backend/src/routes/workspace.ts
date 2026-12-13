import { Router } from 'express'
import { randomUUID } from 'node:crypto'
import multer from 'multer'
import { z } from 'zod'
import { rateLimit } from 'express-rate-limit'
import { createDocument, getDocument, listDocuments, saveDocument, sql } from '../db/store.js'
import { requireIdentity } from './auth.js'
import { HttpError, type Resume, type Interview } from '../models.js'
import { analyzeResume, buildReport, evaluateTurn, firstQuestion } from '../services/ai.js'
import { extractResume } from '../services/extract.js'
import { transcribeAudio } from '../services/transcribe.js'

const router = Router()
router.use(requireIdentity)
const aiLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req) => req.identity!.id,
  message: { message: 'You have reached the practice limit. Try again in 15 minutes.' },
})
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 3, fieldSize: 50_000 },
  fileFilter(_req, file, cb) {
    cb(null, /\.(pdf|docx|txt)$/i.test(file.originalname))
  },
})
const id = z.uuid()
const resumeInput = z.object({
  resumeText: z.string().max(40_000).optional(),
  targetRole: z.string().trim().min(2).max(120).default('Software Engineer'),
})
router.get('/resumes', async (req, res) => res.json(await listDocuments<Resume>(req.identity!.id, 'resume')))
router.post('/resumes', aiLimit, upload.single('resume'), async (req, res) => {
  const input = resumeInput.parse(req.body)
  if (!req.file && !input.resumeText?.trim())
    throw new HttpError(400, 'Upload a PDF, DOCX, or TXT file, or paste your resume.')
  const text = (req.file ? await extractResume(req.file) : input.resumeText!).replace(/\u0000/g, '').trim()
  if (text.length < 80)
    throw new HttpError(
      422,
      'We could not find enough readable text. For scanned PDFs, paste the resume text instead.',
    )
  if (text.length > 40_000) throw new HttpError(400, 'Keep your resume under 40,000 characters.')
  const result = await analyzeResume(text, input.targetRole)
  const resume: Resume = {
    ...result.data,
    id: randomUUID(),
    version: 0,
    sourceName: req.file?.originalname.slice(0, 200) || 'Pasted resume',
    text,
    mode: result.mode,
    createdAt: new Date().toISOString(),
  }
  res.status(201).json(await createDocument(req.identity!.id, 'resume', resume))
})
router.delete('/resumes/:id', async (req, res) => {
  const resumeId = id.parse(req.params.id)
  await getDocument<Resume>(req.identity!.id, 'resume', resumeId)
  const interviews = await listDocuments<Interview>(req.identity!.id, 'interview')
  if (interviews.some((i) => i.resumeId === resumeId && i.status !== 'completed'))
    throw new HttpError(409, 'Finish or delete the active interview for this resume first.')
  await sql('DELETE FROM interprepai_documents WHERE id = ? AND owner = ? AND kind = ?', [
    resumeId,
    req.identity!.id,
    'resume',
  ])
  res.json({ ok: true })
})
router.get('/interviews', async (req, res) =>
  res.json(await listDocuments<Interview>(req.identity!.id, 'interview')),
)
const setup = z.object({
  resumeId: id,
  format: z.enum(['video', 'text']).default('video'),
  role: z.string().trim().min(2).max(120),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']).default('intermediate'),
  length: z.union([z.literal(4), z.literal(6), z.literal(8)]).default(6),
  jobDescription: z.string().max(6000).default(''),
})
router.post('/interviews', aiLimit, async (req, res) => {
  const input = setup.parse(req.body)
  const resume = await getDocument<Resume>(req.identity!.id, 'resume', input.resumeId)
  const interview: Interview = {
    id: randomUUID(),
    version: 0,
    resumeId: resume.id,
    format: input.format,
    role: input.role,
    difficulty: input.difficulty,
    jobDescription: input.jobDescription,
    length: input.length,
    status: 'active',
    questions: [],
    answers: [],
    report: null,
    mode: 'practice',
    createdAt: new Date().toISOString(),
  }
  const generated = await firstQuestion(resume, interview, input.jobDescription)
  interview.questions = [generated.question]
  interview.mode = generated.mode
  res.status(201).json(await createDocument(req.identity!.id, 'interview', interview))
})
router.get('/interviews/:id', async (req, res) =>
  res.json(await getDocument<Interview>(req.identity!.id, 'interview', id.parse(req.params.id))),
)
const busy = new Set<string>()
async function exclusive<T>(key: string, fn: () => Promise<T>) {
  if (busy.has(key)) throw new HttpError(409, 'This session is processing an answer. Please wait a moment.')
  busy.add(key)
  try {
    return await fn()
  } finally {
    busy.delete(key)
  }
}
const audioUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 3 * 1024 * 1024, files: 1, fields: 1, fieldSize: 100 },
})
router.post('/interviews/:id/transcribe', aiLimit, audioUpload.single('audio'), async (req, res) => {
  const interview = await getDocument<Interview>(req.identity!.id, 'interview', id.parse(req.params.id))
  if (interview.status !== 'active') throw new HttpError(409, 'This session is no longer accepting answers.')
  const questionId = id.parse(req.body.questionId)
  if (interview.questions.at(-1)?.id !== questionId)
    throw new HttpError(409, 'This question has changed. Refresh before recording again.')
  if (!req.file) throw new HttpError(400, 'Record an answer before requesting a transcript.')
  const text = await transcribeAudio(req.file.buffer, req.file.mimetype)
  res.json({ text })
})
router.post('/interviews/:id/answers', aiLimit, async (req, res) => {
  const interviewId = id.parse(req.params.id)
  const input = z
    .object({
      questionId: id,
      requestId: id,
      text: z.string().trim().min(10).max(6000),
      inputMethod: z.enum(['video', 'text']).default('text'),
      recordedSeconds: z.number().int().min(1).max(180).optional(),
    })
    .parse(req.body)
  const result = await exclusive(interviewId, async () => {
    const interview = await getDocument<Interview>(req.identity!.id, 'interview', interviewId)
    if (interview.answers.some((a) => a.requestId === input.requestId)) return interview
    if (interview.status !== 'active')
      throw new HttpError(409, 'This interview is ready for review or already completed.')
    if (
      interview.questions.at(-1)?.id !== input.questionId ||
      interview.answers.some((a) => a.questionId === input.questionId)
    )
      throw new HttpError(409, 'This question has already been answered. Refresh to continue.')
    const resume = await getDocument<Resume>(req.identity!.id, 'resume', interview.resumeId)
    const turn = await evaluateTurn(resume, interview, input.text)
    interview.answers.push({
      id: randomUUID(),
      requestId: input.requestId,
      inputMethod: input.inputMethod,
      recordedSeconds: input.inputMethod === 'video' ? input.recordedSeconds : undefined,
      questionId: input.questionId,
      text: input.text,
      feedback: turn.feedback,
      mode: turn.mode,
    })
    if (turn.nextQuestion) interview.questions.push(turn.nextQuestion)
    else interview.status = 'ready'
    interview.mode = turn.mode
    return saveDocument(req.identity!.id, interview)
  })
  res.json(result)
})
router.post('/interviews/:id/complete', aiLimit, async (req, res) => {
  const result = await exclusive(id.parse(req.params.id), async () => {
    const interview = await getDocument<Interview>(req.identity!.id, 'interview', id.parse(req.params.id))
    if (interview.status === 'completed') return interview
    if (!interview.answers.length)
      throw new HttpError(400, 'Answer at least one question to receive feedback.')
    interview.report = await buildReport(interview)
    interview.status = 'completed'
    return saveDocument(req.identity!.id, interview)
  })
  res.json(result)
})
router.delete('/interviews/:id', async (req, res) => {
  const interviewId = id.parse(req.params.id)
  await getDocument<Interview>(req.identity!.id, 'interview', interviewId)
  await sql('DELETE FROM interprepai_documents WHERE id = ? AND owner = ? AND kind = ?', [
    interviewId,
    req.identity!.id,
    'interview',
  ])
  res.json({ ok: true })
})
export { router as workspaceRouter }
