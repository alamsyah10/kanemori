import { test, expect, type Page } from '@playwright/test'
import { defaults, testClient, testProject, testKey } from './driveFixture'
import { MockDocs, fileId } from './mock-docs'

const pass = 'my shared test phrase'
const settings = (p: Page) => p.getByRole('button', { name: 'Pengaturan', exact: true }).click()
const close = (p: Page) => p.getByRole('button', { name: 'Tutup', exact: true }).click()
const save = (p: Page) => p.getByRole('button', { name: 'Simpan', exact: true }).click()
const synced = (p: Page) =>
  expect(p.locator('dialog [role=status]')).toHaveText(/Tersinkron/, { timeout: 10000 })
const pwd = (p: Page) => p.getByLabel('Frasa sandi enkripsi Drive')
const personal = async (p: Page) => {
  await p.goto('./')
  await p.getByRole('button', { name: 'Mulai sekarang' }).click()
}
async function configure(page: Page, join: boolean) {
  if (!defaults.client) await page.getByLabel('Google OAuth Client ID').fill(testClient)
  if (join && !defaults.project) await page.getByLabel('Project number').fill(testProject)
  if (join && !defaults.key) await page.getByLabel('API key Google Picker').fill(testKey)
}

async function fakeGoogle(p: Page, who: string, cloud: MockDocs, accept = true) {
  if (accept) p.on('dialog', (d) => d.accept())
  await p.route('https://accounts.google.com/gsi/client', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: `window.google={accounts:{oauth2:{initTokenClient:opt=>({
      requestAccessToken(){
        if(opt.client_id!==${JSON.stringify(testClient)} || opt.scope!=='https://www.googleapis.com/auth/drive.file') throw Error("Access must be per file")
        opt.callback({access_token:'${who}'})
      }})}}}`,
    }),
  )
  await p.route('https://apis.google.com/js/api.js', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: `window.gapi={load(name,{callback}){
       window.google.picker={
         DocsViewMode:{LIST:'list'},Action:{PICKED:'picked',CANCEL:'cancel'},
         DocsView:class{setFileIds(ids){this.ids=ids;return this} setLabel(){return this} setMode(){return this} setMimeTypes(){return this} setOwnedByMe(){return this}},
         PickerBuilder:class{
           setTitle(){return this} setDeveloperKey(v){if(v!==${JSON.stringify(testKey)})throw Error('key');return this}
           setAppId(v){if(v!==${JSON.stringify(testProject)})throw Error('project');return this}
           setOAuthToken(v){if(v!=='${who}')throw Error('token');return this}
           setCallback(fn){this.cb=fn;return this} addView(v){this.ids=v.ids;return this}
           build(){return {setVisible:()=>{
             const btn=document.createElement('button')
             btn.innerText=this.ids?'Invited '+this.ids:'Mock Picker'
             btn.onclick=()=>{btn.remove();this.cb({action:'picked',docs:[{id:'${fileId}'}]})}
             document.body.append(btn)
           }}}
         }
       };callback()
    }}`,
    }),
  )
  await p.route('https://www.googleapis.com/drive/v3/files/**', (route) => {
    const url = new URL(route.request().url())
    const owner = who === 'owner-token'
    const json = url.pathname.endsWith('/permissions')
      ? { permissions: [] }
      : { id: fileId, ownedByMe: owner, capabilities: { canShare: true } }
    return route.fulfill({ json })
  })
  await p.route('https://docs.googleapis.com/**', (route) => {
    const request = route.request()
    const { status, body } = cloud.call(
      request.url(),
      request.method(),
      request.headers().authorization,
      request.postData() || '',
    )
    return route.fulfill({
      status,
      body,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
    })
  })
}
test('two Google identities share one encrypted ledger and can both edit from laptop and phone', async ({
  browser,
  page: owner,
}) => {
  test.setTimeout(65000)
  const cloud = new MockDocs()
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 } })
  try {
    await fakeGoogle(owner, 'owner-token', cloud)
    await fakeGoogle(phone, 'spouse-token', cloud)
    await personal(owner)
    await owner.locator('.mainadd').click()
    await owner.getByLabel('Nama rekening').fill('Keluarga Uji')
    await owner.getByLabel('Saldo awal').fill('5000')
    await save(owner)
    await settings(owner)
    await owner.getByLabel('Jenis sinkronisasi').selectOption('create')
    await pwd(owner).fill(pass)
    await configure(owner, false)
    await owner.getByText('Buat buku keluarga', { exact: true }).click()
    await synced(owner)
    await expect(owner.getByRole('link', { name: /Buka dokumen/ })).toHaveAttribute(
      'href',
      'https://docs.google.com/document/d/' + fileId + '/edit',
    )
    expect(cloud.text).not.toContain('Keluarga Uji')
    await personal(phone)
    await settings(phone)
    await phone.getByLabel('Jenis sinkronisasi').selectOption('join')
    await pwd(phone).fill('wrong family phrase')
    await configure(phone, true)
    const choose = async () => {
      await phone.getByText('Pilih buku di Drive', { exact: true }).click()
      await phone.getByText('Mock Picker', { exact: true }).click()
    }
    await choose()
    await expect(phone.getByRole('alert')).toContainText('sandi salah')
    expect(cloud.writes).toBe(1)
    await pwd(phone).fill(pass)
    await choose()
    await synced(phone)
    expect(
      await phone.locator('dialog').evaluate((d) => d.scrollWidth - d.clientWidth),
    ).toBeLessThanOrEqual(1)
    await phone.getByRole('combobox', { name: 'Bahasa', exact: true }).selectOption('ja')
    await expect(phone.locator('dialog [role=status]')).toContainText('同期済み')
    await phone.getByRole('button', { name: '閉じる', exact: true }).click()
    await expect(phone.locator('.scene strong')).toHaveText('¥5,000')
    await phone.locator('.plus').click()
    await phone.getByLabel('金額（円）', { exact: true }).fill('300')
    await phone.getByLabel('取引名').fill('Beli apel')
    await phone.locator('dialog select').nth(1).selectOption({ label: 'Keluarga Uji' })
    await phone.getByRole('button', { name: '保存', exact: true }).click()
    await expect.poll(() => cloud.writes, { timeout: 9000 }).toBe(2)
    await owner.getByText('Sinkronkan', { exact: true }).click()
    await expect(owner.locator('.scene strong')).toHaveText('¥4.700')
    await close(owner)
    await owner.getByText('Beli apel', { exact: false }).first().click()
    await owner.getByLabel('Nominal (¥)', { exact: true }).fill('450')
    await save(owner)
    await expect.poll(() => cloud.writes, { timeout: 9000 }).toBe(3)
    expect(cloud.text).not.toContain('Beli apel')
    await phone.getByRole('button', { name: '設定', exact: true }).click()
    await phone.getByRole('combobox', { name: '言語', exact: true }).selectOption('id')
    await phone.reload()
    await expect(phone.getByText(/Buku keluarga tersimpan lokal/)).toBeVisible()
    await settings(phone)
    await expect(pwd(phone)).toHaveValue('')
    await pwd(phone).fill(pass)
    await phone.getByText('Sambungkan kembali', { exact: true }).click()
    await synced(phone)
    await expect(phone.locator('.scene strong')).toHaveText('¥4.550')
    expect([...cloud.tokens].sort()).toEqual(['Bearer owner-token', 'Bearer spouse-token'])
    expect(await phone.evaluate(() => JSON.stringify(localStorage))).not.toMatch(
      /spouse-token|my shared test phrase/,
    )
  } finally {
    await phone.close()
  }
})

