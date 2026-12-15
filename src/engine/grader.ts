// Grades a player's SQL for one challenge: runs the solution and the player's SQL
// on identical fresh databases and compares results.

import type { SqlBackend } from './sql/backend'
import { compareResults, defaultCheck } from './checker'
import type { Challenge, CheckResult, ContentBundle, Dataset, ResultSet, RunOutput } from './types'

export function setupFor(dataset: Dataset, challenge?: Pick<Challenge, 'setup_sql'>): string[] {
  return [dataset.schema_sql, dataset.seed_sql, challenge?.setup_sql ?? ''].filter((s) => s && s.trim())
}

/** Cache of solution outputs: they never change for a given content build. */
const expectedCache = new Map<string, RunOutput>()

export async function expectedOutput(backend: SqlBackend, content: ContentBundle, ch: Challenge): Promise<RunOutput> {
  const hit = expectedCache.get(ch.id)
  if (hit) return hit
  const ds = content.datasets[ch.dataset_id]
  if (!ds) throw new Error(`Challenge ${ch.id} uses unknown dataset ${ch.dataset_id}`)
  const out = await backend.runIsolated({
    setup: setupFor(ds, ch),
    sql: ch.solution_sql,
    after: ch.mode === 'mutation' ? ch.check.verify_sql : null,
  })
  if (out.error) throw new Error(`Solution for ${ch.id} failed: ${out.error.message}`)
  expectedCache.set(ch.id, out)
  return out
}

export function clearExpectedCache() {
  expectedCache.clear()
}

/** Run without grading (the "Run" button). */
export async function runOnly(backend: SqlBackend, content: ContentBundle, datasetId: string, sql: string, setupSql?: string | null) {
  const ds = content.datasets[datasetId]
  if (!ds) throw new Error(`Unknown dataset ${datasetId}`)
  return backend.runIsolated({ setup: setupFor(ds, { setup_sql: setupSql ?? null }), sql })
}

export interface Verdict {
  correct: boolean
  output: RunOutput
  messages: string[]
}

export async function gradeSql(backend: SqlBackend, content: ContentBundle, ch: Challenge, sql: string): Promise<Verdict> {
  const expected = await expectedOutput(backend, content, ch)
  const ds = content.datasets[ch.dataset_id]
  const output = await backend.runIsolated({
    setup: setupFor(ds, ch),
    sql,
    after: ch.mode === 'mutation' ? ch.check.verify_sql : null,
  })
  if (output.error) {
    return { correct: false, output, messages: [`Postgres says: ${output.error.message}`, ...feedbackFor(ch, sql)] }
  }

  let check: CheckResult
  if (ch.mode === 'mutation') {
    check = compareResults(expected.after as ResultSet, output.after ?? emptyRs(), {
      ...defaultCheck,
      ...ch.check,
      column_names_matter: false,
    })
    if (!check.pass) check = { pass: false, reasons: ["The data doesn't end up the way the task asks.", ...check.reasons] }
  } else {
    const actual = output.last?.resultSet
    if (!actual) {
      return {
        correct: false,
        output,
        messages: ["Your last statement didn't return any rows to check. End with a SELECT.", ...feedbackFor(ch, sql)],
      }
    }
    check = compareResults(expected.last!.resultSet!, actual, { ...defaultCheck, ...ch.check })
  }
  return {
    correct: check.pass,
    output,
    messages: check.pass ? [] : [...check.reasons, ...feedbackFor(ch, sql)],
  }
}

function emptyRs(): ResultSet {
  return { columns: [], columnTypes: [], rows: [] }
}

export function feedbackFor(ch: Challenge, sql: string): string[] {
  const out: string[] = []
  for (const rule of ch.feedback ?? []) {
    try {
      if (new RegExp(rule.match, 'i').test(sql)) out.push(rule.message)
    } catch {
      // Bad regex in content: the content linter reports it.
    }
  }
  return out
}
