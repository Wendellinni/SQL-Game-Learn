import type { ReactNode } from 'react'
import { useMemo } from 'react'
import type { Challenge, RunOutput } from '../engine/types'
import { useChallenge, useGame, type ChallengeSession } from '../state/GameProvider'
import { MentorCard } from './Dialogue'
import { CheckIcon } from './Icons'
import { Markdown } from './Markdown'
import { ResultTable } from './ResultTable'
import { SqlEditor } from './SqlEditor'
import { TablePanel } from './TablePanel'

export function useSchemaHint(datasetId: string): Record<string, string[]> {
  const { content } = useGame()
  return useMemo(() => {
    // Rough parse of CREATE TABLE statements for editor autocomplete.
    const sql = content.datasets[datasetId]?.schema_sql ?? ''
    const out: Record<string, string[]> = {}
    for (const m of sql.matchAll(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?"?(\w+)"?\s*\(([\s\S]*?)\);/gi)) {
      out[m[1]] = m[2]
        .split(/,(?![^(]*\))/)
        .map((c) => c.trim().split(/\s+/)[0]?.replace(/"/g, ''))
        .filter((c) => c && !/^(primary|foreign|unique|constraint|check)$/i.test(c))
    }
    return out
  }, [content, datasetId])
}

export function ResultsPanel({ output, status, messages, footer }: {
  output: RunOutput | null
  status: string
  messages: string[]
  footer?: ReactNode
}) {
  const rs = output?.last?.resultSet
  return (
    <div className="panel results">
      <div className="panel-head">
        <span className="label">Results</span>
        {output && !output.error && (
          <span className="muted small">
            {rs ? `${rs.rows.length} rows` : `${output.last?.command ?? ''} ${output.last?.affectedRows ?? ''}`} · {Math.round(output.ms)} ms
          </span>
        )}
        <span className="push">{footer}</span>
      </div>
      {status === 'running' && <div className="muted pad">Casting…</div>}
      {status !== 'running' && messages.length > 0 && (
        <div className={'pad ' + (status === 'error' || status === 'wrong' ? 'error' : 'muted')}>
          {messages.map((m, i) => (
            <Markdown key={i} text={m} />
          ))}
        </div>
      )}
      {status !== 'running' && rs && <ResultTable rs={rs} />}
      {!output && status === 'idle' && <div className="muted pad">Run a query to see its results here.</div>}
    </div>
  )
}

/** The quest workspace for one challenge. */
export function ChallengeWorkspace({
  challenge,
  hintsAllowed = true,
  revealAllowed = hintsAllowed,
  onSolved,
  left,
  after,
}: {
  challenge: Challenge
  hintsAllowed?: boolean
  revealAllowed?: boolean
  onSolved?: (xp: number) => void
  /** Extra content above the task card (e.g. mentor line). */
  left?: ReactNode
  /** Shown after a correct cast (e.g. "Next step" button). */
  after?: (s: ChallengeSession) => ReactNode
}) {
  const { content } = useGame()
  const s = useChallenge(challenge, { hintsAllowed, onSolved })
  const ds = content.datasets[challenge.dataset_id]
  const schema = useSchemaHint(challenge.dataset_id)
  const busy = s.status === 'running'

  return (
    <div className="workspace">
      <div className="ws-left">
        {left}
        {challenge.story && <MentorCard story={challenge.story} />}
        <div className="task orn">
          <div className="row">
            <span className="label">Your task</span>
            <span className="push muted small">
              {s.solved && s.status !== 'correct' ? 'Solved before' : `${s.potentialXp} / ${challenge.xp.base} XP`}
            </span>
          </div>
          <h3 className="display">{challenge.title}</h3>
          <Markdown text={challenge.task} />
          {hintsAllowed && challenge.hints.length > 0 && (
            <div className="hints">
              {challenge.hints.map((h, i) =>
                i < s.hintsUsed ? (
                  <div key={i} className="hint used">
                    <span className="chip struck">Hint {i + 1} · −{h.xp_cost} XP</span>
                    <Markdown text={h.text} />
                  </div>
                ) : i === s.hintsUsed ? (
                  <button key={i} className="chip" onClick={s.takeHint}>
                    Hint {i + 1} · −{h.xp_cost} XP
                  </button>
                ) : (
                  <span key={i} className="chip dim">Hint {i + 1} · −{h.xp_cost} XP</span>
                ),
              )}
            </div>
          )}
          {revealAllowed && challenge.reveal && (
            s.revealed ? (
              <div className="reveal">
                <span className="label">The answer</span>
                <pre className="code">{challenge.solution_sql.trim()}</pre>
                <Markdown text={challenge.reveal.explanation} />
              </div>
            ) : (
              <button className="link" onClick={s.reveal}>Show answer (earns 0 XP)</button>
            )
          )}
        </div>
        {ds && <TablePanel datasetId={ds.id} tables={ds.tables_shown} setupSql={challenge.setup_sql} />}
      </div>
      <div className="ws-right">
        <div className="panel editor-panel">
          <div className="panel-head">
            <span className="label">Spellbook</span>
            <span className="muted small push">PostgreSQL</span>
          </div>
          <SqlEditor value={s.sql} onChange={s.setSql} onRun={s.run} onSubmit={s.cast} tables={schema} />
          <div className="panel-foot">
            <span className="muted small">Ctrl + Enter to run · Ctrl + Shift + Enter to cast</span>
            <button className="btn arcane push" onClick={s.run} disabled={busy}>Run</button>
            <button className="btn gold" onClick={s.cast} disabled={busy}>Cast spell</button>
          </div>
        </div>
        <ResultsPanel
          output={s.output}
          status={s.status}
          messages={s.messages}
          footer={
            s.status === 'correct' ? (
              <span className="success status"><CheckIcon />Correct!{s.xpAwarded > 0 ? ` +${s.xpAwarded} XP` : ''}</span>
            ) : s.status === 'wrong' ? (
              <span className="error">Not quite.</span>
            ) : s.status === 'error' ? (
              <span className="error">Error</span>
            ) : null
          }
        />
        {s.status === 'correct' && after?.(s)}
      </div>
    </div>
  )
}
