import { useState } from 'react'
import { runOnly } from '../engine/grader'
import type { LessonStep, RunOutput } from '../engine/types'
import { useGame } from '../state/GameProvider'
import { Markdown } from './Markdown'
import { SqlEditor } from './SqlEditor'
import { TablePanel } from './TablePanel'
import { ResultsPanel, useSchemaHint } from './Workspace'

export function LessonWorkspace({ lesson, onNext }: { lesson: LessonStep; onNext: () => void }) {
  const { content, backend } = useGame()
  const firstDs = lesson.examples?.[0]?.dataset_id ?? Object.keys(content.datasets)[0]
  const [datasetId, setDatasetId] = useState(firstDs)
  const [sql, setSql] = useState(lesson.examples?.[0]?.sql ?? '')
  const [output, setOutput] = useState<RunOutput | null>(null)
  const [status, setStatus] = useState('idle')
  const ds = content.datasets[datasetId]
  const schema = useSchemaHint(datasetId)

  const run = async () => {
    setStatus('running')
    const out = await runOnly(backend, content, datasetId, sql)
    setOutput(out)
    setStatus(out.error ? 'error' : 'idle')
  }

  return (
    <div className="workspace">
      <div className="ws-left">
        <div className="task orn">
          <span className="label">Lesson</span>
          <h3 className="display">{lesson.title}</h3>
          <Markdown text={lesson.body} />
          {lesson.excel_bridge && (
            <div className="bridge">
              <span className="label">From Excel</span>
              <Markdown text={lesson.excel_bridge} />
            </div>
          )}
          {lesson.examples?.map((ex, i) => (
            <div key={i} className="example">
              <pre className="code">{ex.sql}</pre>
              {ex.caption && <div className="muted small">{ex.caption}</div>}
              {ex.runnable !== false && (
                <button className="chip" onClick={() => { setDatasetId(ex.dataset_id); setSql(ex.sql) }}>Try it</button>
              )}
            </div>
          ))}
          <div className="row end">
            <button className="btn gold" onClick={onNext}>Continue</button>
          </div>
        </div>
        {ds && <TablePanel datasetId={ds.id} tables={ds.tables_shown} />}
      </div>
      <div className="ws-right">
        <div className="panel editor-panel">
          <div className="panel-head">
            <span className="label">Spellbook</span>
            <span className="muted small push">PostgreSQL</span>
          </div>
          <SqlEditor value={sql} onChange={setSql} onRun={run} tables={schema} />
          <div className="panel-foot">
            <span className="muted small">Ctrl + Enter to run</span>
            <button className="btn arcane push" onClick={run} disabled={status === 'running'}>Run</button>
          </div>
        </div>
        <ResultsPanel output={output} status={status} messages={output?.error ? [output.error.message] : []} />
      </div>
    </div>
  )
}
