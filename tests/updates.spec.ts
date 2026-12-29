import { test as base, expect, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'

// A real origin is required. Playwright page routes cannot replace the browser's
// own request for an updated service worker. Serve two builds on the same port.
const test = base.extend<{ deploy: (partial?: boolean) => string }>({
  deploy: async ({ page, baseURL }, use) => {
    const html = readFileSync('dist/index.html', 'utf8')
    const worker = readFileSync('dist/sw.js', 'utf8')
    const id = html.match(/name="kanemori-build" content="([a-f0-9]+)"/)![1]
    const next = 'b'.repeat(id.length)
    let home = html
    let script = worker
    const server = createServer(async (req, res) => {
      const path = req.url!.slice(1)
      res.setHeader('Cache-Control', 'no-cache')
      if (path === 'sw.js' || !path) {
        res.setHeader('Content-Type', path ? 'text/javascript' : 'text/html')
        res.end(path ? script : home)
        return
      }
      // Other files, including lazy imports, are the real production assets.
      try {
        const file = await fetch(baseURL + path)
        res.writeHead(file.status, { 'Content-Type': file.headers.get('content-type')! })
        res.end(Buffer.from(await file.arrayBuffer()))
      } catch {
        res.writeHead(503).end()
      }
    })
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    try {
      await page.goto('http://127.0.0.1:' + (server.address() as AddressInfo).port + '/')
      await page.getByRole('button', { name: 'Coba demo' }).click()
      await expect(page.locator('.summary')).toBeVisible()
      await page.waitForFunction(() => !!navigator.serviceWorker.controller)
      await use((partial = false) => {
        script = worker.replaceAll(id, next)
        if (!partial) home = html.replaceAll(id, next)
        return next
      })
    } finally {
      server.close()
      server.closeAllConnections()
    }
  },
})

// The app localizes the document title. Check the build the browser actually loaded.
const build = (p: Page) => p.locator('meta[name="kanemori-build"]')
const reconnect = (p: Page) => p.evaluate(() => window.dispatchEvent(new Event('online')))

test('updates an idle tab and protects an unsaved transaction in another tab', async ({
  page,
  context,
  deploy,
}) => {
  const idle = await context.newPage()
  await idle.goto(page.url())
  await expect(idle.locator('.summary')).toBeVisible()
  await page.locator('.mainadd').click()
  await page.getByLabel('Nominal (¥)', { exact: true }).fill('125')
  await page.getByLabel('Nama transaksi').fill('Kopi uji')
  await page.getByRole('combobox', { name: 'Rekening' }).selectOption({ label: 'Bank Sakura' })
  const next = deploy()
  await reconnect(idle)
  await expect(build(idle)).toHaveAttribute('content', next, { timeout: 12000 })
  await expect(build(page)).not.toHaveAttribute('content', next)
  await expect(page.getByLabel('Nama transaksi')).toHaveValue('Kopi uji')
  await page.getByRole('button', { name: 'Simpan', exact: true }).click()
  await expect(build(page)).toHaveAttribute('content', next, { timeout: 10000 })
  await expect(page.getByText('Kopi uji').first()).toBeVisible()
  await context.setOffline(true)
  await page.reload()
  await expect(build(page)).toHaveAttribute('content', next)
  await expect(page.getByText('Kopi uji').first()).toBeVisible()
})

test('rejects a partial release and retries the next time the app is online', async ({
  page,
  deploy,
}) => {
  const next = deploy(true)
  const state = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready
    const result = new Promise<string>((resolve) => {
      registration.onupdatefound = () => {
        const worker = registration.installing!
        worker.onstatechange = () => {
          if (['redundant', 'activated'].includes(worker.state)) resolve(worker.state)
        }
      }
    })
    await registration.update()
    return result
  })
  expect(state).toBe('redundant')
  await expect(build(page)).not.toHaveAttribute('content', next)
  await expect(page.locator('.summary')).toBeVisible()
  deploy()
  await reconnect(page)
  await expect(build(page)).toHaveAttribute('content', next, { timeout: 12000 })
})
