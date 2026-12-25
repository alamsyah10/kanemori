import { expect, test, type Page } from '@playwright/test'
const openTools = (p: Page) => p.getByRole('button', { name: 'Pengaturan', exact: true }).click()
const close = (p: Page) => p.getByRole('button', { name: 'Tutup', exact: true }).click()
const save = (p: Page) => p.getByRole('button', { name: 'Simpan', exact: true }).click()
async function start(p: Page) {
  await p.goto('./')
  await expect(p.getByRole('heading', { name: 'Ringkasan keuangan' })).toBeVisible()
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
}
test('desktop: create personal account, edit, delete and persist offline', async ({
  page: p,
  context,
}) => {
  await start(p)
  p.on('dialog', (d) => d.accept())
  await openTools(p)
  await p.getByText('Buka data pribadi', { exact: true }).click()
  await p.locator('.mainadd').click()
  await p.getByLabel('Nama rekening').fill('Utama')
  await p.getByLabel('Saldo awal').fill('25000')
  await save(p)
  await expect(p.locator('.scene strong')).toHaveText('¥25.000')
  await p.locator('.mainadd').click()
  await p.getByLabel('Nominal (¥)', { exact: true }).fill('340')
  await p.getByLabel('Nama transaksi').fill('Kopi')
  await p.locator('dialog select').nth(1).selectOption({ label: 'Utama' })
  await save(p)
  await expect(p.locator('.scene strong')).toHaveText('¥24.660')
  await context.setOffline(true)
  await p.reload()
  await expect(p.locator('.scene strong')).toHaveText('¥24.660')
  await p.getByText('Kopi', { exact: false }).first().click()
  await p.getByLabel('Nominal (¥)', { exact: true }).fill('500')
  await save(p)
  await expect(p.locator('.scene strong')).toHaveText('¥24.500')
  await p.getByText('Kopi', { exact: false }).first().click()
  await p.getByRole('button', { name: 'Hapus' }).click()
  await expect(p.locator('.scene strong')).toHaveText('¥25.000')
})
test('phone: navigate, transfer, export and restore offline', async ({
  page: p,
  context,
}, info) => {
  await p.setViewportSize({ width: 390, height: 844 })
  await start(p)
  p.on('dialog', (d) => d.accept())
  for (const name of ['Transaksi', 'Kalender', 'Laporan', 'Ringkasan']) {
    await p.locator('.dock').getByRole('button', { name, exact: true }).click()
    expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  }
  const prev = await p.locator('.summary b').first().innerText()
  await p.locator('.plus').click()
  await p.getByRole('button', { name: 'Transfer', exact: true }).click()
  await p.getByLabel('Nominal (¥)', { exact: true }).fill('1000')
  await p.getByRole('combobox', { name: 'Dari' }).selectOption({ label: 'Bank Sakura' })
  await p.getByRole('combobox', { name: 'Tujuan' }).selectOption({ label: 'PayPay' })
  await p.getByLabel('Biaya transfer').fill('100')
  await save(p)
  const balance = p.locator('.summary b').first()
  await expect(balance).not.toHaveText(prev)
  const expected = await balance.innerText()
  await context.setOffline(true)
  await openTools(p)
  const excel = info.outputPath('roundtrip.xlsx')
  const event = p.waitForEvent('download')
  await p.getByRole('button', { name: 'Excel', exact: true }).click()
  await (await event).saveAs(excel)
  await p.locator('#pick').setInputFiles(excel)
  await p.getByText('Ganti data pribadi', { exact: true }).click()
  await expect(balance).toHaveText(expected)
  await openTools(p)
  const pass = p.getByLabel('Frasa sandi untuk JSON atau Drive')
  await pass.fill('ini contoh frasa panjang')
  const second = p.waitForEvent('download')
  await p.getByRole('button', { name: 'JSON', exact: true }).click()
  const json = info.outputPath('locked.json')
  await (await second).saveAs(json)
  await pass.fill('incorrect')
  await p.locator('#pick').setInputFiles(json)
  await expect(p.getByRole('alert')).toContainText('sandi salah')
  await pass.fill('ini contoh frasa panjang')
  await p.locator('#pick').setInputFiles(json)
  await expect(p.getByText('Ganti data pribadi', { exact: true })).toBeVisible()
  await close(p)
})
test('paying a scheduled bill keeps the forecast unchanged', async ({ page: p }) => {
  await start(p)
  const before = await p.locator('.scene strong').innerText()
  await p.getByText('Sewa apartemen', { exact: false }).first().click()
  await p.getByText('Tandai selesai hari ini').click()
  await save(p)
  await expect(p.locator('dialog')).toHaveCount(0)
  await expect(p.locator('.scene strong')).toHaveText(before)
  await expect(p.locator('.accounts')).toContainText('¥43.000')
})

test('Cloudflare Pages: the offline cache can serve a second navigation without a redirect', async ({
  page,
  context,
}) => {
  await start(page)
  const next = await context.newPage()
  await start(next)
  await context.setOffline(true)
  await next.reload()
  await expect(next.getByRole('heading', { name: 'Ringkasan keuangan' })).toBeVisible()
})