async function createEmptyFamily(owner: Page) {
  await personal(owner)
  await owner.getByRole('button', { name: 'Buat buku keluarga' }).click()
  const dialog = owner.getByRole('dialog')
  await expect(dialog).toContainText('Seluruh buku pribadi')
  await configure(owner, false)
  await pwd(owner).fill(pass)
  await dialog.getByRole('button', { name: 'Buat buku keluarga' }).click()
  await synced(owner)
  return dialog
}

test('new users can create an empty family ledger and join it without visiting settings', async ({
  browser,
  page: owner,
}) => {
  const cloud = new MockDocs()
  const phone = await browser.newPage({ viewport: { width: 360, height: 780 } })
  try {
    await fakeGoogle(owner, 'owner-token', cloud)
    await fakeGoogle(phone, 'spouse-token', cloud)
    const dialog = await createEmptyFamily(owner)
    await expect(dialog.getByRole('button', { name: 'Putuskan' })).toHaveCount(0)
    await expect(dialog).toContainText('terpisah dari undangan')
    await expect(dialog.getByRole('link', { name: /Buka dokumen/ })).toBeVisible()
    await dialog.getByRole('button', { name: 'Selesai' }).click()
    await expect(owner.locator('.getting-started')).toHaveCount(0)
    await personal(phone)
    await phone.getByRole('button', { name: 'Gabung keluarga' }).click()
    await expect(phone.getByRole('dialog')).toContainText('Data tidak digabung')
    await configure(phone, true)
    await pwd(phone).fill(pass)
    await phone.getByRole('button', { name: 'Pilih buku di Drive' }).click()
    await phone.getByText('Mock Picker', { exact: true }).click()
    await synced(phone)
    await expect(phone.getByRole('dialog')).toContainText('Buku keluarga sudah terhubung')
    await expect(phone.getByRole('link', { name: /Buka dokumen/ })).toHaveCount(0)
    await phone.reload()
    await expect(phone.getByText(/Buku keluarga tersimpan lokal/)).toBeVisible()
    await expect(phone.locator('.getting-started')).toHaveCount(0)
    await settings(phone)
    await expect(phone.getByRole('button', { name: 'Sambungkan kembali' })).toBeVisible()
    expect(cloud.writes).toBe(1)
  } finally {
    await phone.close()
  }
})

