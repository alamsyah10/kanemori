import { expect, test, type Page } from '@playwright/test'
import { defaults, testClient } from './driveFixture'

const loginUrl = 'https://accounts.google.com/gsi/client'
const phrase = 'fictional test phrase'
const connect = (page: Page) => page.getByRole('button', { name: 'Hubungkan dengan Google' })
const password = (page: Page) => page.getByLabel('Frasa sandi enkripsi Drive')
const client = (page: Page) => page.getByLabel('Google OAuth Client ID', { exact: true })

async function openSettings(page: Page) {
  await page.goto('./')
  await page.getByRole('button', { name: 'Mulai sekarang' }).click()
  await page.getByRole('button', { name: 'Pengaturan', exact: true }).click()
  await expect(connect(page)).toBeVisible()
}

test('only missing settings appear, and only joining needs Picker', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await openSettings(page)
  const mode = page.getByLabel('Jenis sinkronisasi')
  for (const choice of ['create', 'join', 'private']) {
    await password(page).fill(phrase)
    await mode.selectOption(choice)
    await expect(password(page)).toHaveValue('')
    const join = choice === 'join'
    await expect(client(page)).toHaveCount(defaults.client ? 0 : 1)
    await expect(page.getByLabel('Project number')).toHaveCount(join && !defaults.project ? 1 : 0)
    await expect(page.getByLabel('API key Google Picker')).toHaveCount(
      join && !defaults.key ? 1 : 0,
    )
    if (defaults.client && (!join || (defaults.key && defaults.project))) {
      await expect(page.locator('dialog')).not.toContainText('Google OAuth Client ID')
      await expect(page.locator('.drive-manual')).toHaveCount(0)
    }
    expect(
      await page.locator('dialog').evaluate((d) => d.scrollWidth - d.clientWidth),
    ).toBeLessThanOrEqual(1)
  }
})

test('one click connects private Drive without reusing the JSON passphrase or stale hosted values', async ({
  page,
}) => {
  let loads = 0
  await page.addInitScript(() =>
    localStorage.setItem('kanemori.client', 'old.apps.googleusercontent.com'),
  )
  await page.route(loginUrl, (route) => {
    loads++
    return route.fulfill({
      contentType: 'application/javascript',
      body: `
      window.google = { accounts: { oauth2: { initTokenClient: opt => ({
        requestAccessToken() {
          if (opt.scope !== 'https://www.googleapis.com/auth/drive.appdata' || opt.include_granted_scopes !== false) throw Error('Unexpected scope')
          window.testClient = opt.client_id
          opt.callback({access_token:'mock-private-token'})
        }
      }) } } }
    `,
    })
  })
  await page.route('https://www.googleapis.com/drive/v3/files**', (route) =>
    route.fulfill({ json: { files: [] }, headers: { 'access-control-allow-origin': '*' } }),
  )
  await openSettings(page)
  if (!defaults.client) {
    await expect(client(page)).toHaveValue('old.apps.googleusercontent.com')
    await client(page).fill(testClient)
  }
  const backup = page.getByLabel('Frasa sandi cadangan JSON')
  await backup.fill('separate JSON phrase')
  await expect(password(page)).toHaveValue('')
  await connect(page).click()
  await expect(page.getByRole('alert')).toContainText('minimal 12 karakter')
  expect(loads).toBe(0)
  await password(page).fill(phrase)
  await page.getByRole('button', { name: 'Tampilkan frasa sandi' }).click()
  await expect(password(page)).toHaveAttribute('type', 'text')
  await page.getByRole('button', { name: 'Sembunyikan frasa sandi' }).click()
  await expect(password(page)).toHaveAttribute('type', 'password')
  await connect(page).click()
  await expect(page.locator('dialog [role=status]')).toContainText('Tersinkron')
  expect(loads).toBe(1)
  expect(await page.evaluate(() => Reflect.get(window, 'testClient'))).toBe(testClient)
  await page.getByRole('button', { name: 'Putuskan', exact: true }).click()
  await expect(password(page)).toHaveValue('')
  await expect(backup).toHaveValue('separate JSON phrase')
  await expect(page.locator('dialog [role=status]')).toContainText('Belum terhubung')
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toMatch(
    /mock-private-token|fictional test phrase|separate JSON phrase/,
  )
})

test('slow sign-in asks for a fresh click and a cancelled popup can be retried', async ({
  page,
}) => {
  await page.route(loginUrl, (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: `
    Object.defineProperty(navigator,'userActivation',{value:{isActive:false}})
    window.google={accounts:{oauth2:{initTokenClient:opt=>({requestAccessToken(){opt.error_callback({type:'popup_closed'})}})}}}
  `,
    }),
  )
  await openSettings(page)
  if (!defaults.client) await client(page).fill(testClient)
  await password(page).fill(phrase)
  await connect(page).click()
  await expect(page.getByRole('alert')).toContainText('sekali lagi')
  await connect(page).click()
  await expect(page.getByRole('alert')).toContainText('dibatalkan')
  await expect(connect(page)).toBeEnabled()
  await expect(password(page)).toHaveValue(phrase)
})
