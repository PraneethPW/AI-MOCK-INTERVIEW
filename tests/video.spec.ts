import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { join } from 'node:path'
import { register } from './auth'
const spoken =
  'I used a retry queue with idempotency keys to prevent duplicate writes. I tested disconnected clients and verified that updates matched server state after reconnection.'
async function browserSpeech(page: Page) {
  await page.addInitScript(
    ({ spoken }) => {
      class FakeSpeechRecognition {
        continuous = true
        interimResults = false
        lang = 'en-US'
        onresult: ((event: unknown) => void) | null = null
        onend: (() => void) | null = null
        onerror: (() => void) | null = null
        start() {}
        stop() {
          this.onresult?.({ results: [{ isFinal: true, 0: { transcript: spoken } }] })
          this.onend?.()
        }
        abort() {}
      }
      Object.assign(window, { SpeechRecognition: FakeSpeechRecognition })
    },
    { spoken },
  )
}
async function startVideo(page: Page) {
  await register(page)
  await page.goto('/app/resume')
  await page.getByRole('button', { name: 'Try a sample resume' }).click()
  await page.getByRole('button', { name: 'Understand my resume' }).click()
  await page.getByRole('link', { name: 'Start my interview' }).click()
  await expect(page.getByRole('radio', { name: /Video interview/ })).toBeChecked()
  await page.getByLabel('Session length').selectOption('4')
  await page.getByRole('button', { name: 'Let’s start the conversation' }).click()
  await expect(page.getByRole('button', { name: 'Join video interview' })).toBeVisible()
}
async function stopAfterASecond(page: Page) {
  await expect(page.locator('.candidate-label b')).toContainText('0:01', { timeout: 8000 })
  await page.getByRole('button', { name: 'Stop & transcribe' }).click()
  await expect(page.getByLabel('Your answer', { exact: true })).toHaveValue(spoken)
}
test('video answers use camera, microphone, recording, transcription, follow-ups and local replay', async ({
  page,
}, testInfo) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  let audioUploads = 0
  await browserSpeech(page)
  await page.route('**/api/interviews/*/transcribe', async (route) => {
    audioUploads++
    await route.abort()
  })
  await startVideo(page)
  await page.getByRole('button', { name: 'Join video interview' }).click()
  await expect(page.getByLabel('Camera', { exact: true })).toBeVisible()
  await page.getByLabel('Read new questions aloud').uncheck()
  await expect
    .poll(() =>
      page.getByLabel('Live camera preview').evaluate((video) => (video as HTMLVideoElement).videoWidth),
    )
    .toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Turn camera off', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Record answer', exact: true })).toBeDisabled()
  await page.getByRole('button', { name: 'Turn camera on', exact: true }).click()
  await page.getByRole('button', { name: 'Mute microphone', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Record answer', exact: true })).toBeDisabled()
  await page.getByRole('button', { name: 'Unmute microphone', exact: true }).click()
  if (testInfo.project.name === 'mobile') {
    await page.getByRole('button', { name: 'Switch front or rear camera' }).click()
    await expect(page.getByText('You · Rear camera')).toBeVisible()
  }
  await page.getByRole('button', { name: 'Record answer', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Submit answer' })).toBeDisabled()
  await stopAfterASecond(page)
  expect(audioUploads).toBe(0)
  await expect(page.getByLabel('Recorded answer playback')).toBeVisible()
  const videoDownload = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download video', exact: true }).click()
  expect((await videoDownload).suggestedFilename()).toMatch(/\.webm$/)
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.screenshot({ path: join('work', `video-${testInfo.project.name}.png`), fullPage: true })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  const a11y = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
  expect(
    a11y.violations.map((v) => ({
      id: v.id,
      nodes: v.nodes.map((n) => ({ target: n.target, summary: n.failureSummary })),
    })),
  ).toEqual([])
  await page.getByRole('button', { name: 'Submit answer' }).click()
  await expect(page.locator('.question-category')).toContainText('FOLLOW UP')
  await expect(page.locator('.question-panel h2')).toContainText('retry queue')
  await page.getByLabel('Live camera preview').evaluate((video) => {
    ;(window as unknown as { testStream: MediaStream }).testStream = (video as HTMLVideoElement)
      .srcObject as MediaStream
  })
  await page.getByRole('button', { name: 'End & review this session' }).click()
  await page.getByRole('button', { name: 'Yes, review' }).click()
  await expect(page.getByRole('heading', { name: 'Watch your answers back.' })).toBeVisible()
  expect(
    await page.evaluate(() =>
      (window as unknown as { testStream: MediaStream }).testStream
        .getTracks()
        .every((track) => track.readyState === 'ended'),
    ),
  ).toBe(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Watch your answers back.' })).toBeVisible()
  await page.locator('.local-recording-item summary').click()
  await expect(page.getByLabel('Question 1 recording')).toBeVisible()
  expect(errors).toEqual([])
})
test('camera denial leaves a recoverable typed interview', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException('Denied', 'NotAllowedError')
    }
  })
  await startVideo(page)
  await page.getByRole('button', { name: 'Join video interview' }).click()
  await expect(page.getByRole('alert')).toContainText('access was denied')
  await page.getByRole('button', { name: 'Switch to typed practice' }).click()
  await expect(page.getByRole('button', { name: 'Join video interview' })).toHaveCount(0)
  await page.getByLabel('Your answer', { exact: true }).fill(spoken)
  await page.getByRole('button', { name: 'Submit answer' }).click()
  await expect(page.locator('.question-category')).toContainText('FOLLOW UP')
})
test('MP4 recording works when WebM is unavailable', async ({ page }) => {
  await browserSpeech(page)
  await page.addInitScript(() => {
    const supported = MediaRecorder.isTypeSupported.bind(MediaRecorder)
    MediaRecorder.isTypeSupported = (type) => type.includes('mp4') && supported(type)
  })
  await startVideo(page)
  await page.getByRole('button', { name: 'Join video interview' }).click()
  await page.getByRole('button', { name: 'Record answer', exact: true }).click()
  await stopAfterASecond(page)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download video', exact: true }).click()
  expect((await download).suggestedFilename()).toMatch(/\.mp4$/)
})
