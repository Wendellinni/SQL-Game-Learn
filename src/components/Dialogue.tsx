import { useState } from 'react'
import type { Story } from '../engine/types'
import { useGame } from '../state/GameProvider'
import { Markdown } from './Markdown'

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
        {line.speaker !== 'narrator' && <div className="portrait">{(who?.name ?? line.speaker).slice(0, 1)}</div>}
        <div className="dialogue-body">
          {line.speaker !== 'narrator' && <div className="display speaker">{who?.name ?? line.speaker}</div>}
          <Markdown text={line.text} className={line.speaker === 'narrator' ? 'narration' : ''} />
          <div className="row end">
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
  return (
    <div className="mentor-card">
      {lines.map((l, i) => (
        <div key={i} className="mentor-line">
          {l.speaker !== 'narrator' && <span className="display speaker">{content.characters[l.speaker]?.name ?? l.speaker}</span>}
          <Markdown text={l.text} className={l.speaker === 'narrator' ? 'narration' : ''} />
        </div>
      ))}
    </div>
  )
}
