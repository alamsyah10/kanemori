import { t as translate } from './i18n'
import { strFromU8, unzipSync } from 'fflate'
import { blank, empty, id, validate, type Book, type Entry } from './domain'
const dateOf = (v: string) =>
  /^\d{4}-\d\d-\d\d/.test(v)
    ? v.slice(0, 10)
    : new Date((Number(v) - 25569) * 86400000).toISOString().slice(0, 10)
function category(name: string) {
  const groups = [
    ['Gaji', /gaji/i],
    ['Biaya admin', /biaya (transfer|lawson|ke |kirim|pelunasan)/i],
    ['Tempat tinggal', /sewa|apartemen/i],
    ['Keluarga', /indonesia|istri/i],
    ['Makanan', /biaya hidup/i],
    ['Tagihan', /gas|listrik|docomo|rakuten|epos|utilitas/i],
    ['Tabungan', /tabungan|cadangan/i],
  ] as const
  return groups.find(([, r]) => r.test(name))?.[0] ?? 'Lainnya'
}
// Import only the supported layouts. Never evaluate expressions from a workbook.
export async function fromExcel(file: File) {
  let size = 0
  const zip = unzipSync(new Uint8Array(await file.arrayBuffer()), {
    filter: (f) => {
      if (
        !/^xl\/(sharedStrings.xml|workbook.xml|_rels\/workbook.xml.rels|worksheets\/sheet\d+.xml)$/.test(
          f.name,
        )
      )
        return false
      size += f.originalSize
      if (size > 24e6) throw Error('Isi Excel terlalu besar.')
      return true
    },
  })
  function xml(path: string) {
    if (!zip[path]) throw Error('Struktur Excel tidak didukung.')
    const raw = strFromU8(zip[path]).replace(/^\uFEFF/, '')
    if (/<!DOCTYPE/i.test(raw)) throw Error('Dokumen tidak didukung.')
    const doc = new DOMParser().parseFromString(raw, 'application/xml')
    if (doc.querySelector('parsererror')) throw Error('Excel tidak terbaca.')
    return doc
  }
  const elements = (root: Document | Element, tag: string) =>
    Array.from(root.getElementsByTagNameNS('*', tag))
  const strings = zip['xl/sharedStrings.xml']
    ? elements(xml('xl/sharedStrings.xml'), 'si').map((x) => x.textContent || '')
    : []
  const paths = new Map(
    elements(xml('xl/_rels/workbook.xml.rels'), 'Relationship').map((x) => [
      x.getAttribute('Id'),
      x.getAttribute('Target')!,
    ]),
  )
  const tabs = new Map(
    elements(xml('xl/workbook.xml'), 'sheet').map((s) => [
      s.getAttribute('name'),
      paths.get(
        s.getAttributeNS(
          'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
          'id',
        ),
      ),
    ]),
  )
  function tab(name: string) {
    const path = tabs.get(name)
    if (!path) throw Error(translate('missingSheet', { name }))
    const doc = xml(path.startsWith('/') ? path.slice(1) : 'xl/' + path)
    const cells = new Map<string, string>()
    let end = 0
    for (const c of elements(doc, 'c')) {
      const key = c.getAttribute('r')!,
        type = c.getAttribute('t')
      const value = elements(c, type === 'inlineStr' ? 'is' : 'v')[0]?.textContent ?? ''
      cells.set(key, (type === 's' ? strings[Number(value)] : value)?.trim() || '')
      end = Math.max(end, Number(key.replace(/[A-Z]/g, '')))
    }
    return { get: (key: string) => cells.get(key) || '', end: Math.min(50002, end) }
  }
  const b = empty()
  if (tabs.has('Kanemori')) {
    const a = tab('Rekening'),
      t = tab('Kanemori')
    b.payday = Number(a.get('F2'))
    for (let i = 2; i <= a.end; i++)
      if (a.get('A' + i))
        b.accounts.push({
          id: a.get('A' + i),
          name: a.get('B' + i),
          type: a.get('C' + i) as 'Bank',
          initial: Number(a.get('D' + i)),
          saveRest: a.get('E' + i) === 'Ya',
        })
    for (let i = 2; i <= t.end; i++)
      if (t.get('A' + i)) {
        const [
          key,
          date,
          name,
          kind,
          amount,
          account,
          to,
          fee,
          category,
          status,
          note,
          budgetId,
          series,
        ] = Array.from('ABCDEFGHIJKLM', (c) => t.get(c + i))
        b.entries.push({
          id: key,
          date: dateOf(date),
          ...(t.get('P' + i) && { dueDate: dateOf(t.get('P' + i)) }),
          name,
          kind: kind as Entry['kind'],
          amount: Number(amount),
          account,
          to,
          fee: Number(fee),
          category,
          done: status === 'Selesai',
          note,
          budgetId,
          series,
        })
      }
    return validate(b)
  }
  const t = tab('Transaksi'),
    s = tab('Saldo')
  if (t.get('C10') !== 'Nama singkat' || s.get('C20') !== 'Dari')
    throw Error('Pilih Kalender Keuangan v2 atau ekspor Kanemori.')
  b.accounts = Array.from('BCD', (c, i) => ({
    id: id(),
    name: s.get('B' + (6 + i)),
    initial: Number(t.get(c + '6')),
    type: i === 2 ? 'Dompet digital' : 'Bank',
    saveRest: i === 0 && s.get('D13') === 'Tabungan pribadi',
  }))
  function find(name: string) {
    if (!name) return ''
    const a = b.accounts.find((a) => a.name === name)
    if (!a) throw Error(translate('badAccount', { name }))
    return a.id
  }
  for (let i = 11; i <= t.end; i++) {
    const name = t.get('C' + i),
      status = t.get('F' + i),
      income = t.get('D' + i),
      expense = t.get('E' + i)
    if (!name && !income && !expense) continue
    if (
      !name ||
      !t.get('B' + i) ||
      !['Selesai', 'Alokasi', 'Rencana'].includes(status) ||
      (!income && !expense) ||
      (Number(income) && Number(expense))
    )
      throw Error(translate('badRow', { sheet: 'Transaksi', n: i }))
    b.entries.push({
      ...blank(
        dateOf(t.get('B' + i)),
        status === 'Alokasi' ? 'budget' : Number(income) ? 'income' : 'expense',
      ),
      name,
      category: category(name),
      amount: Number(income) || Number(expense),
      account: find(t.get('G' + i)),
      note: t.get('L' + i),
      done: status === 'Selesai',
    })
  }
  for (let i = 21; i <= s.end; i++) {
    if (!s.get('B' + i) && !s.get('E' + i)) continue
    if (!s.get('B' + i) || !s.get('E' + i) || !['Selesai', 'Rencana'].includes(s.get('F' + i)))
      throw Error(translate('badRow', { sheet: 'Saldo', n: i }))
    b.entries.push({
      ...blank(dateOf(s.get('B' + i)), 'transfer'),
      account: find(s.get('C' + i)),
      to: find(s.get('D' + i)),
      amount: Number(s.get('E' + i)),
      name: s.get('G' + i) || 'Transfer',
      done: s.get('F' + i) === 'Selesai',
    })
  }
  return validate(b)
}
export async function toExcel(b: Book) {
  const write = (await import('write-excel-file/browser')).default
  const sheet = (headers: string[], rows: (string | number)[][]) => [
    headers.map((value) => ({
      value,
      backgroundColor: '#116655',
      color: '#ffffff',
      fontWeight: 'bold' as const,
    })),
    ...rows.map((row) =>
      row.map((value) =>
        typeof value === 'number' ? { value, type: Number } : { value, type: String },
      ),
    ),
  ]
  const accounts = sheet(
    ['ID', 'Rekening', 'Jenis', 'Saldo awal', 'Simpan sisa', 'Hari gaji'],
    b.accounts.map((a) => [a.id, a.name, a.type, a.initial, a.saveRest ? 'Ya' : 'Tidak', b.payday]),
  )
  if (!b.accounts.length)
    accounts.push([
      ...[1, 2, 3, 4, 5].map(() => ({ value: '', type: String })),
      { value: b.payday, type: Number },
    ])
  const entries = sheet(
    [
      'ID',
      'Tanggal',
      'Nama',
      'Jenis',
      'Yen',
      'Rekening ID',
      'Tujuan ID',
      'Biaya',
      'Kategori',
      'Status',
      'Catatan',
      'Alokasi ID',
      'Seri',
      'Rekening',
      'Tujuan',
      'Jatuh tempo',
    ],
    b.entries.map((e) => [
      e.id,
      e.date,
      e.name,
      e.kind,
      e.amount,
      e.account,
      e.to,
      e.fee,
      e.category,
      e.done ? 'Selesai' : e.kind === 'budget' ? 'Alokasi' : 'Rencana',
      e.note,
      e.budgetId,
      e.series,
      ...[e.account, e.to].map((key) => b.accounts.find((a) => a.id === key)?.name || ''),
      e.dueDate ?? '',
    ]),
  )
  return write(
    [entries, accounts].map((data, index) => ({
      data,
      sheet: index ? 'Rekening' : 'Kanemori',
      columns: data[0].map((_, i) => ({ width: i === 2 || i === 10 ? 30 : 18 })),
    })),
  ).toBlob()
}