test('cancelling a join preserves the existing ledger and the shared document', async ({
  browser,
  page,
}) => {
  const owner = await browser.newPage()
  const cloud = new MockDocs()
  try {
    await fakeGoogle(owner, 'owner-token', cloud)
    await createEmptyFamily(owner)
    await fakeGoogle(page, 'spouse-token', cloud, false)
    await personal(page)
    await page.getByRole('button', { name: 'Gunakan sendiri' }).click()
    await page.getByLabel('Nama rekening').fill('Pribadi Uji')
    await page.getByLabel('Saldo awal').fill('6750')
    await save(page)
    await expect(page.locator('.scene strong')).toHaveText('¥6.750')
    await expect(page.locator('.getting-started')).toHaveCount(0)
    await settings(page)
    await page.getByLabel('Jenis sinkronisasi').selectOption('join')
    await expect(page.locator('dialog')).toContainText('Data tidak digabung')
    await configure(page, true)
    await pwd(page).fill(pass)
    await page.getByRole('button', { name: 'Pilih buku di Drive' }).click()
    let prompt = ''
    page.once('dialog', async (d) => {
      prompt = d.message()
      await d.dismiss()
    })
    await page.getByText('Mock Picker', { exact: true }).click()
    await expect.poll(() => prompt).toContain('Buku keluarga berisi 0 rekening')
    expect(prompt).toContain('Buku pribadi di perangkat ini berisi 1 rekening')
    await expect(page.getByRole('button', { name: 'Pilih buku di Drive' })).toBeEnabled()
    await close(page)
    await page.reload()
    await expect(page.locator('.accounts')).toContainText('Pribadi Uji')
    await expect(page.locator('.scene strong')).toHaveText('¥6.750')
    await settings(page)
    await expect(page.getByLabel('Jenis sinkronisasi')).toHaveValue('private')
    expect(cloud.writes).toBe(1)
  } finally {
    await owner.close()
  }
})

