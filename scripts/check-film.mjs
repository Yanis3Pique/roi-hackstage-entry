import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const media = await readFile(new URL('../public/roi-demo.mp4', import.meta.url))
const url = new URL('/roi-demo.mp4', process.argv[2] || 'http://127.0.0.1:8787')
const size = media.byteLength
for (const [range, start, end] of [
  ['0-1', 0, 1],
  ['60123-159600', 60123, 159600],
  ['-315', size - 315, size - 1],
  [String(size - 888) + '-', size - 888, size - 1],
  ['0-', 0, size - 1],
]) {
  const res = await fetch(url, { headers: { Range: 'bytes=' + range } })
  assert.equal(res.status, 206)
  assert.equal(res.headers.get('Content-Range'), 'bytes ' + start + '-' + end + '/' + size)
  const data = Buffer.from(await res.arrayBuffer())
  assert.ok(data.equals(media.subarray(start, end + 1)))
}
const invalid = await fetch(url, { headers: { Range: 'bytes=' + size + '-' } })
assert.equal(invalid.status, 416)
console.log('Verified full playback, four partial requests and one invalid range')

const deck = await readFile(new URL('../public/roi-Zumzet.pptx', import.meta.url))
const download = await fetch(new URL('/roi-Zumzet.pptx', url))
assert.equal(download.status, 200)
assert.equal(download.headers.get('Content-Type'), 'application/vnd.openxmlformats-officedocument.presentationml.presentation')
assert.equal(download.headers.get('Content-Disposition'), 'attachment; filename="roi-Zumzet.pptx"')
assert.equal(download.headers.get('X-Content-Type-Options'), 'nosniff')
assert.ok(Buffer.from(await download.arrayBuffer()).equals(deck))
console.log('Verified the public PowerPoint download and file contents')
