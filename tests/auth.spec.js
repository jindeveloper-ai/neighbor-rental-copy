import { test, expect } from '@playwright/test'
import { installSupabaseGuards } from './support/supabase-mocks.js'

test.beforeEach(async ({ page }) => {
  await installSupabaseGuards(page)
})

test('인증 화면에서 로그인 기본 폼과 접근 가능한 입력 라벨을 표시한다', async ({ page }) => {
  await page.goto('/auth')

  await expect(page.getByRole('heading', { name: '로그인' })).toBeVisible()
  await expect(page.getByLabel('이메일')).toBeVisible()
  await expect(page.getByLabel('비밀번호')).toBeVisible()
  await expect(page.getByLabel('비밀번호 확인')).toHaveCount(0)
  await expect(page.getByRole('link', { name: '회원가입' })).toBeVisible()
})

test('회원가입과 로그인 모드를 전환한다', async ({ page }) => {
  await page.goto('/auth?mode=signup')

  await expect(page.getByRole('heading', { name: '회원가입' })).toBeVisible()
  await expect(page.getByLabel('비밀번호 확인')).toBeVisible()
  await page.getByRole('button', { name: '로그인' }).click()
  await expect(page).toHaveURL(/\/auth$/)
  await expect(page.getByLabel('비밀번호 확인')).toHaveCount(0)
})

test('회원가입 입력값을 서버 요청 전에 검증한다', async ({ page }) => {
  let authRequestCount = 0
  await page.route('**/auth/v1/**', async (route) => {
    authRequestCount += 1
    await route.fulfill({
      status: 500,
      contentType: 'application/json',
      body: JSON.stringify({ message: 'Unexpected auth request' }),
    })
  })

  await page.goto('/auth?mode=signup')
  await page.getByLabel('이메일').fill('잘못된 이메일')
  await page.getByLabel('비밀번호', { exact: true }).fill('12345')
  await page.getByLabel('비밀번호 확인').fill('123456')
  await page.locator('.auth-submit-button').click()

  await expect(page.getByText('올바른 이메일 주소를 입력해 주세요.')).toBeVisible()
  await expect(page.getByText('비밀번호는 6자 이상 입력해 주세요.')).toBeVisible()
  await expect(page.getByText('비밀번호가 일치하지 않습니다.')).toBeVisible()
  expect(authRequestCount).toBe(0)
})

test('잘못된 로그인 자격 증명을 한국어로 안내한다', async ({ page }) => {
  await page.route('**/auth/v1/token*', (route) =>
    route.fulfill({
      status: 400,
      contentType: 'application/json',
      body: JSON.stringify({
        code: 'invalid_credentials',
        message: 'Invalid login credentials',
      }),
    }),
  )

  await page.goto('/auth')
  await page.getByLabel('이메일').fill('member@example.com')
  await page.getByLabel('비밀번호').fill('password123')
  await page.locator('.auth-submit-button').click()

  await expect(page.getByRole('alert')).toHaveText(
    '이메일 또는 비밀번호를 확인해 주세요.',
  )
})

test('이메일 확인이 필요한 회원가입 성공 안내를 표시한다', async ({ page }) => {
  const timestamp = new Date().toISOString()
  let emailRedirectTo
  await page.route('**/auth/v1/signup**', (route) => {
    emailRedirectTo = new URL(route.request().url()).searchParams.get('redirect_to')
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        id: 'b6ad0060-90ac-4f34-8d99-0c1a8f4e62ab',
        aud: 'authenticated',
        role: 'authenticated',
        email: 'new-member@example.com',
        app_metadata: { provider: 'email', providers: ['email'] },
        user_metadata: {},
        identities: [],
        created_at: timestamp,
        updated_at: timestamp,
      }),
    })
  })

  await page.goto('/auth?mode=signup')
  await page.getByLabel('이메일').fill('new-member@example.com')
  await page.getByLabel('비밀번호', { exact: true }).fill('password123')
  await page.getByLabel('비밀번호 확인').fill('password123')
  await page.locator('.auth-submit-button').click()

  await expect(page.getByRole('status')).toContainText('이메일을 확인해 인증을 마쳐 주세요.')
  expect(emailRedirectTo).toBe('http://127.0.0.1:4179/auth')
})

test('로그인 세션을 유지하고 로그아웃 후 내비게이션을 갱신한다', async ({ page }) => {
  const timestamp = new Date().toISOString()
  await page.route('**/auth/v1/token*', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        access_token: 'test-access-token',
        token_type: 'bearer',
        expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        refresh_token: 'test-refresh-token',
        user: {
          id: 'a6e2d445-8eed-471a-9c4a-9cb1da8fdb1a',
          aud: 'authenticated',
          role: 'authenticated',
          email: 'member@example.com',
          app_metadata: { provider: 'email', providers: ['email'] },
          user_metadata: {},
          created_at: timestamp,
          updated_at: timestamp,
        },
      }),
    }),
  )
  await page.route('**/auth/v1/logout*', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }),
  )

  await page.goto('/auth')
  await page.getByLabel('이메일').fill('member@example.com')
  await page.getByLabel('비밀번호').fill('password123')
  await page.locator('.auth-submit-button').click()
  await expect(page).toHaveURL(/#items$/)
  await expect(page.getByText('member@example.com', { exact: true })).toBeVisible()

  await page.reload()
  await expect(page.getByText('member@example.com', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '로그아웃' }).click()
  await expect(page.getByRole('link', { name: '로그인' })).toBeVisible()
  await expect(page.getByRole('link', { name: '회원가입' })).toBeVisible()
})
