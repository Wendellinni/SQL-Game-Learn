// Runs the Postgres engine in a web worker. If a query runs past the timeout,
// the worker is terminated and a fresh one starts on the next call.

import { config } from '../config'
import type { RunOutput } from '../types'
import type { IsolatedRunRequest, SqlBackend } from './backend'

interface Pending {
  resolve: (v: unknown) => void
  reject: (e: Error) => void
  timer: ReturnType<typeof setTimeout>
}

export class QueryTimeoutError extends Error {}

export class WorkerBackend implements SqlBackend {
  private worker: Worker | null = null
  private nextId = 1
  private pending = new Map<number, Pending>()
  /** Sandbox setup to replay if the worker had to be restarted. */
  private sandboxSetup: string[] | null = null
  /** Postgres has booted in the current worker. */
  private warm = false

  private getWorker(): Worker {
    if (!this.worker) {
      this.worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
      this.worker.onmessage = (ev) => {
        const { id, ok, value, error } = ev.data
        const p = this.pending.get(id)
        if (!p) return
        this.warm = true
        clearTimeout(p.timer)
        this.pending.delete(id)
        if (ok) p.resolve(value)
        else {
          const e = new Error(error.message)
          e.name = error.name
          p.reject(e)
        }
      }
    }
    return this.worker
  }

  private restart() {
    this.worker?.terminate()
    this.worker = null
    this.warm = false
    for (const p of this.pending.values()) {
      clearTimeout(p.timer)
      p.reject(new QueryTimeoutError('restarted'))
    }
    this.pending.clear()
  }

  private call<T>(method: string, args: unknown[], timeoutMs?: number): Promise<T> {
    const w = this.getWorker()
    const id = this.nextId++
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(
        () => {
          this.pending.delete(id)
          this.restart()
          reject(new QueryTimeoutError(`The spell ran longer than ${config.queryTimeoutSeconds} seconds and was dispelled.`))
        },
        // The first call also boots Postgres, so allow extra time.
        timeoutMs ?? config.queryTimeoutSeconds * 1000 + (this.warm ? 0 : 20_000),
      )
      this.pending.set(id, { resolve: resolve as (v: unknown) => void, reject, timer })
      w.postMessage({ id, method, args })
    })
  }

  private async guard(fn: () => Promise<RunOutput>): Promise<RunOutput> {
    try {
      return await fn()
    } catch (e) {
      if (e instanceof QueryTimeoutError) {
        return { last: null, all: [], error: { message: e.message }, after: null, ms: config.queryTimeoutSeconds * 1000 }
      }
      throw e
    }
  }

  runIsolated(req: IsolatedRunRequest): Promise<RunOutput> {
    return this.guard(() => this.call<RunOutput>('runIsolated', [req]))
  }

  async sandboxReset(setup: string[]): Promise<void> {
    this.sandboxSetup = setup
    await this.call('sandboxReset', [setup], 60_000)
  }

  async sandboxRun(sql: string): Promise<RunOutput> {
    if (!this.worker && this.sandboxSetup) await this.sandboxReset(this.sandboxSetup)
    return this.guard(() => this.call<RunOutput>('sandboxRun', [sql]))
  }

  async close() {
    this.restart()
  }
}
