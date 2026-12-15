import { useState } from 'react'
import * as P from '../engine/progress'
import { DialogueOverlay } from '../components/Dialogue'
import { BackIcon, BadgeEmblem, SwordIcon } from '../components/Icons'
import { ChallengeWorkspace } from '../components/Workspace'
import { useGame } from '../state/GameProvider'

export function BossScreen({ id }: { id: string }) {
  const { content, progress, update, go, toast } = useGame()
  const boss = content.bosses[id]
  const firstOpen = boss ? Math.max(0, boss.challenges.findIndex((c) => !progress.completed[c.id])) : 0
  const [idx, setIdx] = useState(firstOpen)
  const [phase, setPhase] = useState<'intro' | 'fight' | 'victory'>(progress.bosses[id] ? 'fight' : 'intro')
  if (!boss) return <div className="pad">Unknown boss {id}</div>
  const { hp, max } = P.bossHp(progress, boss)
  const ch = boss.challenges[idx]

  const onSolved = () => {
    let defeated = false
    update((p) => {
      const r = P.tryDefeatBoss(content, p, id)
      defeated = r.defeated
      return r.progress
    })
    if (defeated) {
      toast('badge', boss.badge ? `Badge earned: ${boss.badge.name}` : 'Boss defeated!')
      setPhase('victory')
    }
  }
  const nextOpen = () => {
    const n = boss.challenges.findIndex((c, i) => i > idx && !progress.completed[c.id])
    const wrap = boss.challenges.findIndex((c) => !progress.completed[c.id])
    setIdx(n !== -1 ? n : wrap !== -1 ? wrap : idx)
  }

  return (
    <div className="screen boss">
      <div className="boss-head">
        <button className="back-link" onClick={() => go({ screen: 'map' })}><BackIcon />Retreat</button>
        <span className="boss-icon"><SwordIcon size={28} /></span>
        <div className="head-titles">
          <div className="label danger">Boss fight</div>
          <h2 className="display title danger">{boss.title}</h2>
        </div>
        <div className="hp push">
          <span className="label">HP</span>
          <div className="hpbar"><div style={{ width: `${(100 * hp) / max}%` }} /></div>
          <span className="small">{hp} / {max}</span>
        </div>
        <span className="chip danger">No hints</span>
        <div className="pips">
          {boss.challenges.map((c, i) => (
            <button key={c.id} aria-label={`Challenge ${i + 1}`} className={`pip ${i === idx ? 'current' : ''} ${progress.completed[c.id] ? 'done' : ''}`} onClick={() => setIdx(i)} />
          ))}
        </div>
      </div>
      {ch && (
        <ChallengeWorkspace key={ch.id} challenge={ch} hintsAllowed={false} onSolved={onSolved}
          after={() => phase === 'fight' && hp > 0 && (
            <div className="row end"><button className="btn gold" onClick={nextOpen}>Strike again</button></div>
          )} />
      )}
      {phase === 'intro' && <DialogueOverlay story={boss.intro_story} onDone={() => setPhase('fight')} />}
      {phase === 'victory' && (
        <div className="overlay">
          <div className="dialogue orn victory">
            <div className="label">The foe is vanquished</div>
            <h2 className="display title">Victory</h2>
            {boss.badge && (
              <div className="badge-tile earned">
                <BadgeEmblem />
                <div className="display">{boss.badge.name}</div>
                <div className="small muted">{boss.badge.description}</div>
              </div>
            )}
            <div className="success">+{boss.xp_bonus_on_victory} XP</div>
            <button className="btn gold" onClick={() => go({ screen: 'map' })}>Return to the map</button>
          </div>
        </div>
      )}
    </div>
  )
}
