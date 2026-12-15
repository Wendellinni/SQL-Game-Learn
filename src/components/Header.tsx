import type { ReactNode } from 'react'
import { useGame } from '../state/GameProvider'

export function TopBar({ children }: { children?: ReactNode }) {
  const { level, progress, go, content } = useGame()
  const bountiesLeft = progress.bounties ? progress.bounties.challengeIds.length - progress.bounties.completed.length : 0
  const anyArena = Object.keys(content.arenas).length > 0
  return (
    <header className="topbar">
      <button className="link display app-title" onClick={() => go({ screen: 'map' })}>Grimoire of Queries</button>
      {children}
      <div className="push row">
        <div className="level-badge" title={level.title}>{level.level}</div>
        <div className="xpbox">
          <div className="small muted">{level.title}</div>
          <div className="xpbar"><div style={{ width: `${level.levelSize ? (100 * level.intoLevel) / level.levelSize : 100}%` }} /></div>
          <div className="small muted">{level.intoLevel} / {level.levelSize} XP</div>
        </div>
        <button className="btn outline" onClick={() => go({ screen: 'bounties' })}>Daily bounties{bountiesLeft ? ` (${bountiesLeft})` : ''}</button>
        {anyArena && <button className="btn outline" onClick={() => go({ screen: 'arena' })}>Arena</button>}
        <button className="btn outline" onClick={() => go({ screen: 'sandbox' })}>Sandbox</button>
        <button className="btn outline" onClick={() => go({ screen: 'badges' })}>Badges</button>
      </div>
    </header>
  )
}
