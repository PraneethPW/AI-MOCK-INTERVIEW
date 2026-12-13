import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { rateLimit } from 'express-rate-limit'
import multer from 'multer'
import { ZodError } from 'zod'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { authRouter, identityMiddleware } from './routes/auth.js'
import { workspaceRouter } from './routes/workspace.js'
import { closeStore, initializeStore, storageDriver } from './db/store.js'
import { aiConfigured } from './services/ai.js'
import { HttpError } from './models.js'

await initializeStore()
const app = express()
app.disable('x-powered-by')
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY))
const origins = new Set(
  (process.env.CLIENT_URL || 'http://127.0.0.1:5188,http://localhost:5188').split(',').map((s) => s.trim()),
)
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        'script-src': ["'self'"],
        'style-src': ["'self'", "'unsafe-inline'"],
        'font-src': ["'self'"],
        'img-src': ["'self'", 'data:'],
        'media-src': ["'self'", 'blob:'],
        'connect-src': ["'self'"],
        'upgrade-insecure-requests': process.env.NODE_ENV === 'production' ? [] : null,
      },
    },
    crossOriginEmbedderPolicy: false,
  }),
)
app.use(
  cors({
    origin(origin, cb) {
      cb(null, !origin || origins.has(origin))
    },
    credentials: true,
  }),
)
app.use(
  '/api',
  rateLimit({
    windowMs: 60_000,
    limit: 180,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message: 'Too many requests. Try again in a minute.' },
  }),
)
app.use(express.json({ limit: '100kb' }))
app.use('/api', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store')
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    const origin = req.headers.origin
    if (origin && !origins.has(origin)) return next(new HttpError(403, 'This origin is not allowed.'))
    if (req.headers['sec-fetch-site'] === 'cross-site')
      return next(new HttpError(403, 'Cross-site requests are not allowed.'))
  }
  next()
})
app.get('/api/health', (_req, res) =>
  res.json({
    ok: true,
    service: 'interprepai',
    mode: aiConfigured() ? 'ai' : 'practice',
    storage: storageDriver,
  }),
)
app.use('/api', identityMiddleware)
app.use('/api/auth', authRouter)
app.use('/api', workspaceRouter)
app.use('/api', (_req, res) => res.status(404).json({ message: 'API route not found.' }))
const web = fileURLToPath(new URL('../../frontend/dist', import.meta.url))
if (existsSync(web)) {
  app.use(express.static(web, { maxAge: '1h' }))
  app.get('/{*path}', (_req, res) => res.sendFile('index.html', { root: web }))
}
app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (error instanceof ZodError)
    return res
      .status(400)
      .json({ message: error.issues.map((i) => `${i.path.join('.') || 'Input'}: ${i.message}`).join('; ') })
  if (error instanceof multer.MulterError)
    return res.status(400).json({
      message:
        error.code === 'LIMIT_FILE_SIZE'
          ? _req.path.endsWith('/transcribe')
            ? 'Audio recordings must be 3 MB or smaller.'
            : 'Your resume must be 5 MB or smaller.'
          : 'The upload could not be accepted. Use one PDF, DOCX, or TXT file.',
    })
  if (error instanceof HttpError) return res.status(error.status).json({ message: error.message })
  if (error instanceof SyntaxError) return res.status(400).json({ message: 'The request body is invalid.' })
  console.error('Request failed.', error instanceof Error ? error.name : 'unknown-error')
  res
    .status(500)
    .json({ message: 'Something went wrong. Your previous progress is saved. Please try again.' })
})
const server = app.listen(Number(process.env.PORT || 5050), '0.0.0.0', () =>
  console.log(
    `INTERPREPAI API ready on port ${process.env.PORT || 5050} (${storageDriver}, ${aiConfigured() ? 'AI' : 'practice'} mode)`,
  ),
)
for (const signal of ['SIGTERM', 'SIGINT'])
  process.on(signal, () => {
    server.close(() => {
      void closeStore().then(() => process.exit(0))
    })
  })