test('owner confirms a single Editor invitation without sending the ledger or passphrase', async ({
  page,
}) => {
  const cloud = new MockDocs()
  await fakeGoogle(page, 'owner-token', cloud, false)
  const writes: { url: string; body: unknown }[] = []
  await page.route('https://www.googleapis.com/drive/v3/files/*/permissions?*', async (route) => {
    const req = route.request()
    if (req.method() !== 'POST') return route.fallback()
    expect(req.headers().authorization).toBe('Bearer owner-token')
    writes.push({ url: req.url(), body: req.postDataJSON() })
    return route.fulfill({ json: { id: '123' } })
  })
  page.once('dialog', (d) => d.accept())
  const dialog = await createEmptyFamily(page)
  const address = 'member@example.org'
  await dialog.getByLabel('Email akun Google anggota').fill(address)
  const send = dialog.getByRole('button', { name: 'Kirim undangan' })
  page.once('dialog', (d) => d.dismiss())
  await send.click()
  expect(writes).toHaveLength(0)
  let question = ''
  page.once('dialog', (d) => {
    question = d.message()
    return d.accept()
  })
  await send.click()
  await expect(dialog).toContainText('Drive memberi akses Editor')
  expect(question).toContain(address)
  expect(writes).toHaveLength(1)
  const url = new URL(writes[0].url)
  expect(url.pathname).toBe('/drive/v3/files/' + fileId + '/permissions')
  expect(url.searchParams.get('sendNotificationEmail')).toBe('true')
  expect(writes[0].body).toEqual({ type: 'user', role: 'writer', emailAddress: address })
  const note = url.searchParams.get('emailMessage')!
  expect(note).toContain(page.url() + '#join=' + fileId)
  expect(note).not.toContain(address)
  expect(note).not.toContain(pass)
  expect(note).not.toContain('owner-token')
  expect(cloud.writes).toBe(1)
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(address)
})

test('an invitation opens directly, restricts Picker and leaves another family alone', async ({
  browser,
  page: owner,
}) => {
  test.setTimeout(65000)
  const cloud = new MockDocs()
  const phone = await browser.newPage({ viewport: { width: 320, height: 740 } })
  try {
    await fakeGoogle(owner, 'owner-token', cloud)
    const dialog = await createEmptyFamily(owner)
    await owner.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }))
    await dialog.getByRole('button', { name: 'Salin tautan undangan' }).click()
    const link = await dialog.getByLabel('Salin tautan ini secara manual').inputValue()
    expect(link).toBe(owner.url() + '#join=' + fileId)
    await fakeGoogle(phone, 'spouse-token', cloud)
    await phone.goto(link)
    await expect(phone.getByText('Kamu diundang ke buku keluarga')).toBeVisible()
    await expect(phone).toHaveURL(owner.url())
    expect([...cloud.tokens]).toEqual(['Bearer owner-token'])
    await configure(phone, true)
    await pwd(phone).fill(pass)
    await phone.getByRole('button', { name: 'Lanjutkan dengan Google' }).click()
    await phone.getByText('Invited ' + fileId, { exact: true }).click()
    await synced(phone)
    await close(phone)
    await phone.goto(owner.url() + '#join=other-abcdef012345')
    await expect(phone.getByText(/Perangkat ini terhubung ke buku keluarga lain/)).toBeVisible()
    await expect(phone.getByRole('dialog')).toHaveCount(0)
    expect(cloud.writes).toBe(1)
  } finally {
    await phone.close()
  }
})

test('invitation rejects an unexpected Picker result before any document read', async ({
  page,
}) => {
  const cloud = new MockDocs()
  await fakeGoogle(page, 'spouse-token', cloud)
  await page.goto('./#join=short')
  await expect(page.getByText(/Tautan undangan tidak valid/)).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.goto('./#join=target-abcdef012345')
  await expect(page.getByText('Kamu diundang ke buku keluarga')).toBeVisible()
  await configure(page, true)
  await pwd(page).fill(pass)
  await page.getByRole('button', { name: 'Lanjutkan dengan Google' }).click()
  await page.getByText('Invited target-abcdef012345').click()
  await expect(page.getByRole('alert')).toContainText('Dokumen tidak cocok dengan undangan')
  expect(cloud.tokens.size).toBe(0)
})

