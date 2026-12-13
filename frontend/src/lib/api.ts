export type Mode = 'ai' | 'practice'
export type Identity = { id: string; name: string; email: string | null; guest: boolean }
export type Resume = {
  id: string
  version: number
  name: string
  sourceName: string
  text: string
  skills: string[]
  highlights: string[]
  suggestions: string[]
  summary: string
  mode: Mode
  createdAt: string
}
export type Question = {
  id: string
  text: string
  type: 'project' | 'technical' | 'behavioral' | 'follow-up'
  focus: string
  grounding: string
}
export type Feedback = { score: number | null; strengths: string[]; improvements: string[] }
export type Answer = {
  inputMethod?: 'video' | 'text'
  recordedSeconds?: number
  id: string
  requestId: string
  questionId: string
  text: string
  feedback: Feedback
  mode: Mode
}
export type Report = {
  summary: string
  score: number | null
  strengths: string[]
  improvements: string[]
  nextSteps: string[]
  mode: Mode
}
export type Interview = {
  format?: 'video' | 'text'
  id: string
  version: number
  resumeId: string
  role: string
  difficulty: string
  jobDescription: string
  length: number
  status: 'active' | 'ready' | 'completed'
  questions: Question[]
  answers: Answer[]
  report: Report | null
  mode: Mode
  createdAt: string
}
export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}
export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`/api${path}`, {
    ...options,
    credentials: 'same-origin',
    signal: options.signal || AbortSignal.timeout(90_000),
    headers: {
      ...(options.body && !(options.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  })
  const data = await response
    .json()
    .catch(() => ({ message: 'The server could not be reached. Please try again.' }))
  if (!response.ok) throw new ApiError(response.status, data.message || 'The request could not be completed.')
  return data as T
}
export const post = <T>(path: string, body?: unknown, signal?: AbortSignal) =>
  api<T>(path, {
    method: 'POST',
    signal,
    body: body instanceof FormData ? body : body === undefined ? undefined : JSON.stringify(body),
  })
let identityRequest: Promise<Identity> | undefined
export function ensureWorkspace() {
  identityRequest ??= api<Identity | null>('/auth/me')
    .then((user) => user || post<Identity>('/auth/guest'))
    .catch((error) => {
      identityRequest = undefined
      throw error
    })
  return identityRequest
}
export function resetIdentity() {
  identityRequest = undefined
}
export const message = (error: unknown) =>
  error instanceof Error ? error.message : 'Something went wrong. Please try again.'
export const date = (value: string) =>
  new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value))
export const sampleResume = `Alex Morgan
Software Engineer | alex@example.com

SUMMARY
Software engineer building accessible web applications and dependable backend services.

SKILLS
TypeScript, React, Node.js, PostgreSQL, Redis, Docker, Git

EXPERIENCE
Software Engineer — Northstar Labs, 2023–2025
Built a React and TypeScript customer dashboard used by 2,000 monthly active users.
Designed a Node.js API backed by PostgreSQL. Improved p95 response time from 620ms to 240ms through query indexing and Redis caching.
Led migration of a legacy form flow to accessible components and added integration tests.

PROJECTS
Taskflow — Team collaboration application
Developed real-time task updates with WebSockets, role-based access, and an audit log. Deployed containerized services with Docker.

EDUCATION
Bachelor of Science in Computer Science, 2023`
