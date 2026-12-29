import { readdir, readFile, writeFile } from 'node:fs/promises'
const notices = []
for (const pkg of [
  'react',
  'i18next',
  'react-i18next',
  'html-parse-stringify',
  'react-dom',
  'scheduler',
  'dexie',
  'lucide-react',
  'fflate',
  'write-excel-file',
  'zod',
  '@fontsource-variable/inter',
  '@fontsource-variable/plus-jakarta-sans',
]) {
  const dir = 'node_modules/' + pkg + '/'
  const license = (await readdir(dir)).find((n) => /^licen[cs]e(\.md|\.txt)?$/i.test(n))
  if (!license) throw Error('License not found: ' + pkg)
  notices.push(pkg + '\n' + (await readFile(dir + license, 'utf8')))
}
await writeFile('public/THIRD-PARTY-NOTICES.txt', notices.join('\n\n').replaceAll('\r\n', '\n'))
