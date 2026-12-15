import { useRef } from 'react'
import { BackIcon, BadgeEmblem } from '../components/Icons'
import { useGame } from '../state/GameProvider'

export function BadgesScreen() {
  const { content, progress, go, exportSave, importSave, resetProgress, toast } = useGame()
  const file = useRef<HTMLInputElement>(null)
  const badges = Object.values(content.bosses).flatMap((b) => (b.badge ? [b.badge] : []))
  return (
    <div className="screen pad-lg">
      <button className="back-link" onClick={() => go({ screen: 'map' })}><BackIcon />Map</button>
      <h2 className="display title">Badges</h2>
      <div className="cards">
        {badges.map((b) => (
          <div key={b.id} className={`badge-tile orn ${progress.badges[b.id] ? 'earned' : 'dim'}`}>
            <BadgeEmblem />
            <div className="display">{b.name}</div>
            <div className="small muted">{b.description}</div>
          </div>
        ))}
      </div>
      <h3 className="display">Your save</h3>
      <p className="muted small">Progress is saved in this browser automatically. Export a backup file now and then; import it to restore or move to another computer.</p>
      <div className="row">
        <button className="btn outline" onClick={exportSave}>Export save file</button>
        <button className="btn outline" onClick={() => file.current?.click()}>Import save file</button>
        <input ref={file} type="file" accept="application/json" hidden onChange={async (e) => {
          const f = e.target.files?.[0]
          if (f) await importSave(f).catch((err) => toast('error', (err as Error).message))
          e.target.value = ''
        }} />
        <button className="btn danger push" onClick={() => { if (window.confirm('Erase all progress in this browser?')) resetProgress() }}>Reset progress</button>
      </div>
    </div>
  )
}
