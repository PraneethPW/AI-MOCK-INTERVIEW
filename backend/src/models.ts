export type Mode = 'ai' | 'practice'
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
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}
