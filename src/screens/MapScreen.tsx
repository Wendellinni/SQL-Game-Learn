import { useState } from 'react'
import * as P from '../engine/progress'
import { MentorCard } from '../components/Dialogue'
import { useGame } from '../state/GameProvider'

export function MapScreen() {
  const { content, progress, go } = useGame()
  const next = P.nextUp(content, progress)
  const defaultCh = next.kind === 'done' ? content.chapters[content.chapters.length - 1]?.id : next.chapterId
  const [selected, setSelected] = useState(defaultCh)
  const chapter = content.chapters.find((c) => c.id === selected) ?? content.chapters[0]
  const pos = (id: string, i: number) =>
    content.world.chapters.find((c) => c.id === id)?.map_position ?? { x: 0.1 + (0.8 * i) / Math.max(1, content.chapters.length - 1), y: 0.5 }

  if (!chapter) return <div className="pad">No content found in /content.</div>
  const boss = content.bosses[chapter.boss_id]
  const sideQuests = Object.values(content.sideQuests).filter((sq) => P.isSideQuestAvailable(content, progress, sq))

  return (
    <div className="map-screen">
      <div className="map orn">
        <svg viewBox="0 0 1000 600" preserveAspectRatio="none">
          {content.chapters.slice(1).map((c, i) => {
            const a = pos(content.chapters[i].id, i)
            const b = pos(c.id, i + 1)
            const sealed = P.chapterState(content, progress, c.id) === 'sealed'
            return (
              <line key={c.id} x1={a.x * 1000} y1={a.y * 600} x2={b.x * 1000} y2={b.y * 600}
                stroke={sealed ? 'var(--gold-dim)' : 'var(--gold)'} strokeWidth={3} strokeDasharray={sealed ? '8 8' : undefined} />
            )
          })}
        </svg>
        {content.chapters.map((c, i) => {
          const p = pos(c.id, i)
          const st = P.chapterState(content, progress, c.id)
          return (
            <button key={c.id} className={`node ${st} ${c.id === chapter.id ? 'selected' : ''}`}
              style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }} onClick={() => setSelected(c.id)}>
              <span className="dot">{st === 'cleared' ? '✓' : i + 1}</span>
              <span className="node-label display">{c.title}</span>
            </button>
          )
        })}
      </div>
      <aside className="chapter-panel orn">
        <div className="label">Chapter {content.chapters.indexOf(chapter) + 1}{chapter.topic_line ? ` · ${chapter.topic_line}` : ''}</div>
        <h2 className="display title">{chapter.title}</h2>
        <MentorCard story={chapter.intro_story} />
        <ul className="quest-list">
          {chapter.quest_ids.map((qid) => {
            const q = content.quests[qid]
            const st = P.questState(content, progress, qid)
            const xp = P.questChallengeIds(content, qid).reduce((s, id) => s + (progress.completed[id]?.xp ?? 0), 0)
            return (
              <li key={qid} className={st}>
                <button className="link" disabled={st === 'sealed'} onClick={() => go({ screen: 'quest', id: qid })}>
                  {st === 'cleared' ? '✓ ' : st === 'sealed' ? '🔒︎ ' : '◆ '}{q?.title ?? qid}
                </button>
                <span className="muted small push">{st === 'cleared' ? `${xp} XP` : q?.estimated_minutes ? `~${q.estimated_minutes} min` : ''}</span>
              </li>
            )
          })}
        </ul>
        {boss && (
          <div className={`boss-card ${P.isBossUnlocked(content, progress, boss.id) ? '' : 'sealed'}`}>
            <div className="label danger">Boss · No hints</div>
            <div className="display">{boss.title}</div>
            {progress.bosses[boss.id] ? (
              <div className="success small">Defeated</div>
            ) : (
              <button className="btn danger" disabled={!P.isBossUnlocked(content, progress, boss.id)} onClick={() => go({ screen: 'boss', id: boss.id })}>
                Face the boss
              </button>
            )}
          </div>
        )}
        {sideQuests.length > 0 && (
          <div className="side-quests">
            <div className="label">Side quests</div>
            {sideQuests.map((sq) => (
              <button key={sq.id} className="link arcane" onClick={() => go({ screen: 'side_quest', id: sq.id })}>◇ {sq.title}</button>
            ))}
          </div>
        )}
        {next.kind !== 'done' && (
          <button className="btn gold wide" onClick={() => go(next.kind === 'quest' ? { screen: 'quest', id: next.id } : { screen: 'boss', id: next.id })}>
            Continue quest
          </button>
        )}
      </aside>
    </div>
  )
}
