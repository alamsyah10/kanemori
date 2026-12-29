import { test, expect, type Page } from '@playwright/test'

const mode = (page: Page) => page.evaluate(() => localStorage.getItem('kanemori.mode'))

test('a first visit stays public, localized and usable offline until a ledger is chosen', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await page.goto('./')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('sampai gajian?')
  await expect(page.getByRole('figure')).toContainText('¥85.000')
  await page.getByLabel('Bahasa').selectOption('en')
  await expect(page.getByRole('figure')).toContainText('¥85,000')
  await expect(page.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute(
    'href',
    './privacy.html#en',
  )
  await page.getByRole('link', { name: 'Terms of Service' }).click()
  await expect(page).toHaveURL(/terms\.html#en$/)
  await page.goBack()
  await page.getByLabel('Language').selectOption('ja')
  await expect(page.locator('html')).toHaveAttribute('lang', 'ja')
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('link', { name: 'プライバシーポリシー' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  expect(await mode(page)).toBeNull()
  expect(
    await page.evaluate(async () => (await indexedDB.databases()).map((db) => db.name)),
  ).not.toContain('kanemori-v1')
  await page.getByRole('button', { name: '今すぐ始める' }).click()
  await expect(page.locator('h1')).toHaveText('家計の概要')
  expect(await mode(page)).toBe('personal')
  await expect(page.locator('.scene strong')).toHaveText('¥0')
  await page.reload()
  await expect(page.locator('.scene strong')).toHaveText('¥0')
})

test('an existing demo without a saved preference skips the introduction', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Coba demo' }).click()
  await expect(page.locator('.accounts')).toContainText('Bank Sakura')
  expect(await mode(page)).toBe('demo')
  await page.evaluate(() => localStorage.removeItem('kanemori.mode'))
  await page.reload()
  await expect(page.locator('.accounts')).toContainText('Bank Sakura')
})

test('the public URL never displays private accounts or replaces an existing ledger', async ({
  page,
}) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Mulai sekarang' }).click()
  await page.locator('.mainadd').click()
  await page.getByLabel('Nama rekening').fill('Personal bank')
  await page.getByLabel('Saldo awal').fill('6700')
  await page.getByRole('button', { name: 'Simpan', exact: true }).click()
  await expect(page.locator('.scene strong')).toHaveText('¥6.700')
  await page.goto('./?welcome')
  await expect(page.getByRole('figure')).toContainText('¥85.000')
  await expect(page.locator('body')).not.toContainText('Personal bank')
  expect(await mode(page)).toBe('personal')
  await page.getByRole('button', { name: 'Mulai sekarang' }).click()
  await expect(page.locator('.scene strong')).toHaveText('¥6.700')
  await expect(page).not.toHaveURL(/welcome/)
  await page.reload()
  await expect(page.locator('.accounts')).toContainText('Personal bank')
})

test('the public page and policy remain available when browser storage is blocked', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Blocked', 'SecurityError')
      },
    })
  })
  await page.goto('./')
  await expect(page.getByRole('button', { name: 'Mulai sekarang' })).toBeVisible()
  await page.getByRole('link', { name: 'Kebijakan Privasi' }).click()
  await expect(page).toHaveURL(/privacy\.html#id$/)
  await expect(page.locator('section#id h1')).toHaveText('Kebijakan Privasi')
})

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })
  test('the static home page explains the app and links to both legal pages', async ({ page }) => {
    await page.goto('./')
    await expect(page.getByRole('heading', { name: 'Kanemori' })).toBeVisible()
    await expect(page.getByText(/Google Drive/)).toBeVisible()
    await expect(page.getByRole('link', { name: 'Kebijakan Privasi' })).toHaveAttribute(
      'href',
      './privacy.html',
    )
    await expect(page.getByRole('link', { name: 'Ketentuan Layanan' })).toHaveAttribute(
      'href',
      './terms.html',
    )
  })
})
