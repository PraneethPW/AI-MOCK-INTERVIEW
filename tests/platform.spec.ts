import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { join } from 'node:path'
import { register } from './auth'
const answer =
  'I designed the React dashboard around reusable components and measured the result with integration tests. I used PostgreSQL query indexes to reduce response time and verified the improvement against the original baseline.'
test('landing navigation, FAQ, motion preference and responsive layout', async ({ page }, testInfo) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page).toHaveTitle(/INTERPREPAI/)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Big ambitions.')
  await expect(page.getByRole('link', { name: 'Prepare for your next move' })).toBeVisible()
  await page.getByRole('button', { name: 'Does it actually ask follow-up questions?' }).click()
  await expect(page.getByText('Yes. The interviewer receives your resume', { exact: false })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  const animation = await page
    .locator('.orb-grid')
    .first()
    .evaluate((el) => getComputedStyle(el).animationName)
  expect(animation).toBe('none')
  await page.screenshot({ path: join('work', `landing-${testInfo.project.name}.png`), fullPage: true })
  expect(errors).toEqual([])
})
test('account uploads resume, receives follow-ups, resumes draft and downloads feedback', async ({
  page,
}, testInfo) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await register(page)
  await page.goto('/app/resume')
  await expect(page.getByRole('heading', { name: 'The resume lab.' })).toBeVisible()
  await page.getByRole('button', { name: 'Try a sample resume' }).click()
  await expect(page.getByLabel('Resume text')).toContainText('Alex Morgan')
  await page.getByRole('button', { name: 'Understand my resume' }).click()
  await expect(page.getByRole('heading', { name: 'Alex Morgan', exact: true })).toBeVisible()
  await expect(page.getByText('React', { exact: true })).toBeVisible()
  await page.screenshot({ path: join('work', `resume-${testInfo.project.name}.png`), fullPage: true })
  await page.getByRole('link', { name: 'Start my interview' }).click()
  await page.getByLabel('Session length').selectOption('4')
  await page.getByRole('button', { name: 'Let’s start the conversation' }).click()
  await expect(page.locator('.question-panel h2')).toContainText('Your resume mentions')
  await page.getByLabel('Your answer', { exact: true }).fill(answer)
  await page.reload()
  await expect(page.getByLabel('Your answer', { exact: true })).toHaveValue(answer)
  await page.getByRole('button', { name: 'Submit answer' }).click()
  await expect(page.locator('.question-category')).toContainText('FOLLOW UP')
  await expect(page.locator('.question-panel h2')).toContainText('reusable components')
  await page.screenshot({ path: join('work', `interview-${testInfo.project.name}.png`), fullPage: true })
  for (let i = 0; i < 3; i++) {
    await page
      .getByLabel('Your answer', { exact: true })
      .fill(answer + ' This also helped our team document the reasoning behind the change.')
    await page.getByRole('button', { name: 'Submit answer' }).click()
    if (i < 2) await expect(page.locator('.question-category')).toContainText(`QUESTION ${i + 3}`)
  }
  await page.getByRole('button', { name: 'Review my interview' }).click()
  await expect(page.getByRole('heading', { name: 'Every answer moves you forward.' })).toBeVisible()
  await expect(page.locator('.report-score')).toContainText('PRACTICE OBSERVATIONS')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download report' }).click()
  expect((await download).suggestedFilename()).toMatch(/interprepai-.*\.md/)
  await page.screenshot({ path: join('work', `report-${testInfo.project.name}.png`), fullPage: true })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await page.goto('/app/history')
  await page.getByRole('link', { name: 'Open feedback' }).click()
  await expect(page.getByRole('heading', { name: 'Your story, reflected back.' })).toBeVisible()
  expect(errors).toEqual([])
})
test('file upload accepts PDF and reports invalid files before submission', async ({ page }) => {
  await register(page)
  await page.goto('/app/resume')
  await page.locator('#resume-file').setInputFiles({
    name: 'bad.exe',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from('wrong format'),
  })
  await expect(page.getByRole('alert')).toContainText('Choose a PDF, DOCX, or TXT file.')
  await page.locator('#resume-file').setInputFiles('backend/test/fixtures/resume.pdf')
  await page.getByRole('button', { name: 'Understand my resume' }).click()
  await expect(page.getByRole('heading', { name: 'Alex Morgan', exact: true })).toBeVisible()
})
test('get started offers login and registration, with no guest access', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Get started', exact: true }).click()
  await expect(page).toHaveURL(/\/login$/)
  await expect(
    page.getByRole('navigation', { name: 'Account access' }).getByRole('link', { name: 'Log in' }),
  ).toBeVisible()
  await expect(page.getByRole('link', { name: 'Register', exact: true })).toBeVisible()
  await expect(page.getByText(/guest/i)).toHaveCount(0)
  for (const path of [
    '/app',
    '/app/resume',
    '/app/interview',
    '/app/history',
    '/app/interviews/123',
    '/app/reports/123',
  ]) {
    await page.goto(path)
    await expect(page).toHaveURL(/\/login$/)
    await expect(page.locator('.workspace')).toHaveCount(0)
  }
})
test('registration returns to the requested zone; accounts have separate progress and logout', async ({
  page,
}) => {
  await page.goto('/app/resume')
  await expect(page).toHaveURL(/\/login$/)
  await page.getByRole('link', { name: 'Register', exact: true }).click()
  const email = `candidate-${crypto.randomUUID()}@example.com`
  await page.getByLabel('Your name').fill('Alex Morgan')
  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Password', { exact: true }).fill('secure-test-password-42')
  await page.getByRole('button', { name: 'Create my account' }).click()
  await expect(page).toHaveURL(/\/app\/resume$/)
  await expect(page.getByRole('heading', { name: 'The resume lab.' })).toBeVisible()
  await page.getByRole('button', { name: 'Try a sample resume' }).click()
  await page.getByRole('button', { name: 'Understand my resume' }).click()
  await expect(page.getByRole('heading', { name: 'Alex Morgan', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Log out', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Log out', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Big ambitions.')
  await page.goto('/app/resume')
  await expect(page).toHaveURL(/\/login$/)
  await register(page, 'Jamie Parker')
  await page.goto('/app/resume')
  await expect(page.getByRole('heading', { name: 'The resume lab.' })).toBeVisible()
  await expect(page.locator('.saved-resumes')).toContainText('0 saved')
  await expect(page.getByText('Your resumes will appear here after analysis.', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Alex Morgan', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Log out', exact: true }).click()
  await expect(page).toHaveURL('/')
  await page.goto('/login')
  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Password', { exact: true }).fill('secure-test-password-42')
  await page.getByRole('button', { name: 'Open my workspace' }).click()
  await expect(page.getByRole('heading', { name: 'Hello, Alex.' })).toBeVisible()
  await page.goto('/app/resume')
  await expect(page.locator('.saved-resumes')).toContainText('1 saved')
  await page.getByRole('button', { name: /Pasted resume Alex Morgan/ }).click()
  await expect(page.getByRole('heading', { name: 'Alex Morgan', exact: true })).toBeVisible()
  await page.goto('/login')
  await expect(page).toHaveURL(/\/app$/)
})
test('expired sessions return to login before loading more private content', async ({ page }) => {
  await register(page)
  await page.goto('/app')
  await expect(page.getByRole('heading', { name: 'Hello, Alex.' })).toBeVisible()
  await page.request.post('/api/auth/logout')
  if (test.info().project.name === 'mobile')
    await page.getByRole('button', { name: 'Open navigation' }).click()
  await page.getByRole('link', { name: 'My interviews', exact: true }).click()
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.locator('.workspace')).toHaveCount(0)
})
test('landing and workspace meet automated accessibility checks', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const path of ['/', '/login', '/signup']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    expect(
      (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()).violations,
    ).toEqual([])
  }
  await register(page)
  for (const path of ['/app/resume', '/app/interview', '/app/history']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
    expect(
      results.violations.map((v) => ({
        id: v.id,
        nodes: v.nodes.map((n) => ({ target: n.target, summary: n.failureSummary })),
      })),
    ).toEqual([])
  }
})
