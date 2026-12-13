import { expect, type Page } from '@playwright/test'

export async function register(page: Page, name = 'Alex Morgan') {
  const credentials = {
    name,
    email: `candidate-${crypto.randomUUID()}@example.com`,
    password: 'secure-test-password-42',
  }
  const response = await page.request.post('/api/auth/signup', { data: credentials })
  expect(response.status()).toBe(201)
  return credentials
}
