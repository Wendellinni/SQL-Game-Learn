// SQL execution backends. The engine only talks to the SqlBackend interface.
// - DirectBackend runs PGlite (Postgres compiled to WebAssembly) in the current thread.
//   It is used inside the web worker and in Node tests.
// - WorkerBackend (workerBackend.ts) runs DirectBackend in a web worker so a slow
//   query never freezes the page, and can be killed on timeout.

import { PGlite, types } from '@electric-sql/pglite'
import type { ResultSet, RunOutput, SqlError, StatementResult } from '../types'
import { findTransactionControl } from './statements'

export interface IsolatedRunRequest {
  /** SQL run first, in order (dataset schema, seed, challenge setup). Must succeed. */
  setup: string[]
  /** The SQL being tested (player's or solution). */
  sql: string
  /** Optional SQL run after `sql`, e.g. verify_sql for mutation challenges. */
  after?: string | null
}

export interface SqlBackend {
  /** Run on a throwaway copy of the data. Nothing persists. */
  runIsolated(req: IsolatedRunRequest): Promise<RunOutput>
  /** Sandbox: a long-lived database that keeps changes until reset. */
  sandboxReset(setup: string[]): Promise<void>
  sandboxRun(sql: string): Promise<RunOutput>
  close(): Promise<void>
}

// Return dates and timestamps as the text Postgres prints, not JS Dates,
// so results look like real Postgres output and compare exactly.
const TEXT_TYPES = [
  types.DATE,
  types.TIMESTAMP,
  types.TIMESTAMPTZ,
  types.TIME,
  types.TIMETZ,
  types.INTERVAL,
]
const parsers = Object.fromEntries(TEXT_TYPES.map((t) => [t, (v: string) => v]))

export class SetupError extends Error {}

function toSqlError(e: unknown): SqlError {
  const err = e as { message?: string; position?: string | number }
  const pos = err.position !== undefined ? Number(err.position) : undefined
  return { message: err.message ?? String(e), position: Number.isFinite(pos) ? pos : undefined }
}

interface PgResult {
  rows: unknown[][]
  fields: { name: string; dataTypeID: number }[]
  command?: string
  affectedRows?: number
}

function toStatementResult(r: PgResult): StatementResult {
  const hasCols = r.fields.length > 0
  const resultSet: ResultSet | null = hasCols
    ? { columns: r.fields.map((f) => f.name), columnTypes: r.fields.map((f) => f.dataTypeID), rows: r.rows }
    : null
  return { command: r.command ?? '', affectedRows: r.affectedRows ?? 0, resultSet }
}

export class DirectBackend implements SqlBackend {
  private db: PGlite | null = null
  private sandbox: PGlite | null = null

  private async getDb(): Promise<PGlite> {
    if (!this.db) this.db = await PGlite.create({ parsers })
    return this.db
  }

  private async exec(db: PGlite, sql: string): Promise<StatementResult[]> {
    const res = (await db.exec(sql, { rowMode: 'array' })) as unknown as PgResult[]
    return res.map(toStatementResult)
  }

  async runIsolated(req: IsolatedRunRequest): Promise<RunOutput> {
    const t0 = performance.now()
    const tx = findTransactionControl(req.sql)
    if (tx) {
      return {
        last: null,
        all: [],
        error: { message: `${tx} isn't allowed here: each spell already runs in its own sealed transaction.` },
        after: null,
        ms: 0,
      }
    }
    const db = await this.getDb()
    let all: StatementResult[] = []
    let error: SqlError | null = null
    let after: ResultSet | null = null
    await db.exec('BEGIN')
    try {
      for (const s of req.setup) {
        if (!s?.trim()) continue
        try {
          await db.exec(s)
        } catch (e) {
          throw new SetupError(`Content setup failed: ${toSqlError(e).message}`)
        }
      }
      await db.exec('SAVEPOINT player')
      try {
        all = await this.exec(db, req.sql)
      } catch (e) {
        error = toSqlError(e)
        await db.exec('ROLLBACK TO SAVEPOINT player')
      }
      if (!error && req.after) {
        try {
          const r = await this.exec(db, req.after)
          after = r[r.length - 1]?.resultSet ?? null
        } catch (e) {
          error = { message: `Your SQL ran, but the tables are no longer in a shape the check can read: ${toSqlError(e).message}` }
        }
      }
    } finally {
      await db.exec('ROLLBACK').catch(() => {})
      await this.ensureClean(db)
    }
    return { last: error ? null : (all[all.length - 1] ?? null), all, error, after, ms: performance.now() - t0 }
  }

  /** Safety net: if anything survived the rollback, wipe it. */
  private async ensureClean(db: PGlite) {
    const r = await db.query<{ n: number }>(
      "SELECT count(*)::int AS n FROM pg_class c JOIN pg_namespace ns ON ns.oid = c.relnamespace WHERE ns.nspname NOT IN ('pg_catalog','information_schema','pg_toast') AND ns.nspname NOT LIKE 'pg_temp%' AND ns.nspname NOT LIKE 'pg_toast_temp%'",
    )
    const schemas = await db.query<{ n: number }>(
      "SELECT count(*)::int AS n FROM pg_namespace WHERE nspname NOT IN ('pg_catalog','information_schema','pg_toast','public') AND nspname NOT LIKE 'pg_temp%' AND nspname NOT LIKE 'pg_toast_temp%'",
    )
    if (r.rows[0].n > 0 || schemas.rows[0].n > 0) {
      await this.db?.close().catch(() => {})
      this.db = null
    }
  }

  async sandboxReset(setup: string[]): Promise<void> {
    await this.sandbox?.close().catch(() => {})
    this.sandbox = await PGlite.create({ parsers })
    for (const s of setup) if (s?.trim()) await this.sandbox.exec(s)
  }

  async sandboxRun(sql: string): Promise<RunOutput> {
    const t0 = performance.now()
    if (!this.sandbox) await this.sandboxReset([])
    try {
      const all = await this.exec(this.sandbox!, sql)
      return { last: all[all.length - 1] ?? null, all, error: null, after: null, ms: performance.now() - t0 }
    } catch (e) {
      return { last: null, all: [], error: toSqlError(e), after: null, ms: performance.now() - t0 }
    }
  }

  async close() {
    await this.db?.close().catch(() => {})
    await this.sandbox?.close().catch(() => {})
    this.db = null
    this.sandbox = null
  }
}
