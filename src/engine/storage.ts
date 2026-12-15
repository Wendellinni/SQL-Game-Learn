// Saves progress in the browser (localStorage) and to/from an export file.

import { newProgress } from './progress'
import type { Progress } from './types'

const KEY = 'grimoire.progress.v1'

export function loadProgress(storage: Storage | undefined = globalThis.localStorage): Progress {
  try {
    const raw = storage?.getItem(KEY)
    if (!raw) return newProgress()
    return migrate(JSON.parse(raw))
  } catch {
    return newProgress()
  }
}

export function saveProgress(p: Progress, storage: Storage | undefined = globalThis.localStorage) {
  storage?.setItem(KEY, JSON.stringify(p))
}

/** Fill in fields added after a save was made, so old saves keep working. */
export function migrate(raw: unknown): Progress {
  if (!raw || typeof raw !== 'object') throw new Error('Not a save file')
  const r = raw as Partial<Progress>
  if (r.version !== 1) throw new Error(`Unknown save version: ${String(r.version)}`)
  return { ...newProgress(), ...r } as Progress
}

export interface SaveFile {
  app: 'grimoire-of-queries'
  exportedAt: string
  progress: Progress
}

export function exportSave(p: Progress): string {
  const file: SaveFile = { app: 'grimoire-of-queries', exportedAt: new Date().toISOString(), progress: p }
  return JSON.stringify(file, null, 2)
}

export function importSave(text: string): Progress {
  const parsed = JSON.parse(text) as Partial<SaveFile>
  if (parsed.app !== 'grimoire-of-queries' || !parsed.progress) throw new Error("This file isn't a Grimoire save.")
  return migrate(parsed.progress)
}

/** Trigger a browser download of the save file. */
export function downloadSave(p: Progress) {
  const blob = new Blob([exportSave(p)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `grimoire-save-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
