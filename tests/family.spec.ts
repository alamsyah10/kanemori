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

async function fakeGoogle(p: Page, who: string, cloud: MockDocs) {
  p.on('dialog', (d) => d.accept())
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
         DocsView:class{setLabel(){return this} setMode(){return this} setMimeTypes(){return this} setOwnedByMe(){return this}},
         PickerBuilder:class{
           setTitle(){return this} setDeveloperKey(v){if(v!==${JSON.stringify(testKey)})throw Error('key');return this}
           setAppId(v){if(v!==${JSON.stringify(testProject)})throw Error('project');return this}
           setOAuthToken(v){if(v!=='${who}')throw Error('token');return this}
           setCallback(fn){this.cb=fn;return this} addView(){return this}
           build(){return {setVisible:()=>{
             const btn=document.createElement('button')
             btn.innerText='Mock Picker'
             btn.onclick=()=>{btn.remove();this.cb({action:'picked',docs:[{id:'${fileId}'}]})}
             document.body.append(btn)
           }}}
         }
       };callback()
    }}`,
    }),
  )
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
