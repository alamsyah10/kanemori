import { test, expect, type Page } from '@playwright/test'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
function snapshot(page: Page) {
  return page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open('kanemori-v1')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const db = open.result
          const read = db.transaction('books').objectStore('books').get('demo')
          read.onsuccess = () => resolve(read.result)
          read.onerror = () => reject(read.error)
          db.close()
        }
      }),
  )
}
test('switch languages offline without changing the ledger, currency or open settings', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('./')
  await button(page, 'Coba demo').click()
  await expect(page.locator('h1')).toHaveText('Ringkasan keuangan')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  const before = await snapshot(page)
  const balance = await page.locator('.scene strong').innerText()
  await button(page, 'Pengaturan').click()
  const password = page.locator('input[type=password]').first()
  await password.fill('temporary test value')
  await page.getByRole('combobox', { name: 'Bahasa', exact: true }).selectOption('en')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page).toHaveTitle('Kanemori • Personal finance')
  await expect(password).toHaveValue('temporary test value')
  await button(page, 'Close').click()
  await expect(page.locator('.scene strong')).toHaveText(balance.replaceAll('.', ','))
  await context.setOffline(true)
  await page.reload()
  await expect(page.locator('h1')).toHaveText('Financial overview')
  await button(page, 'Settings').click()
  await page.getByRole('combobox', { name: 'Language', exact: true }).selectOption('ja')
  await button(page, '閉じる').click()
  await expect(page.locator('h1')).toHaveText('家計の概要')
  await expect(page.locator('.scene strong')).toHaveText(balance.replaceAll('.', ','))
  await expect(page.locator('.period')).toContainText('月')
  await expect(page.locator('html')).toHaveAttribute('lang', 'ja')
  await page.locator('.plus').click()
  const category = page.getByRole('combobox', { name: 'カテゴリー', exact: true })
  await category.selectOption({ label: '食費' })
  await expect(category).toHaveValue('Makanan')
  await button(page, '閉じる').click()
  await button(page, 'カレンダー').click()
  await expect(page.locator('.week b').first()).toHaveText('月')
  await button(page, '設定').click()
  await page.getByRole('combobox', { name: '言語', exact: true }).selectOption('id')
  await button(page, 'Tutup').click()
  await expect(page.locator('h1')).toHaveText('Kalender')
  expect(await snapshot(page)).toEqual(before)
})
