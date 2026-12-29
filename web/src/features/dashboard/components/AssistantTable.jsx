import React from 'react'
import './AssistantTable.css'

const numberFormatter = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 })

function formatCell(value, column) {
  if (value === null || value === undefined || value === '') return '—'
  if (column?.type === 'number' && typeof value === 'number' && Number.isFinite(value)) {
    const unit = String(column.unit || '').trim()
    if (unit === 'VND') return `${numberFormatter.format(value)} đ`
    if (unit === '%') return `${numberFormatter.format(value)}%`
    if (unit) return `${numberFormatter.format(value)} ${unit}`
    return numberFormatter.format(value)
  }
  return String(value)
}

/**
 * Render a `table` part emitted by the AI agent (e.g. revenue by tour/vendor).
 * Columns and rows are validated by the backend response schema.
 */
export default function AssistantTable({ table }) {
  const columns = Array.isArray(table?.columns) ? table.columns : []
  const rows = Array.isArray(table?.rows) ? table.rows : []
  if (!columns.length || !rows.length) return null

  return (
    <figure className="reloop-table-card">
      {table.title && <figcaption className="reloop-table-title">{table.title}</figcaption>}
      {table.description && <p className="reloop-table-desc">{table.description}</p>}
      <div className="reloop-table-scroll">
        <table className="reloop-table">
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column.key} scope="col" className={column.type === 'number' ? 'is-number' : ''}>
                  {column.label || column.key}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => (
              <tr key={`row-${rowIndex}`}>
                {columns.map((column) => (
                  <td key={column.key} className={column.type === 'number' ? 'is-number sr-tabular' : ''}>
                    {formatCell(row?.[column.key], column)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  )
}
