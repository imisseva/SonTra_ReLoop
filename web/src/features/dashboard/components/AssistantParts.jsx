import React from 'react'

import AssistantTable from './AssistantTable'
import DynamicChartRenderer from './DynamicChartRenderer'
import MarkdownText from './MarkdownText'

/**
 * Render `message.parts` của assistant: text (Markdown nhẹ), chart và table.
 * Part lạ bị bỏ qua để không làm vỡ bubble; nếu không có part nào thì dùng text fallback.
 */
function isRenderablePart(part) {
  if (!part || typeof part !== 'object') return false
  if (part.type === 'text') return Boolean(part.text)
  if (part.type === 'chart') return Boolean(part.chart)
  if (part.type === 'table') {
    return Boolean(part.table?.columns?.length && part.table?.rows?.length)
  }
  return false
}

export default function AssistantParts({ parts, fallback }) {
  const list = Array.isArray(parts) ? parts : []

  if (!list.some(isRenderablePart)) {
    return fallback ? <MarkdownText text={fallback} /> : null
  }

  return (
    <>
      {list.map((part, index) => {
        if (!part || typeof part !== 'object') return null
        if (part.type === 'text' && part.text) {
          return <MarkdownText key={`text-${index}`} text={part.text} />
        }
        if (part.type === 'chart') {
          return <DynamicChartRenderer key={`chart-${index}`} chart={part.chart} />
        }
        if (part.type === 'table') {
          return <AssistantTable key={`table-${index}`} table={part.table} />
        }
        return null
      })}
    </>
  )
}
