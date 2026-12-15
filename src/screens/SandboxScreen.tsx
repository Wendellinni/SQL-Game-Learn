import { BackIcon } from '../components/Icons'
import { SqlEditor } from '../components/SqlEditor'
import { TablePanel } from '../components/TablePanel'
import { ResultsPanel, useSchemaHint } from '../components/Workspace'
import { useGame, useSandbox } from '../state/GameProvider'

export function SandboxScreen() {
  const { go, content } = useGame()
  const sb = useSandbox()
  const schema = useSchemaHint(sb.datasetId)
  return (
    <div className="screen">
      <div className="quest-head orn">
        <button className="back-link" onClick={() => go({ screen: 'map' })}><BackIcon />Map</button>
        <h2 className="display title">Sandbox</h2>
        <span className="muted small">Free practice. Nothing is graded; changes last until you reset.</span>
        <select className="push" value={sb.datasetId} onChange={(e) => sb.setDatasetId(e.target.value)}>
          {sb.datasetIds.map((d) => <option key={d} value={d}>{content.datasets[d].title}</option>)}
        </select>
        <button className="btn outline" onClick={sb.reset}>Reset data</button>
      </div>
      <div className="workspace">
        <div className="ws-left">
          {sb.dataset && <div className="task orn"><span className="label">Dataset</span><h3 className="display">{sb.dataset.title}</h3><p>{sb.dataset.description}</p><p className="muted small">The table view shows the original data. Your changes show up in your own queries.</p></div>}
          {sb.dataset && <TablePanel datasetId={sb.datasetId} tables={sb.dataset.tables_shown} />}
        </div>
        <div className="ws-right">
          <div className="panel editor-panel">
            <div className="panel-head"><span className="label">Spellbook</span><span className="muted small push">PostgreSQL</span></div>
            <SqlEditor value={sb.sql} onChange={sb.setSql} onRun={sb.run} tables={schema} />
            <div className="panel-foot">
              <span className="muted small">Ctrl + Enter to run</span>
              <button className="btn arcane push" onClick={sb.run} disabled={!sb.ready || sb.running}>{sb.ready ? 'Run' : 'Loading…'}</button>
            </div>
          </div>
          <ResultsPanel output={sb.output} status={sb.running ? 'running' : sb.output?.error ? 'error' : 'idle'} messages={sb.output?.error ? [sb.output.error.message] : []} />
        </div>
      </div>
    </div>
  )
}
