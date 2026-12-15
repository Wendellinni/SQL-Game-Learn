import type { Story } from '../engine/types'
import { useGame } from '../state/GameProvider'
import { BossSigil, MageSigil } from './Icons'
import { Markdown } from './Markdown'

/**
 * Character portrait. `portrait` in characters.json is a key into the built-in vector
 * portraits ("archmage", "boss_*"); a value with a "/" or "." is treated as an image URL.
 */
export function Portrait({ speaker, size = 'md' }: { speaker: string; size?: 'sm' | 'md' | 'lg' }) {
  const { content } = useGame()
  const key = content.characters[speaker]?.portrait ?? ''
  const px = size === 'lg' ? 40 : size === 'md' ? 30 : 24
  const isUrl = /[/.]/.test(key)
  const boss = key.startsWith('boss')
  return (
    <div className={`portrait ${size} ${boss ? 'boss' : ''}`}>
      {isUrl ? <img src={key} alt="" /> : boss ? <BossSigil size={px} /> : <MageSigil size={px} />}
    </div>
  )
}

function toLines(story: Story | undefined) {
  if (!story) return []
  return typeof story === 'string' ? [{ speaker: 'narrator', text: story }] : story
}

type Line = { speaker: string; text: string }

/** Consecutive lines from the same speaker become one block, so a name and portrait show once. */
function groupLines(lines: Line[]): Line[][] {
  const out: Line[][] = []
  for (const l of lines) {
    const last = out[out.length - 1]
    if (last && last[0].speaker === l.speaker) last.push(l)
    else out.push([l])
  }
  return out
}

function SpeechBlocks({ lines, portraitSize }: { lines: Line[]; portraitSize: 'md' | 'lg' }) {
  const { content } = useGame()
  return (
    <>
      {groupLines(lines).map((g, i) => {
        const speaker = g[0].speaker
        const narrator = speaker === 'narrator'
        return (
          <div key={i} className={`speech ${narrator ? 'narrator' : ''}`}>
            {!narrator && <Portrait speaker={speaker} size={portraitSize} />}
            <div className="speech-body">
              {!narrator && <div className="display speaker">{content.characters[speaker]?.name ?? speaker}</div>}
              {g.map((l, j) => (
                <Markdown key={j} text={l.text} className={narrator ? 'narration' : ''} />
              ))}
            </div>
          </div>
        )
      })}
    </>
  )
}

/** Modal dialogue: every line in one box, one Continue button. */
export function DialogueOverlay({ story, onDone }: { story: Story | undefined; onDone: () => void }) {
  const lines = toLines(story)
  if (!lines.length) return null
  return (
    <div className="overlay">
      <div className="dialogue orn">
        <div className="dialogue-body">
          <SpeechBlocks lines={lines} portraitSize="lg" />
        </div>
        <div className="row end">
          <button className="btn gold" onClick={onDone} autoFocus>Continue</button>
        </div>
      </div>
    </div>
  )
}

/** Inline mentor card: all lines in one card. */
export function MentorCard({ story }: { story: Story | undefined }) {
  const lines = toLines(story)
  if (!lines.length) return null
  return (
    <div className="mentor-card">
      <SpeechBlocks lines={lines} portraitSize="md" />
    </div>
  )
}
