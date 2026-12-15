import { useEffect, useRef, useState } from 'react'
import * as P from '../engine/progress'
import { ChallengeWorkspace } from '../components/Workspace'
import { Markdown } from '../components/Markdown'
import { BackIcon } from '../components/Icons'
import { useGame } from '../state/GameProvider'

function mmss(s: number) {
  const m = Math.floor(Math.max(0, s) / 60)
  return `${m}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`
}

export function ArenaScreen({ id }: { id?: string }) {
  const { content, progress, go } = useGame()
  if (!id) {
    return (
      <div className="screen pad-lg">
        <button className="back-link" onClick={() => go({ screen: 'map' })}><BackIcon />Map</button>
        <h2 className="display title">The Arena</h2>
        <p className="muted">Timed, interview-style trials. No hints; answers are shown when the trial ends.</p>
        <div className="cards">
          {Object.values(content.arenas).map((a) => {
            const unlocked = P.isArenaUnlocked(content, progress, a.id)
            const best = progress.arenas[a.id]
            return (
              <button key={a.id} className={`card orn ${unlocked ? '' : 'sealed'}`} disabled={!unlocked} onClick={() => go({ screen: 'arena', id: a.id })}>
                <div className="label">{a.tier ?? 'trial'}</div>
                <div className="display">{a.title}</div>
                <div className="small muted">{a.challenges.length} {a.challenges.length === 1 ? 'problem' : 'problems'} · {mmss(a.time_limit_seconds)}</div>
                <div className="small muted">
                  {unlocked ? (best ? `Best: ${best.bestSolved}/${a.challenges.length} in ${mmss(best.bestSeconds ?? 0)}` : 'Not yet attempted') : `Unlocks after ${content.chapters.find((c) => c.id === a.unlock_after_chapter)?.title ?? a.unlock_after_chapter}`}
                </div>
              </button>
            )
          })}
        </div>
      </div>
    )
  }
  return <ArenaRun id={id} />
}

function ArenaRun({ id }: { id: string }) {
  const { content, update, go, toast } = useGame()
  const arena = content.arenas[id]
  const [started] = useState(() => Date.now())
  const [now, setNow] = useState(Date.now())
  const [idx, setIdx] = useState(0)
  const earned = useRef<Record<string, number>>({})
  const [solved, setSolved] = useState<string[]>([])
  const [over, setOver] = useState<null | { seconds: number; bonus: number }>(null)

  useEffect(() => {
    update((p) => P.startArenaRun(p, arena))
    const t = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(t)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const elapsed = (now - started) / 1000
  const left = arena.time_limit_seconds - elapsed

  const end = () => {
    if (over) return
    const seconds = Math.round((Date.now() - started) / 1000)
    let bonus = 0
    update((p) => {
      const r = P.finishArenaRun(p, arena, earned.current, seconds)
      bonus = r.timeBonus
      return r.progress
    })
    if (bonus) toast('xp', `Time bonus +${bonus} XP`)
    setOver({ seconds, bonus })
  }

  if (over) {
    return (
      <div className="screen pad-lg">
        <h2 className="display title">{arena.title}: trial complete</h2>
        <p>Solved {solved.length} of {arena.challenges.length} in {mmss(over.seconds)}{over.bonus ? `, time bonus +${over.bonus} XP` : ''}.</p>
        {arena.challenges.map((c) => (
          <div key={c.id} className="task orn">
            <div className="row"><h3 className="display">{c.title}</h3><span className="push small">{solved.includes(c.id) ? '✓ Solved' : 'Unsolved'}</span></div>
            <Markdown text={c.task} />
            <pre className="code">{c.solution_sql.trim()}</pre>
            {c.reveal?.explanation && <Markdown text={c.reveal.explanation} />}
          </div>
        ))}
        <button className="btn gold" onClick={() => go({ screen: 'arena' })}>Back to the Arena</button>
      </div>
    )
  }

  const ch = arena.challenges[idx]
  return (
    <div className="screen">
      <div className="quest-head orn">
        <button className="link" onClick={end}>End trial</button>
        <h2 className="display title">{arena.title}</h2>
        <div className="pips">
          {arena.challenges.map((c, i) => (
            <button key={c.id} className={`pip ${i === idx ? 'current' : ''} ${solved.includes(c.id) ? 'done' : ''}`} onClick={() => setIdx(i)} />
          ))}
        </div>
        <span className={`display timer ${left < 60 ? 'danger' : ''}`}>{left > 0 ? mmss(left) : `+${mmss(-left)} over`}</span>
      </div>
      <ChallengeWorkspace key={ch.id} challenge={ch} hintsAllowed={false}
        onSolved={(xp) => {
          earned.current[ch.id] = xp
          const s = [...new Set([...solved, ch.id])]
          setSolved(s)
          if (s.length === arena.challenges.length) setTimeout(end, 800)
        }}
        after={() => idx < arena.challenges.length - 1 && (
          <div className="row end"><button className="btn gold" onClick={() => setIdx(idx + 1)}>Next problem</button></div>
        )} />
    </div>
  )
}
