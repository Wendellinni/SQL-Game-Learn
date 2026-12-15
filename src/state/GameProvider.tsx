// React glue for the engine. Screens use these hooks; they never touch PGlite directly.
//
//   useGame()          content, progress, level, navigation, save/export
//   useChallenge(id)   editor SQL, Run, Cast spell, hints, reveal, last result
//   useSandbox()       free-play database per dataset

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { levelForXp, titleForLevel } from '../engine/config'
import { gradeSql, runOnly } from '../engine/grader'
import { loadContent } from '../engine/loadContent'
import * as P from '../engine/progress'
import type { SqlBackend } from '../engine/sql/backend'
import { WorkerBackend } from '../engine/sql/workerBackend'
import { downloadSave, importSave, loadProgress, saveProgress } from '../engine/storage'
import type { Challenge, ContentBundle, Progress, RunOutput } from '../engine/types'

export type Route =
  | { screen: 'map' }
  | { screen: 'quest'; id: string; step?: number }
  | { screen: 'side_quest'; id: string; step?: number }
  | { screen: 'boss'; id: string }
  | { screen: 'bounties' }
  | { screen: 'arena'; id?: string }
  | { screen: 'sandbox' }
  | { screen: 'badges' }

export interface Toast {
  id: number
  kind: 'xp' | 'level' | 'badge' | 'info' | 'error'
  text: string
}

interface GameCtx {
  content: ContentBundle
  progress: Progress
  backend: SqlBackend
  level: { level: number; title: string; intoLevel: number; levelSize: number }
  route: Route
  go: (r: Route) => void
  /** Apply a pure progress update (from engine/progress.ts) and save. Returns the new progress. */
  update: (f: (p: Progress) => Progress) => Progress
  toasts: Toast[]
  toast: (kind: Toast['kind'], text: string) => void
  exportSave: () => void
  importSave: (file: File) => Promise<void>
  resetProgress: () => void
}

const Ctx = createContext<GameCtx | null>(null)

