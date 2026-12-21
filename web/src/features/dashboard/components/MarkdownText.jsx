import React from 'react'

const INLINE_PATTERN =
  /(\*\*[^*]+\*\*|__[^_]+__|`[^`]+`|\[[^\]]+\]\([^)]+\)|\*[^*\n]+\*|_[^_\n]+_)/g

function safeHref(rawUrl) {
  const url = String(rawUrl || '').trim()
  if (!url) return null
  if (/^(https?:|mailto:|tel:)/i.test(url)) return url
  if (url.startsWith('/') || url.startsWith('#')) return url
  return null
}

function renderInline(text, keyPrefix) {
  const source = String(text ?? '')
  const nodes = []
  const pattern = new RegExp(INLINE_PATTERN.source, 'g')
  let lastIndex = 0
  let tokenIndex = 0
  let match

  while ((match = pattern.exec(source)) !== null) {
    if (match.index > lastIndex) nodes.push(source.slice(lastIndex, match.index))

    const token = match[0]
    const key = `${keyPrefix}-${tokenIndex++}`

    if (token.startsWith('**') || token.startsWith('__')) {
      nodes.push(<strong key={key}>{renderInline(token.slice(2, -2), key)}</strong>)
    } else if (token.startsWith('`')) {
      nodes.push(
        <code key={key} className="rounded bg-black/5 px-1 py-0.5 text-[0.9em]">
          {token.slice(1, -1)}
        </code>
      )
    } else if (token.startsWith('[')) {
      const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token)
      const href = link ? safeHref(link[2]) : null
      nodes.push(
        href ? (
          <a
            key={key}
            href={href}
            className="underline text-[var(--sr-accent)]"
            target={href.startsWith('http') ? '_blank' : undefined}
            rel={href.startsWith('http') ? 'noreferrer' : undefined}
          >
            {renderInline(link[1], key)}
          </a>
        ) : (
          token
        )
      )
    } else {
      nodes.push(<em key={key}>{renderInline(token.slice(1, -1), key)}</em>)
    }

    lastIndex = pattern.lastIndex
  }

  if (lastIndex < source.length) nodes.push(source.slice(lastIndex))
  return nodes
}

function parseBlocks(text) {
  const lines = String(text ?? '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
  const blocks = []
  let paragraph = []
  let list = null

  const flushParagraph = () => {
    if (!paragraph.length) return
    blocks.push({ type: 'paragraph', lines: paragraph })
    paragraph = []
  }

  const flushList = () => {
    if (!list) return
    blocks.push(list)
    list = null
  }

  for (const line of lines) {
    const trimmed = line.trim()

    if (!trimmed) {
      flushParagraph()
      flushList()
      continue
    }

    const heading = /^(#{1,3})\s+(.*)$/.exec(trimmed)
    if (heading) {
      flushParagraph()
      flushList()
      blocks.push({ type: 'heading', level: heading[1].length, text: heading[2] })
      continue
    }

    const unordered = /^[-*+]\s+(.*)$/.exec(trimmed)
    const ordered = /^\d+[.)]\s+(.*)$/.exec(trimmed)
    if (unordered || ordered) {
      flushParagraph()
      const isOrdered = Boolean(ordered)
      if (!list || list.ordered !== isOrdered) {
        flushList()
        list = { type: 'list', ordered: isOrdered, items: [] }
      }
      list.items.push((unordered || ordered)[1])
      continue
    }

    flushList()
    paragraph.push(trimmed)
  }

  flushParagraph()
  flushList()
  return blocks
}

/**
 * Lightweight Markdown renderer for assistant replies.
 * Supports paragraphs, line breaks, headings, ordered/unordered lists,
 * bold, italic, inline code and safe links without adding a dependency.
 */
export default function MarkdownText({ text, className = '' }) {
  const blocks = parseBlocks(text)
  if (!blocks.length) return null

  return (
    <div className={`reloop-markdown space-y-2 ${className}`.trim()}>
      {blocks.map((block, blockIndex) => {
        const key = `block-${blockIndex}`

        if (block.type === 'heading') {
          const Heading = block.level <= 2 ? 'h3' : 'h4'
          return (
            <Heading
              key={key}
              className="m-0 text-base font-semibold text-[var(--sr-text-primary)]"
            >
              {renderInline(block.text, key)}
            </Heading>
          )
        }

        if (block.type === 'list') {
          const List = block.ordered ? 'ol' : 'ul'
          return (
            <List
              key={key}
              className={block.ordered ? 'list-decimal space-y-1 pl-5' : 'list-disc space-y-1 pl-5'}
            >
              {block.items.map((item, itemIndex) => (
                <li key={`${key}-${itemIndex}`}>{renderInline(item, `${key}-${itemIndex}`)}</li>
              ))}
            </List>
          )
        }

        return (
          <p key={key} className="m-0">
            {block.lines.map((line, lineIndex) => (
              <React.Fragment key={`${key}-${lineIndex}`}>
                {lineIndex > 0 && <br />}
                {renderInline(line, `${key}-${lineIndex}`)}
              </React.Fragment>
            ))}
          </p>
        )
      })}
    </div>
  )
}