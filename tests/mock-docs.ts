// Fake the parts of Google Docs used here, including a mandatory atomic write
// precondition. Never use a Google token or contact Google in these tests.
export const fileId = 'family-doc-0123456789'
export class MockDocs {
  text = ''
  revision = 0
  writes = 0
  created = false
  public tokens = new Set<string>()
  call(url: string, method: string, token: string, body?: string) {
    this.tokens.add(token)
    const path = new URL(url).pathname
    const json = (data: unknown, status = 200) => ({ status, body: JSON.stringify(data) })
    if (token === 'Bearer expired') return json({}, 401)
    if (token === 'Bearer outsider') return json({}, 403)
    const revisionId = token === 'Bearer reader' ? undefined : 'r' + this.revision
    const meta = { documentId: fileId, revisionId }
    if (path === '/v1/documents' && method === 'POST' && !this.created) {
      this.created = true
      return json(meta)
    }
    if (!this.created || !path.startsWith('/v1/documents/' + fileId)) return json({}, 404)
    if (method === 'GET') {
      let pos = 1
      const parts = this.text.split('\n').map((line) => {
        pos += line.length + 1
        return { endIndex: pos, paragraph: { elements: [{ textRun: { content: line + '\n' } }] } }
      })
      return json({ ...meta, body: { content: [{ sectionBreak: {}, endIndex: 1 }, ...parts] } })
    }
    if (method !== 'POST' || !path.endsWith(':batchUpdate')) return json({}, 405)
    const { requests, writeControl } = JSON.parse(body || '{}')
    if (!revisionId || writeControl?.requiredRevisionId !== revisionId) return json({}, 400)
    if (this.text.length) {
      const range = requests.shift()?.deleteContentRange?.range
      if (range?.startIndex !== 1 || range.endIndex !== this.text.length + 1)
        throw Error('Invalid deletion')
    }
    if (requests.length !== 1 || requests[0].insertText.location.index !== 1)
      throw Error('Invalid insertion')
    this.text = requests[0].insertText.text
    this.revision++
    this.writes++
    return json({})
  }
}
