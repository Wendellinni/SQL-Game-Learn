import type { ReactNode } from 'react'
import { useGame } from '../state/GameProvider'
import { ScrollIcon } from './Icons'

export function TopBar({ children }: { children?: ReactNode }) {
  const { level, progress, go, content, route } = useGame()
  const bountiesLeft = progress.bounties ? progress.bounties.challengeIds.length - progress.bounties.completed.length : 0
  const anyArena = Object.keys(content.arenas).length > 0
  const pct = level.levelSize ? (100 * level.intoLevel) / level.levelSize : 100
  const nav = (screen: 'arena' | 'sandbox' | 'badges', label: string) => (
    <button className={`nav-link ${route.screen === screen ? 'active' : ''}`} onClick={() => go({ screen })}>{label}</button>
  )
  return (
    <header className="topbar">
      <button className="link display app-title" onClick={() => go({ screen: 'map' })}>Grimoire of Queries</button>
      {children}
      <div className="push row topbar-right">
        <div className="level">
          <div className="level-badge" aria-label={`Level ${level.level}`}>{level.level}</div>
          <div className="xpbox">
            <div className="xp-line"><span>{level.title}, Level {level.level}</span><span>{level.intoLevel.toLocaleString()} / {level.levelSize.toLocaleString()} XP</span></div>
            <div className="xpbar"><div style={{ width: `${pct}%` }} /></div>
          </div>
        </div>
        <button className={`btn outline bounty-btn ${route.screen === 'bounties' ? 'active' : ''}`} onClick={() => go({ screen: 'bounties' })}>
          <ScrollIcon size={18} />Daily bounties{bountiesLeft > 0 && <span className="count">{bountiesLeft}</span>}
        </button>
        {anyArena && nav('arena', 'Arena')}
        {nav('sandbox', 'Sandbox')}
        {nav('badges', 'Badges')}
      </div>
    </header>
  )
}
