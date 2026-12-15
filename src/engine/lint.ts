// Content linter: runs every solution against its dataset and flags problems
// before Sam ever sees them (broken SQL, empty answers, ambiguous ties).

import { compareResults, defaultCheck } from './checker'
import { setupFor } from './grader'
import type { SqlBackend } from './sql/backend'
import type { Challenge, ContentBundle, Dataset } from './types'

export interface LintIssue {
  id: string
  level: 'error' | 'warning'
  message: string
}

/** SQL that rewrites every table with its rows in reverse physical order, to expose ORDER BY ties. */
function reverseRowsSql(): string {
  return `
DO $$
DECLARE r record;
BEGIN
  SET LOCAL session_replication_role = replica;
  FOR r IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('CREATE TEMP TABLE _rev AS SELECT * FROM %I ORDER BY ctid DESC', r.tablename);
    EXECUTE format('DELETE FROM %I', r.tablename);
    EXECUTE format('INSERT INTO %I SELECT * FROM _rev', r.tablename);
    DROP TABLE _rev;
  END LOOP;
END $$;`
}

async function lintChallenge(backend: SqlBackend, ds: Dataset, ch: Challenge): Promise<LintIssue[]> {
  const issues: LintIssue[] = []
  const err = (message: string) => issues.push({ id: ch.id, level: 'error', message })
  const warn = (message: string) => issues.push({ id: ch.id, level: 'warning', message })
  const after = ch.mode === 'mutation' ? ch.check.verify_sql : null

  const base = await backend.runIsolated({ setup: setupFor(ds, ch), sql: ch.solution_sql, after })
  if (base.error) {
    err(`solution fails: ${base.error.message}`)
    return issues
  }
  const rs = ch.mode === 'mutation' ? base.after : base.last?.resultSet
  if (!rs) {
    err(ch.mode === 'mutation' ? 'verify_sql returned no result set' : 'solution returns no result set (last statement must be a SELECT)')
    return issues
  }
  if (rs.rows.length === 0) warn('expected result is empty, so a wrong query that returns nothing would pass')

  // Ties: run again with every table's rows physically reversed.
  const rev = await backend.runIsolated({ setup: [...setupFor(ds, ch), reverseRowsSql()], sql: ch.solution_sql, after })
  const rs2 = ch.mode === 'mutation' ? rev.after : rev.last?.resultSet
  if (rs2) {
    const cmp = compareResults(rs, rs2, { ...defaultCheck, ...ch.check })
    if (!cmp.pass) {
      err('answer depends on row storage order (tie in ORDER BY, or LIMIT without a full ORDER BY). Add a tiebreaker.')
    }
  }

  if (ch.check.order_matters && ch.mode === 'query' && !/order\s+by/i.test(ch.solution_sql)) {
    warn('order_matters is true but the solution has no ORDER BY')
  }
  if (ch.hints.some((h) => typeof h.xp_cost !== 'number')) err('every hint needs a numeric xp_cost')
  for (const f of ch.feedback ?? []) {
    try {
      new RegExp(f.match, 'i')
    } catch {
      err(`feedback regex doesn't compile: ${f.match}`)
    }
  }
  if (/timestamptz|timestamp\s+with\s+time\s+zone|now\(\)|random\(\)|current_date/i.test(ch.solution_sql + (ch.setup_sql ?? ''))) {
    warn('uses time-zone or non-deterministic SQL (timestamptz, now(), random(), current_date)')
  }
  return issues
}

export async function lintContent(backend: SqlBackend, content: ContentBundle): Promise<LintIssue[]> {
  const issues: LintIssue[] = []
  for (const ds of Object.values(content.datasets)) {
    const out = await backend.runIsolated({ setup: [], sql: [ds.schema_sql, ds.seed_sql].join(';\n') })
    if (out.error) issues.push({ id: ds.id, level: 'error', message: `dataset fails to load: ${out.error.message}` })
    if (/timestamptz|timestamp\s+with\s+time\s+zone|now\(\)|random\(\)/i.test(ds.schema_sql + ds.seed_sql)) {
      issues.push({ id: ds.id, level: 'error', message: 'dataset uses timestamptz, now() or random()' })
    }
  }
  for (const ch of Object.values(content.challenges)) {
    const ds = content.datasets[ch.dataset_id]
    if (!ds) continue
    issues.push(...(await lintChallenge(backend, ds, ch)))
  }
  for (const boss of Object.values(content.bosses)) {
    const total = boss.challenges.reduce((s, c) => s + (c.damage ?? 0), 0)
    if (total !== boss.boss_hp) {
      issues.push({ id: boss.id, level: 'error', message: `challenge damage adds to ${total}, but boss_hp is ${boss.boss_hp}` })
    }
    if (boss.challenges.some((c) => c.hints.length > 0)) {
      issues.push({ id: boss.id, level: 'warning', message: 'boss challenges have hints, which are never shown' })
    }
  }
  for (const q of Object.values(content.quests)) {
    for (const s of q.steps) {
      if (s.kind !== 'lesson') continue
      for (const ex of s.examples ?? []) {
        const ds = content.datasets[ex.dataset_id]
        if (!ds) {
          issues.push({ id: s.id, level: 'error', message: `example uses unknown dataset ${ex.dataset_id}` })
          continue
        }
        if (ex.runnable === false) continue
        const out = await backend.runIsolated({ setup: setupFor(ds), sql: ex.sql })
        if (out.error) issues.push({ id: s.id, level: 'error', message: `example fails: ${out.error.message}` })
      }
    }
  }
  return issues
}
