import { useState } from 'react'
import * as P from '../engine/progress'
import { MentorCard } from '../components/Dialogue'
import { CheckIcon, DiamondIcon, DotIcon, LockIcon, SwordIcon } from '../components/Icons'
import { MapTerrain } from '../components/MapTerrain'
import { useGame } from '../state/GameProvider'

type Pt = { x: number; y: number }

/** Smooth path through points (Catmull-Rom to cubic Bezier), in 1000x600 map units. */
function smoothPath(pts: Pt[]): string {
  if (pts.length < 2) return ''
  const p = pts.map((q) => ({ x: q.x * 1000, y: q.y * 600 }))
  let d = `M${p[0].x} ${p[0].y}`
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] ?? p[i], b = p[i], c = p[i + 1], e = p[i + 2] ?? c
    d += ` C${b.x + (c.x - a.x) / 6} ${b.y + (c.y - a.y) / 6} ${c.x - (e.x - b.x) / 6} ${c.y - (e.y - b.y) / 6} ${c.x} ${c.y}`
  }
  return d
}

export function MapScreen() {
  const { content, progress, go } = useGame()
  const next = P.nextUp(content, progress)
  const defaultCh = next.kind === 'done' ? content.chapters[content.chapters.length - 1]?.id : next.chapterId
  const [selected, setSelected] = useState(defaultCh)
  const chapter = content.chapters.find((c) => c.id === selected) ?? content.chapters[0]
  const n = content.chapters.length
  const pos = (id: string, i: number): Pt =>
    content.world.chapters.find((c) => c.id === id)?.map_position ?? { x: 0.1 + (0.8 * i) / Math.max(1, n - 1), y: 0.5 }

  if (!chapter) return <div className="pad">No content found in /content.</div>
  const boss = content.bosses[chapter.boss_id]
  const bossOpen = boss ? P.isBossUnlocked(content, progress, boss.id) : false
  const states = content.chapters.map((c) => P.chapterState(content, progress, c.id))
  const pts = content.chapters.map((c, i) => pos(c.id, i))
  // The path is drawn bright up to the last unlocked chapter, dashed beyond it.
  const lastOpen = states.reduce((acc, st, i) => (st !== 'sealed' ? i : acc), 0)
  const sideQuests = Object.values(content.sideQuests).filter((sq) => sq.available_after_chapter === chapter.id || P.isSideQuestAvailable(content, progress, sq))

  // Side quest markers sit just off the path, between a chapter and the next.
  const sideMarkers = Object.values(content.sideQuests).map((sq) => {
    const i = content.chapters.findIndex((c) => c.id === sq.available_after_chapter)
    if (i < 0) return null
    const a = pts[i], b = pts[i + 1] ?? { x: a.x + 0.08, y: a.y }
    return { sq, x: (a.x + b.x) / 2, y: Math.min(0.92, (a.y + b.y) / 2 + 0.09), open: P.isSideQuestAvailable(content, progress, sq) }
  }).filter((m) => m !== null)

  return (
    <div className="map-screen">
      <div className="map orn">
        <MapTerrain />
        <svg className="map-path" viewBox="0 0 1000 600" preserveAspectRatio="none" aria-hidden="true">
          <path d={smoothPath(pts.slice(0, lastOpen + 1))} className="path-open" />
          {lastOpen < n - 1 && <path d={smoothPath(pts.slice(lastOpen))} className="path-sealed" />}
        </svg>
        {content.chapters.map((c, i) => {
          const st = states[i]
          return (
            <button key={c.id} className={`node ${st} ${c.id === chapter.id ? 'selected' : ''}`}
              style={{ left: `${pts[i].x * 100}%`, top: `${pts[i].y * 100}%` }} onClick={() => setSelected(c.id)}>
              <span className="dot">{st === 'cleared' ? <CheckIcon size={16} /> : st === 'current' ? <span className="core" /> : null}</span>
              <span className="node-label display">{c.title}</span>
            </button>
          )
        })}
        {sideMarkers.map((m) => (
          <button key={m.sq.id} className={`side-node ${m.open ? '' : 'sealed'}`} disabled={!m.open}
            style={{ left: `${m.x * 100}%`, top: `${m.y * 100}%` }} onClick={() => go({ screen: 'side_quest', id: m.sq.id })}>
            <span className="diamond" />
            <span className="node-label">Side quest: {m.sq.title}</span>
          </button>
        ))}
        <div className="legend">
          <span><span className="lg cleared"><CheckIcon size={10} /></span>Cleared</span>
          <span><span className="lg current" />Current</span>
          <span><span className="lg sealed" />Sealed</span>
          <span><span className="lg side" />Side quest</span>
        </div>
      </div>

      <aside className="chapter-panel orn">
        <div className="chapter-head">
          <div className="label">Chapter {content.chapters.indexOf(chapter) + 1}{chapter.topic_line ? ` · ${chapter.topic_line}` : ''}</div>
          <h1 className="display title">{chapter.title}</h1>
        </div>
        <MentorCard story={chapter.intro_story} />
        <div className="quest-section">
          <div className="label">Quests</div>
          <ul className="quest-list">
            {chapter.quest_ids.map((qid) => {
              const q = content.quests[qid]
              const st = P.questState(content, progress, qid)
              const xp = P.questChallengeIds(content, qid).reduce((s, id) => s + (progress.completed[id]?.xp ?? 0), 0)
              return (
                <li key={qid}>
                  <button className={`quest-row ${st}`} disabled={st === 'sealed'} onClick={() => go({ screen: 'quest', id: qid })}>
                    <span className="qicon">{st === 'cleared' ? <CheckIcon size={14} /> : st === 'sealed' ? <LockIcon size={14} /> : <DotIcon size={14} />}</span>
                    <span className="qtitle">{q?.title ?? qid}</span>
                    <span className="qmeta">{st === 'cleared' ? `+${xp} XP` : st === 'sealed' ? 'Sealed' : q?.estimated_minutes ? `~${q.estimated_minutes} min` : ''}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
        {boss && (
          <div className={`boss-card ${bossOpen ? '' : 'sealed'}`}>
            <span className="boss-icon"><SwordIcon size={26} /></span>
            <div className="boss-text">
              <div className="display boss-name">Boss: {boss.title}</div>
              <div className="small muted">
                {progress.bosses[boss.id] ? 'Defeated' : bossOpen ? 'No hints. Ready when you are.' : 'Unlocks after all quests · No hints'}
              </div>
            </div>
            {bossOpen && !progress.bosses[boss.id] && (
              <button className="btn danger" onClick={() => go({ screen: 'boss', id: boss.id })}>Face</button>
            )}
          </div>
        )}
        {sideQuests.length > 0 && (
          <div className="side-quests">
            <div className="label">Side quests</div>
            {sideQuests.map((sq) => {
              const open = P.isSideQuestAvailable(content, progress, sq)
              return (
                <button key={sq.id} className="link arcane" disabled={!open} onClick={() => go({ screen: 'side_quest', id: sq.id })}>
                  <DiamondIcon size={12} /> {sq.title}{open ? '' : ' (after the boss)'}
                </button>
              )
            })}
          </div>
        )}
        <div className="grow" />
        {next.kind !== 'done' ? (
          <button className="btn gold cta" onClick={() => go(next.kind === 'quest' ? { screen: 'quest', id: next.id } : { screen: 'boss', id: next.id })}>
            {next.kind === 'boss' ? 'Face the boss' : 'Continue quest'}
          </button>
        ) : (
          <div className="muted small center">Every location is cleared. Try the daily bounties or the Arena.</div>
        )}
      </aside>
    </div>
  )
}
