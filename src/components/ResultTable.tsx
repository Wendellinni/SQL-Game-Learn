import { config } from '../engine/config'
import type { ResultSet } from '../engine/types'

function fmt(v: unknown): string {
  if (v === null || v === undefined) return 'NULL'
  if (typeof v === 'object') return JSON.stringify(v)
  return String(v)
}

export function ResultTable({ rs }: { rs: ResultSet }) {
  const rows = rs.rows.slice(0, config.displayRowLimit)
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>
            {rs.columns.map((c, i) => (
              <th key={i}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((v, j) => (
                <td key={j} className={v === null ? 'null' : ''}>
                  {fmt(v)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {rs.rows.length > rows.length && <div className="muted small pad">Showing first {rows.length} rows.</div>}
    </div>
  )
}
