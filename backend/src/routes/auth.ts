import { Router, type Request, type Response, type NextFunction } from 'express'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { rateLimit } from 'express-rate-limit'
import { sql } from '../db/store.js'
import { HttpError } from '../models.js'

export type Identity = { id: string; name: string; email: string | null; guest: boolean }
declare global {
  namespace Express {
    interface Request {
      identity?: Identity
    }
  }
}
const cookieName = 'interprepai_session'
const lifetime = 30 * 24 * 60 * 60 * 1000
const hash = (token: string) => createHash('sha256').update(token).digest('hex')
function readToken(req: Request) {
  return req.headers.cookie
    ?.split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${cookieName}=`))
    ?.slice(cookieName.length + 1)
}
function setCookie(res: Response, token: string) {
  res.cookie(cookieName, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: lifetime,
    path: '/',
  })
}
export async function identityMiddleware(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = readToken(req)
    if (token && /^[a-f0-9]{64}$/.test(token)) {
      const rows = await sql<{ owner: string; name: string | null; email: string | null }>(
        'SELECT s.owner, a.name, a.email FROM interprepai_sessions s LEFT JOIN interprepai_accounts a ON a.id = s.owner WHERE s.token_hash = ? AND s.expires_at > ?',
        [hash(token), new Date().toISOString()],
      )
      if (rows[0])
        req.identity = {
          id: rows[0].owner,
          name: rows[0].name || 'Your workspace',
          email: rows[0].email,
          guest: !rows[0].email,
        }
    }
    next()
  } catch (error) {
    next(error)
  }
}
export function requireIdentity(req: Request, _res: Response, next: NextFunction) {
  if (!req.identity)
    return next(new HttpError(401, 'Your session expired. Open the workspace to start again.'))
  next()
}
async function newSession(req: Request, res: Response, owner: string) {
  const token = randomBytes(32).toString('hex')
  await sql('INSERT INTO interprepai_sessions(token_hash, owner, expires_at) VALUES (?, ?, ?)', [
    hash(token),
    owner,
    new Date(Date.now() + lifetime).toISOString(),
  ])
  const previous = readToken(req)
  if (previous) await sql('DELETE FROM interprepai_sessions WHERE token_hash = ?', [hash(previous)])
  setCookie(res, token)
}
const router = Router()
router.get('/me', (req, res) => res.json(req.identity || null))
router.post('/guest', async (req, res) => {
  if (req.identity) return res.json(req.identity)
  const identity: Identity = { id: randomUUID(), name: 'Your workspace', email: null, guest: true }
  await newSession(req, res, identity.id)
  res.status(201).json(identity)
})
const credentials = z.object({
  email: z
    .email()
    .max(254)
    .transform((s) => s.toLowerCase().trim()),
  password: z.string().min(8).max(128),
})
const authLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many attempts. Try again in 15 minutes.' },
})
router.post('/signup', authLimit, async (req, res) => {
  const input = credentials.extend({ name: z.string().trim().min(2).max(80) }).parse(req.body)
  if ((await sql('SELECT id FROM interprepai_accounts WHERE email = ?', [input.email])).length)
    throw new HttpError(409, 'An account with this email already exists. Sign in instead.')
  const id = req.identity?.guest ? req.identity.id : randomUUID()
  const passwordHash = await bcrypt.hash(input.password, 12)
  // ON CONFLICT also handles simultaneous signup requests without leaking DB errors.
  const added = await sql(
    'INSERT INTO interprepai_accounts(id, email, name, password_hash) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING RETURNING id',
    [id, input.email, input.name, passwordHash],
  )
  if (!added.length) throw new HttpError(409, 'An account already exists. Sign in instead.')
  await newSession(req, res, id)
  res.status(201).json({ id, name: input.name, email: input.email, guest: false })
})
router.post('/login', authLimit, async (req, res) => {
  const input = credentials.parse(req.body)
  const [account] = await sql<{ id: string; name: string; email: string; password_hash: string }>(
    'SELECT * FROM interprepai_accounts WHERE email = ?',
    [input.email],
  )
  if (!account || !(await bcrypt.compare(input.password, account.password_hash)))
    throw new HttpError(401, 'The email or password is incorrect.')
  if (req.identity?.guest)
    await sql('UPDATE interprepai_documents SET owner = ? WHERE owner = ?', [account.id, req.identity.id])
  await newSession(req, res, account.id)
  res.json({ id: account.id, name: account.name, email: account.email, guest: false })
})
router.post('/logout', async (req, res) => {
  const token = readToken(req)
  if (token) await sql('DELETE FROM interprepai_sessions WHERE token_hash = ?', [hash(token)])
  res.clearCookie(cookieName, { path: '/' })
  res.json({ ok: true })
})
export { router as authRouter }
