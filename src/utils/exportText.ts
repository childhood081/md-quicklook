import MarkdownIt from 'markdown-it'
import { getMarkdownBody } from './markdown'

const parser = new MarkdownIt({ html: false })

export function textBlocks(markdown: string) {
  const blocks: { text: string; level: number }[] = []
  const lists: (number | null)[] = []
  let level = 0
  let quote = 0
  let prefix = ''
  let row: string[] | undefined
  function add(value: string) {
    const lines = value.replace(/\n$/, '').split('\n')
    for (const line of lines) {
      blocks.push({ text: '> '.repeat(quote) + prefix + line, level })
      prefix = ''
    }
  }

  for (const token of parser.parse(getMarkdownBody(markdown), {})) {
    switch (token.type) {
      case 'heading_open': level = Number(token.tag.slice(1)); break
      case 'heading_close': level = 0; break
      case 'blockquote_open': quote++; break
      case 'blockquote_close': quote--; break
      case 'ordered_list_open': lists.push(Number(token.attrGet('start') ?? 1)); break
      case 'bullet_list_open': lists.push(null); break
      case 'ordered_list_close':
      case 'bullet_list_close': lists.pop(); break
      case 'list_item_open': {
        const i = lists.length - 1
        const number = lists[i]
        prefix = '  '.repeat(i) + (number == null ? '• ' : number + '. ')
        if (number != null) lists[i] = number + 1
        break
      }
      case 'list_item_close': prefix = ''; break
      case 'hr': add('────────'); break
      case 'code_block':
      case 'fence': add(token.content); break
      case 'tr_open': row = []; break
      case 'tr_close': add(row!.join('\t')); row = undefined; break
      case 'inline': {
        const value = (token.children ?? []).map(child =>
          child.type === 'softbreak' || child.type === 'hardbreak' ? '\n' : child.content
        ).join('')
        if (row) row.push(value)
        else if (!level || value.trim()) add(value)
        break
      }
    }
  }
  return blocks
}

export function exportText(markdown: string): string {
  return textBlocks(markdown).map(block => block.text).join('\n')
}
