export const styles = ['paragraph', 'heading1', 'heading2', 'heading3', 'heading4', 'bulletList', 'orderedList', 'blockquote'] as const
export type ClipStyle = typeof styles[number]

export function formatClip(text: string, style: ClipStyle) {
  const value = text.replace(/\r\n?/g, '\n').replace(/^\n+|\n+$/g, '')
  if (!value.trim() || style === 'paragraph') return value
  const lines = value.split('\n')
  if (style.startsWith('heading')) {
    lines[0] = '#'.repeat(Number(style.slice(-1))) + ' ' + lines[0].replace(/^#{1,6}\s+/, '')
    return lines.join('\n')
  }
  let count = 0
  return lines.map(line => {
    if (style === 'blockquote') return '> ' + line
    if (!line.trim()) return ''
    const prefix = style === 'bulletList' ? '- ' : (++count) + '. '
    return prefix + line.replace(/^\s*(?:[-+*]|\d+[.)])\s+/, '')
  }).join('\n')
}

export function clipSuffix(original: string, clip: string) {
  const eol = original.includes('\r\n') ? '\r\n' : '\n'
  const separator = !original || /(\r?\n){2}$/.test(original) ? '' : original.endsWith('\n') ? eol : eol + eol
  return separator + clip.replace(/\r?\n/g, eol)
}
