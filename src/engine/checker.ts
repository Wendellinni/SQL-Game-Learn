// Compares the player's result set to the expected one. Pure functions, no database.

import type { CheckOptions, CheckResult, ResultSet } from './types'

// Postgres type OIDs that hold numbers.
const NUMERIC_OIDS = new Set([20, 21, 23, 26, 700, 701, 790, 1700])

export const defaultCheck: CheckOptions = {
  order_matters: false,
  column_names_matter: false,
  column_order_matters: true,
  numeric_tolerance: 0.001,
  verify_sql: null,
}

type Cell = { t: 'null' } | { t: 'num'; v: number } | { t: 'str'; v: string }

function toCell(v: unknown, numericCol: boolean): Cell {
  if (v === null || v === undefined) return { t: 'null' }
  if (typeof v === 'number') return { t: 'num', v }
  if (typeof v === 'bigint') return { t: 'num', v: Number(v) }
  if (typeof v === 'boolean') return { t: 'str', v: v ? 'true' : 'false' }
  if (numericCol && typeof v === 'string' && v.trim() !== '' && !Number.isNaN(Number(v))) return { t: 'num', v: Number(v) }
  if (v instanceof Date) return { t: 'str', v: v.toISOString() }
  if (typeof v === 'object') return { t: 'str', v: JSON.stringify(v) }
  return { t: 'str', v: String(v) }
}

function cellEq(a: Cell, b: Cell, tol: number): boolean {
  if (a.t === 'null' || b.t === 'null') return a.t === b.t
  if (a.t === 'num' && b.t === 'num') {
    if (a.v === b.v) return true
    return Math.abs(a.v - b.v) <= tol + 1e-9
  }
  // A number vs. a numeric-looking string (e.g. player cast to text): compare as numbers.
  if (a.t !== b.t) {
    const na = Number(a.v)
    const nb = Number(b.v)
    if (!Number.isNaN(na) && !Number.isNaN(nb) && String(a.v).trim() !== '' && String(b.v).trim() !== '') {
      return Math.abs(na - nb) <= tol + 1e-9
    }
    return false
  }
  return a.v === b.v
}

/** Key used to bucket rows for unordered comparison. Numbers are rounded to the tolerance. */
function cellKey(c: Cell, tol: number): string {
  if (c.t === 'null') return '∅'
  if (c.t === 'num') {
    const step = tol > 0 ? tol : 1e-9
    return 'n' + Math.round(c.v / step)
  }
  const n = Number(c.v)
  if (c.v.trim() !== '' && !Number.isNaN(n)) return 'n' + Math.round(n / (tol > 0 ? tol : 1e-9))
  return 's' + c.v
}

function rowsEq(a: Cell[], b: Cell[], tol: number) {
  return a.length === b.length && a.every((c, i) => cellEq(c, b[i], tol))
}

