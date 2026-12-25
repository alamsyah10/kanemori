import { chromium } from 'playwright'
import { readFile, writeFile } from 'node:fs/promises'
const b = await chromium.launch({ executablePath: process.env.CHROME_BIN })
const page = await b.newPage()
const src = 'data:image/svg+xml;base64,' + (await readFile('public/icon.svg')).toString('base64')
for (const size of [192, 512]) {
  const data = await page.evaluate(
    async ({ src, size }) => {
      const im = new Image()
      im.src = src
      await im.decode()
      const c = document.createElement('canvas')
      c.width = c.height = size
      c.getContext('2d').drawImage(im, 0, 0, size, size)
      return c.toDataURL().split(',')[1]
    },
    { src, size },
  )
  await writeFile('public/icon-' + size + '.png', Buffer.from(data, 'base64'))
}
await b.close()
