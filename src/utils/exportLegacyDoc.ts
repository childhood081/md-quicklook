import * as CFB from 'cfb'
import { textBlocks } from './exportText'

// Word 97 FIB, Normal style, fonts and section defaults from a blank macOS
// textutil document. No document text, file properties or author streams.
const fib = '7KXBAAAAAAAAAPASvwAAAAAAAREAAQABAAYAAAYGAAAOAGRkZGQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWAAAOAABTeAAAU3gAAAMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//8PAAAAAAAAAAAA//8PAAAAAAAAAAAA//8PAAAAAAAAAAAAAAAAAAAAAABsAAAAAACiAAAAAAAAAKIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAKIAAAAUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAALYAAAAMAAAAwgAAAAwAAAAAAAAAAAAAAO8AAAD+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA7QEAACACAAAAAAAAAAAAANoAAAAVAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADOAAAADAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=='
const defaults = 'EgAPAAoAAQBpAA8AAgADAAMAAwA0AABA8f8CADQAAAAGAE4AbwByAG0AYQBsAAAAAgAAABQAQ0oYAE9KAwBQSgMAUUoDAG1ICQQAAAAAAAAAAAAAAAAAAAAAAAA8AEFA8v+hADwAAAAWAEQAZQBmAGEAdQBsAHQAIABQAGEAcgBhAGcAcgBhAHAAaAAgAEYAbwBuAHQAAAAAAAAAAAAAAAAAAAAAAAMAAAAAAP////8AAP////8ABgAABgYAAAQAAAAABgAABgYAAAUAAAAABgAABgYAAAYAAAACEAAAAAAAAAADAAAAAAAABgAAAAAEAAAARwaQAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFQAaQBtAGUAcwAgAE4AZQB3ACAAUgBvAG0AYQBuAAAANQaQAQIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFMAeQBtAGIAbwBsAAAAMwaQAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEEAcgBpAGEAbAAAAEcGkAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABIAGUAbAB2AGUAdABpAGMAYQAgAEwAaQBnAGgAdAAAACAABAAwCIgYAPDQAgAAaAEAAAAA2ktsJtpLbCYAAAAAAQAAAAAAAAAAAAAAAAABAAEAAAAEAAMQAQAAAAAAAAAAAAAAAQABAAAAAQAAAAAAAAAgAwDwEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAClBsAHtAC0AIAAEjAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAACIEAAAAAAAAAAAA8BAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA='
const decode = (base64: string) => Uint8Array.from(atob(base64), c => c.charCodeAt(0))
const sector = 512
const start = 3 * sector
const groupSize = 20

// Single uncompressed UTF-16 piece. MS-DOC CP values count UTF-16 code
// units, but formatting runs and their page indexes use byte offsets (FC).
export function generateLegacyDoc(markdown: string): Uint8Array {
  const blocks = textBlocks(markdown)
  if (!blocks.length) blocks.push({ text: '', level: 0 })
  const offsets = [start]
  const lines = blocks.map(({ text }) => {
    const line = text.replace(/[\0-\x08\x0a-\x1f]/g, '') + '\r'
    offsets.push(offsets[offsets.length - 1] + 2 * line.length)
    return line
  })
  const end = offsets[blocks.length]
  const chars = (end - start) / 2
  const firstPage = Math.ceil(end / sector)
  const pages = Math.ceil(blocks.length / groupSize)
  const indexSize = 8 * pages + 4
  const tableBase = decode(defaults)
  const wordSize = Math.max(4096, (firstPage + pages * 2) * sector)
  if (wordSize > 32 * 1024 * 1024) throw new Error('Document too large for DOC')
  const word = new Uint8Array(wordSize)
  const table = new Uint8Array(Math.max(4096, tableBase.length + 2 * indexSize))
  word.set(decode(fib))
  table.set(tableBase)
  const w = new DataView(word.buffer)
  const t = new DataView(table.buffer)
  w.setUint32(28, end, true) // fcMac
  w.setUint32(64, word.length, true) // cbMac
  w.setUint32(76, chars, true) // ccpText
  t.setUint32(166, chars, true) // section end
  t.setUint32(227, chars, true) // piece end
  word.fill(0, 154 + 86 * 8, 154 + 87 * 8) // no cached layout
  table.fill(0, 182, 218)
  let cursor = start
  for (const line of lines) {
    for (let j = 0; j < line.length; j++, cursor += 2) {
      w.setUint16(cursor, line.charCodeAt(j), true)
    }
  }

  // Each table maps ranges of text to 512-byte character/paragraph pages.
  for (const kind of [0, 1]) {
    const location = tableBase.length + kind * indexSize
    const field = 154 + (12 + kind) * 8
    w.setUint32(field, location, true)
    w.setUint32(field + 4, indexSize, true)
    t.setUint32(location + pages * 4, end, true)
    for (let p = 0; p < pages; p++) {
      const first = p * groupSize
      const count = Math.min(groupSize, blocks.length - first)
      const page = firstPage + kind * pages + p
      const pos = page * sector
      t.setUint32(location + p * 4, offsets[first], true)
      t.setUint32(location + (pages + 1 + p) * 4, page, true)
      for (let i = 0; i <= count; i++) w.setUint32(pos + 4 * i, offsets[first + i], true)
      const pointers = pos + 4 * (count + 1)
      for (let i = 0; i < count; i++) {
        const level = blocks[first + i].level
        if (kind === 0) {
          const location = 180 + i * 16
          const size = [24, 48, 38, 32, 28, 25, 23][level]
          word[pointers + i] = location / 2
          word.set([7, 0x43, 0x4a, size, 0, 0x35, 0x08, level ? 1 : 0], pos + location)
        } else if (level) {
          const location = 360 + i * 6
          word[pointers + i * 13] = location / 2
          word.set([3, 0, 0, 0x40, 0x26, level - 1], pos + location)
        }
      }
      word[pos + 511] = count
    }
  }

  const file = CFB.utils.cfb_new()
  CFB.utils.cfb_add(file, 'WordDocument', word)
  CFB.utils.cfb_add(file, '1Table', table)
  return new Uint8Array(CFB.write(file, { type: 'array' }))
}