function normalize(rs: ResultSet): Cell[][] {
  const numericCols = rs.columnTypes.map((t) => NUMERIC_OIDS.has(t))
  return rs.rows.map((r) => r.map((v, i) => toCell(v, numericCols[i])))
}

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? '' : 's'}`
}

function formatRow(cols: string[], row: unknown[]): string {
  return cols.map((c, i) => `${c} = ${row[i] === null ? 'NULL' : String(row[i])}`).join(', ')
}

/** Reorder `actual` columns to line up with `expected`, by name or by trying permutations. */
function alignColumns(expected: ResultSet, actual: ResultSet, opts: CheckOptions): number[] | null {
  const n = expected.columns.length
  const identity = [...Array(n).keys()]
  if (opts.column_order_matters) return identity
  if (opts.column_names_matter) {
    const lower = actual.columns.map((c) => c.toLowerCase())
    const map = expected.columns.map((c) => lower.indexOf(c.toLowerCase()))
    return map.includes(-1) ? identity : map
  }
  // Neither names nor order matter: find a column permutation that makes the data match.
  // Try name matches first (cheap and usually right), then brute force for small widths.
  const lower = actual.columns.map((c) => c.toLowerCase())
  const byName = expected.columns.map((c) => lower.indexOf(c.toLowerCase()))
  if (!byName.includes(-1) && new Set(byName).size === n) return byName
  if (n > 6) return identity
  const exp = normalize(expected)
  const act = normalize(actual)
  for (const perm of permutations(identity)) {
    const permuted = act.map((r) => perm.map((i) => r[i]))
    if (compareRows(exp, permuted, opts).pass) return perm
  }
  return identity
}

function* permutations(arr: number[]): Generator<number[]> {
  if (arr.length <= 1) {
    yield arr
    return
  }
  for (let i = 0; i < arr.length; i++) {
    const rest = [...arr.slice(0, i), ...arr.slice(i + 1)]
    for (const p of permutations(rest)) yield [arr[i], ...p]
  }
}

interface RowCompare {
  pass: boolean
  firstBadIndex?: number
  missing?: number
  extraIdx?: number[]
  sameSetWrongOrder?: boolean
}

function compareRows(exp: Cell[][], act: Cell[][], opts: CheckOptions): RowCompare {
  const tol = opts.numeric_tolerance ?? 0
  if (opts.order_matters) {
    const bad = exp.findIndex((r, i) => !act[i] || !rowsEq(r, act[i], tol))
    if (bad === -1 && exp.length === act.length) return { pass: true }
    const unordered = compareRows(exp, act, { ...opts, order_matters: false })
    return {
      pass: false,
      firstBadIndex: bad === -1 ? exp.length : bad,
      sameSetWrongOrder: unordered.pass,
      missing: unordered.missing,
      extraIdx: unordered.extraIdx,
    }
  }
  // Multiset compare by rounded key, then confirm with tolerance.
  const buckets = new Map<string, number>()
  const key = (r: Cell[]) => r.map((c) => cellKey(c, tol)).join('\u0001')
  for (const r of exp) buckets.set(key(r), (buckets.get(key(r)) ?? 0) + 1)
  const extraIdx: number[] = []
  act.forEach((r, i) => {
    const k = key(r)
    const left = buckets.get(k) ?? 0
    if (left > 0) buckets.set(k, left - 1)
    else extraIdx.push(i)
  })
  let missing = 0
  for (const v of buckets.values()) missing += v
  // Rounding buckets can split values that are within tolerance; fall back to a pairwise match.
  if (missing > 0 && extraIdx.length > 0 && missing === extraIdx.length) {
    const unmatched = act.filter((_, i) => extraIdx.includes(i))
    const remainingExp: Cell[][] = []
    const used = new Map<string, number>()
    for (const r of exp) {
      const k = key(r)
      used.set(k, (used.get(k) ?? 0) + 1)
    }
    for (const r of act) {
      const k = key(r)
      if ((used.get(k) ?? 0) > 0) used.set(k, used.get(k)! - 1)
    }
    for (const r of exp) {
      const k = key(r)
      if ((used.get(k) ?? 0) > 0) {
        remainingExp.push(r)
        used.set(k, used.get(k)! - 1)
      }
    }
    const pool = [...unmatched]
    const ok = remainingExp.every((r) => {
      const j = pool.findIndex((p) => rowsEq(r, p, tol))
      if (j === -1) return false
      pool.splice(j, 1)
      return true
    })
    if (ok) return { pass: true }
  }
  return { pass: missing === 0 && extraIdx.length === 0, missing, extraIdx }
}

export function compareResults(expected: ResultSet, actual: ResultSet, check: Partial<CheckOptions> = {}): CheckResult {
  const opts: CheckOptions = { ...defaultCheck, ...check }
  const reasons: string[] = []

  if (actual.columns.length !== expected.columns.length) {
    reasons.push(
      `The answer needs ${plural(expected.columns.length, 'column')}, but your spell returned ${plural(actual.columns.length, 'column')}.`,
    )
    if (actual.rows.length !== expected.rows.length)
      reasons.push(`It should return ${plural(expected.rows.length, 'row')}; yours returned ${actual.rows.length}.`)
    return { pass: false, reasons }
  }

  const perm = alignColumns(expected, actual, opts)!
  const aligned: ResultSet = {
    columns: perm.map((i) => actual.columns[i]),
    columnTypes: perm.map((i) => actual.columnTypes[i]),
    rows: actual.rows.map((r) => perm.map((i) => r[i])),
  }

  if (opts.column_names_matter) {
    const wrong = expected.columns.filter((c, i) => c.toLowerCase() !== aligned.columns[i]?.toLowerCase())
    if (wrong.length) {
      reasons.push(`Name your columns exactly: ${expected.columns.join(', ')}. (Use AS to rename a column.)`)
    }
  }

  // Numeric columns: if either side says numeric, treat both as numeric.
  const types = expected.columnTypes.map((t, i) => (NUMERIC_OIDS.has(t) ? t : aligned.columnTypes[i]))
  const exp = normalize({ ...expected, columnTypes: types })
  const act = normalize({ ...aligned, columnTypes: types })
  const rc = compareRows(exp, act, opts)

  if (!rc.pass) {
    if (rc.sameSetWrongOrder) {
      reasons.push('You have the right rows, but in the wrong order. Check your ORDER BY.')
    } else if (act.length !== exp.length) {
      reasons.push(`It should return ${plural(exp.length, 'row')}; yours returned ${act.length}.`)
      if (rc.extraIdx && rc.extraIdx.length > 0 && act.length > exp.length) {
        reasons.push(`For example, this row shouldn't be there: ${formatRow(aligned.columns, aligned.rows[rc.extraIdx[0]])}`)
      }
    } else if (rc.extraIdx && rc.extraIdx.length > 0) {
      const n = rc.extraIdx.length
      reasons.push(`The row count is right, but ${plural(n, 'row')} ${n === 1 ? "doesn't" : "don't"} match the answer.`)
      reasons.push(`For example: ${formatRow(aligned.columns, aligned.rows[rc.extraIdx[0]])}`)
    } else if (rc.firstBadIndex !== undefined) {
      reasons.push(`Row ${rc.firstBadIndex + 1} doesn't match the answer.`)
    }
    if (!opts.column_order_matters || opts.column_names_matter) {
      // nothing extra
    } else if (exp.length === act.length && !rc.sameSetWrongOrder) {
      reasons.push('Also check that your columns are in the order the task asks for.')
    }
  }

  return { pass: reasons.length === 0, reasons }
}
