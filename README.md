# INTERPREPAI

**AI Resume and Interview Platform** — turn a resume into a focused interview, with questions about real experience, answer-aware follow-ups, and practical feedback.

## What’s included

- An ivory, deep green, and lime identity with a CSS 3D orbital scene, animated graphics, scroll reveals, scroll progress, mobile layouts, and reduced-motion support.
- Resume analysis from PDF, DOCX, TXT, or pasted text. Review extracted content, detected skills, experience, and improvement suggestions before starting.
- Interviews tailored to a resume, role, experience level, and optional job description. Choose 4, 6, or 8 questions, including follow-ups.
- One question at a time. Each answer is evaluated with full conversation context; the next question follows up on the answer or explores another resume topic.
- Video interviews using a computer webcam or phone camera, with front/rear camera switching, microphone controls, spoken questions, and recorded answers. Typed practice remains available.
- Browser speech recognition captures a transcript during video answers. Review it before submitting; nothing submits automatically.
- Saved sessions, draft recovery within a browser tab, early completion, per-answer feedback, and downloadable Markdown reports.
- Account-only personal workspaces. Log in or register before uploading a resume or starting an interview. Resumes, interviews, and reports are isolated by account, with visible logout controls.
- Postgres/Neon for hosted environments, with persistent SQLite for local development. No database account is required to try the app.
- Explicit practice mode when AI is missing or unavailable. Local observations never invent numerical AI scores, ATS scores, camera measurements, or hiring decisions.

## Local setup

Use **Node 24 LTS** (Node 22.13+ also meets the package engine requirement).

```sh
npm ci
cp backend/.env.example backend/.env
npm run dev
```

Open **http://127.0.0.1:5188**. The API runs on **http://127.0.0.1:5050** through Vite’s `/api` proxy. Port 5050 avoids the macOS AirPlay service on port 5000.

By default, progress is saved in `backend/data/interprepai.sqlite`. To enable AI, set `OPENROUTER_API_KEY` in `backend/.env`. To use Neon, set `DATABASE_URL`; the application creates its own namespaced tables at startup. No destructive schema reset is needed.

### Server configuration

| Variable | Meaning |
| --- | --- |
| `PORT` | API/production HTTP port; defaults to `5050` |
| `CLIENT_URL` | Allowed frontend origin(s), comma separated; use the exact public HTTPS origin in production |
| `DATABASE_URL` | Optional Postgres connection string; include TLS parameters required by the host |
| `SQLITE_PATH` | Optional SQLite file location; defaults to `backend/data/interprepai.sqlite` when launched through the workspace scripts |
| `OPENROUTER_API_KEY` | Server-only AI key; never prefix with `VITE_` |
| `OPENROUTER_MODEL` | JSON-schema-capable model; defaults to `openai/gpt-4.1-mini` |
| `TRUST_PROXY` | Optional number of trusted reverse-proxy hops; set only to match the deployment topology |
| `API_PROXY_TARGET` | Optional Vite development proxy destination if the API port changes |

Credentials belong in ignored `.env` files or deployment secrets. The frontend uses a same-origin `/api` path and never needs the database URL or AI key.

## Checks

```sh
npm run check
npx playwright install chromium
npm run test:e2e
```

`check` runs ESLint, both production builds, and the API integration suite. API tests use isolated temporary SQLite storage, launch their own server, and disable external AI calls. They cover all resume formats, upload validation, answer retries, session bounds, ownership isolation, persistent storage across a restart, signup, login, logout, and cross-site request rejection.

Browser tests exercise desktop and mobile layouts, the complete resume → interview → follow-up → report flow, draft recovery, PDF uploads, account access, report download, reduced motion, and automated accessibility checks. Tests use an isolated in-memory database and make no paid AI requests.

## Production

```sh
npm ci
npm run build
NODE_ENV=production npm start
```

The Express service serves the built frontend and API on one origin. Use HTTPS. Set `CLIENT_URL` to that exact origin and provide `DATABASE_URL`, or set `SQLITE_PATH` on a persistent disk. Production refuses to start with an implicit temporary/local database path.

A multi-stage `Dockerfile` is included. Set `PORT` to the host’s assigned port. For multiple service instances, use Postgres. Document updates use version checks to prevent two workers from overwriting the same interview. Rate limits are per process; use a shared gateway/rate-limit store before scaling to multiple instances. Back up the database according to your deployment’s retention needs.

## How AI works

The server sends bounded resume text and relevant conversation context to OpenRouter’s Chat Completions API. Responses use strict JSON schemas and are validated with Zod. First questions cite resume evidence. Subsequent turns receive the resume, job description, and the full question/answer history. The application enforces follow-up question types and session limits. Provider errors, invalid responses, and timeouts switch that operation to visibly labelled practice mode.

