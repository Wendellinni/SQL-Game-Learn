import { useState } from 'react'
import type { Story } from '../engine/types'
import { useGame } from '../state/GameProvider'
import { MageSigil } from './Icons'
import { Markdown } from './Markdown'

/** Character portrait: the image from characters.json if set, else the mage sigil. */
export function Portrait({ speaker, size = 'md' }: { speaker: string; size?: 'sm' | 'md' | 'lg' }) {
  const { content } = useGame()
  const who = content.characters[speaker]
  return (
    <div className={`portrait ${size}`}>
      {who?.portrait ? <img src={who.portrait} alt="" /> : <MageSigil size={size === 'lg' ? 40 : size === 'md' ? 30 : 24} />}
    </div>
  )
}

function toLines(story: Story | undefined) {
  if (!story) return []
  return typeof story === 'string' ? [{ speaker: 'narrator', text: story }] : story
}

/** Modal dialogue, one line at a time. */
export function DialogueOverlay({ story, onDone }: { story: Story | undefined; onDone: () => void }) {
  const { content } = useGame()
  const lines = toLines(story)
  const [i, setI] = useState(0)
  if (!lines.length) return null
  const line = lines[Math.min(i, lines.length - 1)]
  const who = content.characters[line.speaker]
  const last = i >= lines.length - 1
  return (
    <div className="overlay">
      <div className="dialogue orn">
        {line.speaker !== 'narrator' && <Portrait speaker={line.speaker} size="lg" />}
        <div className="dialogue-body">
          {line.speaker !== 'narrator' && <div className="display speaker">{who?.name ?? line.speaker}</div>}
          <Markdown text={line.text} className={line.speaker === 'narrator' ? 'narration' : ''} />
          <div className="row end">
            {lines.length > 1 && <span className="muted small">{i + 1} / {lines.length}</span>}
            <button className="btn gold" onClick={() => (last ? onDone() : setI(i + 1))} autoFocus>
              {last ? 'Continue' : 'Next'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

/** Inline mentor card (first line, or all lines stacked). */
export function MentorCard({ story }: { story: Story | undefined }) {
  const { content } = useGame()
  const lines = toLines(story)
  if (!lines.length) return null
  const speaker = lines.find((l) => l.speaker !== 'narrator')?.speaker
  return (
    <div className="mentor-card">
      {speaker && <Portrait speaker={speaker} />}
      <div className="mentor-lines">
      {lines.map((l, i) => (
        <div key={i} className="mentor-line">
          {l.speaker !== 'narrator' && <span className="display speaker">{content.characters[l.speaker]?.name ?? l.speaker}</span>}
          <Markdown text={l.text} className={l.speaker === 'narrator' ? 'narration' : ''} />
        </div>
      ))}
      </div>
    </div>
  )
}