export function GameProvider({ children, backend: injected }: { children: ReactNode; backend?: SqlBackend }) {
  const content = useMemo(() => loadContent(), [])
  const backend = useMemo(() => injected ?? new WorkerBackend(), [injected])
  const [progress, setProgress] = useState<Progress>(() => P.ensureBounties(content, loadProgress()))
  const [route, setRoute] = useState<Route>({ screen: 'map' })
  const [toasts, setToasts] = useState<Toast[]>([])
  const toastId = useRef(1)

  useEffect(() => saveProgress(progress), [progress])

  const toast = useCallback((kind: Toast['kind'], text: string) => {
    const id = toastId.current++
    setToasts((t) => [...t, { id, kind, text }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000)
  }, [])

  // The ref always holds the latest progress, so updates apply synchronously and in order.
  const progressRef = useRef(progress)

  const update = useCallback(
    (f: (p: Progress) => Progress): Progress => {
      const prev = progressRef.current
      const next = f(prev)
      if (next === prev) return prev
      progressRef.current = next
      setProgress(next)
      const before = levelForXp(prev.xp).level
      const after = levelForXp(next.xp).level
      if (after > before) toast('level', `Level ${after}: ${titleForLevel(after)}`)
      return next
    },
    [toast],
  )

  const replace = useCallback((p: Progress) => {
    progressRef.current = p
    setProgress(p)
  }, [])

  const lv = levelForXp(progress.xp)
  const value: GameCtx = {
    content,
    progress,
    backend,
    level: { ...lv, title: titleForLevel(lv.level) },
    route,
    go: (r) => {
      setRoute(r)
      if (r.screen === 'bounties') update((p) => P.ensureBounties(content, p))
    },
    update,
    toasts,
    toast,
    exportSave: () => downloadSave(progress),
    importSave: async (file) => {
      const p = importSave(await file.text())
      replace(P.ensureBounties(content, p))
      toast('info', 'Save file loaded.')
    },
    resetProgress: () => replace(P.ensureBounties(content, P.newProgress())),
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useGame(): GameCtx {
  const c = useContext(Ctx)
  if (!c) throw new Error('useGame must be used inside <GameProvider>')
  return c
}

export type ChallengeStatus = 'idle' | 'running' | 'correct' | 'wrong' | 'error'

export interface ChallengeSession {
  challenge: Challenge
  sql: string
  setSql: (s: string) => void
  status: ChallengeStatus
  /** Output of the last Run or Cast spell. */
  output: RunOutput | null
  /** Why the last cast was wrong (or the error). */
  messages: string[]
  /** XP from the last correct cast (0 if already solved before). */
  xpAwarded: number
  hintsUsed: number
  hintsAllowed: boolean
  wrongAttempts: number
  revealed: boolean
  solved: boolean
  /** XP the player gets if they solve it now. */
  potentialXp: number
  run: () => Promise<void>
  cast: () => Promise<boolean>
  takeHint: () => void
  reveal: () => void
}

/**
 * One challenge in the workspace. `onSolved` fires after a correct cast (with XP awarded),
 * so the screen can advance, complete the quest or damage the boss.
 */
export function useChallenge(
  challenge: Challenge,
  opts: { hintsAllowed?: boolean; onSolved?: (xp: number) => void } = {},
): ChallengeSession {
  const { content, progress, backend, update, toast } = useGame()
  const [sql, setSql] = useState(challenge.starter_sql ?? '')
  const [status, setStatus] = useState<ChallengeStatus>('idle')
  const [output, setOutput] = useState<RunOutput | null>(null)
  const [messages, setMessages] = useState<string[]>([])
  const [xpAwarded, setXpAwarded] = useState(0)

  // Reset the editor when the challenge changes.
  useEffect(() => {
    setSql(challenge.starter_sql ?? '')
    setStatus('idle')
    setOutput(null)
    setMessages([])
    setXpAwarded(0)
  }, [challenge.id, challenge.starter_sql])

  // After a correct cast the engine clears the in-flight attempt, so keep a snapshot
  // to show the hints/XP the player actually used until they leave the challenge.
  const [solvedSnapshot, setSolvedSnapshot] = useState<{ st: ReturnType<typeof P.attemptState>; xp: number } | null>(null)
  const live = P.attemptState(progress, challenge.id)
  const st = status === 'correct' && solvedSnapshot ? solvedSnapshot.st : live
  const hintsAllowed = opts.hintsAllowed ?? true

  const run = async () => {
    setStatus('running')
    try {
      const out = await runOnly(backend, content, challenge.dataset_id, sql, challenge.setup_sql)
      setOutput(out)
      setMessages(out.error ? [out.error.message] : [])
      setStatus(out.error ? 'error' : 'idle')
    } catch (e) {
      setStatus('error')
      setMessages([(e as Error).message])
    }
  }

  const cast = async () => {
    setStatus('running')
    try {
      const v = await gradeSql(backend, content, challenge, sql)
      setOutput(v.output)
      setMessages(v.messages)
      if (v.correct) {
        let xp = 0
        const before = P.attemptState(progress, challenge.id)
        update((p) => {
          const r = P.recordCorrect(p, challenge)
          xp = r.xp
          return r.progress
        })
        setXpAwarded(xp)
        setSolvedSnapshot({ st: before, xp: P.potentialXp(challenge, before) })
        setStatus('correct')
        if (xp > 0) toast('xp', `+${xp} XP`)
        opts.onSolved?.(xp)
        return true
      }
      update((p) => P.recordWrong(p, challenge))
      setStatus(v.output.error ? 'error' : 'wrong')
      return false
    } catch (e) {
      setStatus('error')
      setMessages([(e as Error).message])
      return false
    }
  }

  return {
    challenge,
    sql,
    setSql,
    status,
    output,
    messages,
    xpAwarded,
    hintsUsed: st.hintsUsed,
    hintsAllowed,
    wrongAttempts: st.wrongAttempts,
    revealed: st.revealed,
    solved: !!progress.completed[challenge.id],
    potentialXp: status === 'correct' && solvedSnapshot ? solvedSnapshot.xp : P.potentialXp(challenge, st),
    run,
    cast,
    takeHint: () => {
      if (hintsAllowed) update((p) => P.takeHint(p, challenge))
    },
    reveal: () => {
      if (hintsAllowed) update((p) => P.reveal(p, challenge))
    },
  }
}

export function useSandbox() {
  const { content, backend } = useGame()
  const datasetIds = Object.keys(content.datasets)
  const [datasetId, setDatasetId] = useState(datasetIds[0] ?? '')
  const [ready, setReady] = useState(false)
  const [sql, setSql] = useState('SELECT * FROM ')
  const [output, setOutput] = useState<RunOutput | null>(null)
  const [running, setRunning] = useState(false)

  const reset = useCallback(async () => {
    const ds = content.datasets[datasetId]
    if (!ds) return
    setReady(false)
    await backend.sandboxReset([ds.schema_sql, ds.seed_sql])
    setOutput(null)
    setReady(true)
  }, [backend, content, datasetId])

  useEffect(() => {
    void reset()
  }, [reset])

  return {
    datasetIds,
    datasetId,
    setDatasetId,
    dataset: content.datasets[datasetId],
    ready,
    sql,
    setSql,
    output,
    running,
    run: async () => {
      setRunning(true)
      try {
        setOutput(await backend.sandboxRun(sql))
      } finally {
        setRunning(false)
      }
    },
    reset,
  }
}
