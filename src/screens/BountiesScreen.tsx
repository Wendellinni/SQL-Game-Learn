import { useState } from 'react'
import { config } from '../engine/config'
import { ChallengeWorkspace } from '../components/Workspace'
import { BackIcon } from '../components/Icons'
import { useGame } from '../state/GameProvider'

export function BountiesScreen() {
  const { content, progress, go } = useGame()
  const [open, setOpen] = useState<string | null>(null)
  const b = progress.bounties
  const ids = b?.challengeIds ?? []

  if (open && content.challenges[open]) {
    return (
      <div className="screen">
        <div className="quest-head orn">
          <button className="back-link" onClick={() => setOpen(null)}><BackIcon />Bounty board</button>
          <h2 className="display title">Daily bounty</h2>
        </div>
        <ChallengeWorkspace key={open} challenge={content.challenges[open]} />
      </div>
    )
  }
  return (
    <div className="screen pad-lg">
      <button className="back-link" onClick={() => go({ screen: 'map' })}><BackIcon />Map</button>
      <h2 className="display title">Daily bounties</h2>
      <p className="muted">Old skills come back on a schedule (1, 3, 7, 14, then 30 days). Bounties pay {config.bountyXpShare * 100}% of normal XP. A clean solve pushes the skill's next review further out.</p>
      {ids.length === 0 && <p>No bounties today. Skills join the board after you defeat a chapter's boss.</p>}
      <div className="cards">
        {ids.map((id) => {
          const ch = content.challenges[id]
          const done = b?.completed.includes(id)
          return (
            <button key={id} className={`card orn ${done ? 'done' : ''}`} onClick={() => setOpen(id)}>
              <div className="display">{ch.title}</div>
              <div className="tags">{ch.skills.map((s) => <span key={s} className="chip">{content.skills[s]?.name ?? s}</span>)}</div>
              <div className="small muted">{done ? 'Claimed' : `Up to ${Math.round(ch.xp.base * config.bountyXpShare)} XP`}</div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
