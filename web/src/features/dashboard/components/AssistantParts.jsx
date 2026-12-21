import React from 'react'

import DynamicChartRenderer from './DynamicChartRenderer'
import MarkdownText from './MarkdownText'

/**
 * Render `message.parts` của assistant: text (Markdown nhẹ) + chart.
 * Part lạ bị bỏ qua để không làm vỡ bubble; nếu không có part nào thì dùng text fallback.
 */
export default function AssistantParts({ parts, fallback }) {
  const list = Array.isArray(parts) ? parts : []

  if (!list.length) {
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
        return null
      })}
    </>
  )
}
