import { useEffect, useState } from 'react'
import * as P from '../engine/progress'
import { DialogueOverlay } from '../components/Dialogue'
import { BackIcon } from '../components/Icons'
import { LessonWorkspace } from '../components/LessonWorkspace'
import { ChallengeWorkspace } from '../components/Workspace'
import { useGame } from '../state/GameProvider'

export function QuestScreen({ id, side = false }: { id: string; side?: boolean }) {
  const { content, progress, update, go, toast } = useGame()
  const quest = side ? content.sideQuests[id] : content.quests[id]
  // Resume at the first unsolved challenge (or the start).
  const firstOpen = quest ? quest.steps.findIndex((s) => s.kind === 'challenge' && !progress.completed[s.id]) : 0
  const [step, setStep] = useState(() => {
    if (!quest || progress.quests[id] || firstOpen <= 0) return 0
    // Back up to the lesson right before it, if any.
    let i = firstOpen
    while (i > 0 && quest.steps[i - 1].kind === 'lesson') i--
    return i
  })
  const [dialogue, setDialogue] = useState<'intro' | 'outro' | null>(() => (progress.quests[id] ? null : 'intro'))

  useEffect(() => {
    if (quest) update((p) => ({ ...p, lastLocation: { kind: side ? 'side_quest' : 'quest', id, stepIndex: step } }))
  }, [id, step]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!quest) return <div className="pad">Unknown quest {id}</div>
  const cur = quest.steps[step]
  const ch = content.chapters.find((c) => c.quest_ids.includes(id))
  const chapterTitle = ch?.title ?? ''
  const questNo = ch ? ch.quest_ids.indexOf(id) + 1 : 1

  const advance = () => {
    if (step < quest.steps.length - 1) setStep(step + 1)
    else finish()
  }
  const finish = () => {
    let done = side
    update((p) => {
      if (side) return p
      const r = P.completeQuest(content, p, id)
      if (r.completed) toast('xp', `Quest complete! +${r.xpBonus} XP`)
      done = P.isQuestDone(content, r.progress, id)
      return r.progress
    })
    if (!done) {
      toast('info', 'Some challenges in this quest are still unsolved.')
      return
    }
    if (quest.outro_story) setDialogue('outro')
    else go({ screen: 'map' })
  }

  return (
    <div className="screen">
      <div className="quest-head orn">
        <button className="back-link" onClick={() => go({ screen: 'map' })}><BackIcon />Map</button>
        <div className="head-titles">
          <div className="label">{side ? 'Side quest' : `${chapterTitle} · Quest ${questNo}`}</div>
          <h2 className="display title">{quest.title}</h2>
        </div>
        <div className="pips push">
          {quest.steps.map((s, i) => (
            <button key={s.id} title={s.title} aria-label={`Step ${i + 1}: ${s.title}`}
              className={`pip ${i === step ? 'current' : ''} ${s.kind === 'challenge' && progress.completed[s.id] ? 'done' : ''} ${s.kind === 'lesson' && progress.lessonsSeen[s.id] ? 'done' : ''}`}
              onClick={() => setStep(i)} />
          ))}
          <span className="muted small pip-count">Step {step + 1} of {quest.steps.length}</span>
        </div>
      </div>
      {cur.kind === 'lesson' ? (
        <LessonWorkspace key={cur.id} lesson={cur} onNext={() => { update((p) => P.markLessonSeen(p, cur.id)); advance() }} />
      ) : (
        <ChallengeWorkspace key={cur.id} challenge={cur}
          after={() => (
            <div className="row end">
              <button className="btn gold" onClick={advance}>{step < quest.steps.length - 1 ? 'Next step' : 'Finish quest'}</button>
            </div>
          )} />
      )}
      {dialogue === 'intro' && <DialogueOverlay story={quest.intro_story} onDone={() => setDialogue(null)} />}
      {dialogue === 'outro' && <DialogueOverlay story={quest.outro_story} onDone={() => go({ screen: 'map' })} />}
    </div>
  )
}