AI answer scores are estimates of relevance, evidence, reasoning, and clarity on a 0–100 scale. A report’s displayed score is the server-calculated average of available AI answer scores; local answers are excluded. Reports explain how many AI-evaluated answers contributed. These estimates are coaching tools, not validated assessments or hiring predictions.

## Privacy and limits

- Resume files are processed in memory and not saved as uploaded files. Extracted text and interview content are saved in the user’s workspace.
- Video answers are stored only in IndexedDB in the browser used for recording, with replay, download and deletion controls in the report. Videos are not uploaded to the server or synchronised across devices. Clearing site data or private-browser storage removes them. Download recordings you want to keep.
- Uploads are limited to one file of 5 MB, 12 PDF pages, and 40,000 extracted characters. Password-protected, corrupt, or image-only resumes produce a useful error; OCR is not included.
- AI processing sends text to the configured provider. Browser dictation may send speech to the browser vendor’s recognition service. Review dictated text before submitting.
- Session cookies are HttpOnly, SameSite=Lax, and Secure in production, with a 30-day lifetime. Session tokens are hashed in storage. Passwords use bcrypt.
- An account is required for every workspace. Sessions use an HttpOnly cookie; logging out revokes the current session. Password reset and email verification are not included in this release.
- Delete interviews from **My interviews**, then remove associated resumes from **Resume lab**. An active interview prevents deletion of its source resume. Completed reports retain their submitted answers until that interview is deleted.

## Upgrading the old application

This release replaces VocaVision’s separate coach, roadmap, question library, fixed CV scoring, Python placeholder, and Capacitor/Android shell with one connected preparation flow. The two independent lockfiles are replaced by an npm workspace and a single root lockfile.

Existing Neon tables (`users`, `interviews`, `interview_answers`, `reports`) are left untouched. INTERPREPAI uses `interprepai_accounts`, `interprepai_sessions`, and `interprepai_documents`. Previous accounts and sessions are not automatically imported: create an INTERPREPAI account to use the new workspace. Legacy routes `/dashboard`, `/resume`, `/interview`, and `/reports` redirect into the new application.

## Split deployment: Vercel + Railway

The `frontend` directory deploys to Vercel as a Vite application. Its `vercel.json` proxies `/api/*` to the Railway API before applying the SPA fallback. API responses are not cached. The browser keeps same-origin HttpOnly cookies, so no cross-site cookies or public credential variables are required.

Railway builds from the repository root using `backend/Dockerfile`, selected in the service build settings. The service healthcheck is `/api/health`, with restart on failure. The image contains only the API runtime. Configure `NODE_ENV=production`, `PORT=5050`, `DATABASE_URL`, `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, `TRUST_PROXY=1`, and `CLIENT_URL` with the exact deployed frontend origins. Public health checks use `/api/health`.

On Vercel use Root Directory `frontend`, Node 24, build command `npm run build`, output `dist`, and install command `cd .. && npm ci --ignore-scripts`. The frontend does not need the backend’s native SQLite dependency install scripts. If the Railway domain changes, update the proxy destination in `frontend/vercel.json`.

## Video interview use

After uploading a resume, choose **Video interview** (the default), start the session and click **Join video interview**. Allow camera and microphone access. On a computer select any webcam listed by the operating system; on a phone, open the same app URL and switch between front/rear cameras. Using a phone as a remote camera for a separate computer requires the operating system to expose that phone as a webcam; a separate phone-to-computer video link is not included.

The current question remains visible above the camera preview. New questions can be read aloud. Click **Record answer**, speak, then **Stop & transcribe**. Each take is limited to 3 minutes. Review the video and transcript, edit the transcript if needed, then submit to receive an answer-aware follow-up. Your camera remains connected between questions and is released when you disconnect or leave the room.

Browser speech recognition is the selected default (`VITE_VIDEO_TRANSCRIPTION_MODE=browser`). It may use the browser vendor’s speech service and depends on browser support and microphone permission. Use a browser with speech recognition enabled; browsers without it can still record video and accept a typed transcript. A server transcription adapter exists as an opt-in (`VITE_VIDEO_TRANSCRIPTION_MODE=server` with `OPENROUTER_TRANSCRIPTION_MODEL=openai/whisper-1`), but it is not used in the deployed browser mode. OpenRouter currently requires at least $0.50 account balance for audio.

Camera access requires HTTPS or localhost and explicit browser permission. The app chooses supported WebM/Opus or MP4 audio/video containers at runtime. Automated camera tests use simulated media devices and simulated speech-service responses; they cover desktop/mobile layouts, front/rear switching, muted controls, WebM and MP4 recording, local persistence, playback/download, camera denial, follow-ups, and releasing camera tracks on exit. Physical phone cameras and browser-vendor speech services are not replaced by those tests.