test('owner reviews access on mobile and cancels or confirms removal without changing the ledger', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 })
  const cloud = new MockDocs()
  await fakeGoogle(page, 'owner-token', cloud, false)
  const members = [
    { id: '012', type: 'user', role: 'owner', emailAddress: 'owner@example.org' },
    {
      id: '456',
      type: 'user',
      role: 'writer',
      emailAddress: 'very-long-family-address@example.org',
      permissionDetails: [{ inherited: false }],
    },
    {
      id: '789',
      type: 'user',
      role: 'writer',
      emailAddress: 'other@example.org',
      permissionDetails: [{ inherited: true }],
    },
    { id: '987', type: 'group', role: 'writer', emailAddress: 'group@example.org' },
  ]
  let removed = 0
  await page.route('https://www.googleapis.com/drive/v3/files/**', async (route) => {
    const req = route.request()
    if (!req.url().includes('/permissions')) return route.fallback()
    if (req.method() === 'DELETE') {
      expect(req.url()).toBe(
        'https://www.googleapis.com/drive/v3/files/' + fileId + '/permissions/456',
      )
      removed++
      members.splice(1, 1)
      return route.fulfill({ status: 204 })
    }
    return route.fulfill({ json: { permissions: members } })
  })
  page.once('dialog', (d) => d.accept())
  const dialog = await createEmptyFamily(page)
  await expect(dialog.getByText('owner@example.org')).toBeVisible()
  await expect(dialog.getByText('other@example.org')).toBeVisible()
  await expect(dialog).toContainText('Ada akses lain')
  const remove = dialog.getByRole('button', { name: /Cabut akses/ })
  await expect(remove).toHaveCount(1)
  await expect(remove).toHaveAccessibleName('Cabut akses very-long-family-address@example.org')
  expect(await dialog.evaluate((d) => d.scrollWidth - d.clientWidth)).toBeLessThanOrEqual(1)
  page.once('dialog', (d) => d.dismiss())
  await remove.click()
  expect(removed).toBe(0)
  let prompt = ''
  page.once('dialog', (d) => {
    prompt = d.message()
    return d.accept()
  })
  await remove.click()
  await expect(dialog).toContainText('dicabut')
  expect(prompt).toContain('very-long-family-address@example.org')
  await expect(remove).toHaveCount(0)
  await dialog.getByRole('button', { name: 'Perbarui daftar akses' }).click()
  await expect(dialog.getByText('owner@example.org')).toBeVisible()
  expect(removed).toBe(1)
  expect(cloud.writes).toBe(1)
})

test('a reconnected member cannot invite, copy a link or revoke another user', async ({
  browser,
  page: owner,
}) => {
  test.setTimeout(65000)
  const cloud = new MockDocs()
  const page = await browser.newPage()
  try {
    await fakeGoogle(owner, 'owner-token', cloud)
    await createEmptyFamily(owner)
    await fakeGoogle(page, 'spouse-token', cloud)
    await personal(page)
    await page.getByRole('button', { name: 'Gabung keluarga' }).click()
    await configure(page, true)
    await pwd(page).fill(pass)
    await page.getByRole('button', { name: 'Pilih buku di Drive' }).click()
    await page.getByText('Mock Picker').click()
    await synced(page)
    await page.reload()
    await settings(page)
    await pwd(page).fill(pass)
    await page.getByRole('button', { name: 'Sambungkan kembali' }).click()
    await synced(page)
    await expect(page.getByText(/Hanya pemilik/)).toBeVisible()
    await expect(
      page.getByRole('button', { name: /Cabut akses|Kirim undangan|Salin tautan undangan/ }),
    ).toHaveCount(0)
  } finally {
    await page.close()
  }
})
