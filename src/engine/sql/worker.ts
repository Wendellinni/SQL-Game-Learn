/// <reference lib="webworker" />
// Web worker hosting the Postgres engine. Messages: { id, method, args } -> { id, ok, value | error }.

import { DirectBackend } from './backend'

const backend = new DirectBackend()

type Method = 'runIsolated' | 'sandboxReset' | 'sandboxRun' | 'close'

self.onmessage = async (ev: MessageEvent<{ id: number; method: Method; args: unknown[] }>) => {
  const { id, method, args } = ev.data
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const value = await (backend[method] as (...a: any[]) => Promise<unknown>).apply(backend, args)
    self.postMessage({ id, ok: true, value })
  } catch (e) {
    const err = e as Error
    self.postMessage({ id, ok: false, error: { name: err.name, message: err.message ?? String(e) } })
  }
}
