import { useEffect, useState } from 'react'
import { runOnly } from '../engine/grader'
import type { ResultSet } from '../engine/types'
import { useGame } from '../state/GameProvider'
import { ResultTable } from './ResultTable'

/** Shows the dataset's tables, one tab per table. */
export function TablePanel({ datasetId, tables, setupSql }: { datasetId: string; tables: string[]; setupSql?: string | null }) {
  const { content, backend } = useGame()
  const [tab, setTab] = useState(tables[0])
  const [data, setData] = useState<{ rs: ResultSet; count: number } | null>(null)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    if (!tables.includes(tab)) setTab(tables[0])
  }, [tables, tab])

  useEffect(() => {
    if (!tab) return
    let live = true
    setData(null)
    runOnly(backend, content, datasetId, `SELECT count(*) FROM "${tab}"; SELECT * FROM "${tab}" LIMIT 200;`, setupSql)
      .then((out) => {
        if (!live) return
        if (out.error) setErr(out.error.message)
        else {
          setErr(null)
          setData({ rs: out.last!.resultSet!, count: Number(out.all[0].resultSet!.rows[0][0]) })
        }
      })
      .catch((e) => live && setErr(String(e)))
    return () => {
      live = false
    }
  }, [backend, content, datasetId, tab, setupSql])

  return (
    <div className="panel table-panel">
      <div className="tabs">
        {tables.map((t) => (
          <button key={t} className={'tab ' + (t === tab ? 'active' : '')} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
        <span className="muted small push">{data ? `${data.count} rows` : ''}</span>
      </div>
      {err ? <div className="error pad">{err}</div> : data ? <ResultTable rs={data.rs} /> : <div className="muted pad">Opening the ledger…</div>}
    </div>
  )
}
