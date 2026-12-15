// Small SQL scanner: splits a script into statements while respecting quotes,
// dollar-quoted strings and comments. Used to block transaction control in
// graded runs (the engine wraps every attempt in its own transaction).

export function splitStatements(sql: string): string[] {
  const out: string[] = []
  let start = 0
  let i = 0
  const n = sql.length
  while (i < n) {
    const c = sql[i]
    const next = sql[i + 1]
    if (c === '-' && next === '-') {
      const end = sql.indexOf('\n', i)
      i = end === -1 ? n : end + 1
    } else if (c === '/' && next === '*') {
      const end = sql.indexOf('*/', i + 2)
      i = end === -1 ? n : end + 2
    } else if (c === "'" || c === '"') {
      i++
      while (i < n) {
        if (sql[i] === c) {
          if (sql[i + 1] === c) i += 2
          else break
        } else i++
      }
      i++
    } else if (c === '$') {
      const m = /^\$([A-Za-z_][A-Za-z0-9_]*)?\$/.exec(sql.slice(i))
      if (m) {
        const tag = m[0]
        const end = sql.indexOf(tag, i + tag.length)
        i = end === -1 ? n : end + tag.length
      } else i++
    } else if (c === ';') {
      out.push(sql.slice(start, i))
      i++
      start = i
    } else i++
  }
  out.push(sql.slice(start))
  return out.map((s) => s.trim()).filter((s) => stripComments(s).trim().length > 0)
}

export function stripComments(sql: string): string {
  return sql.replace(/--[^\n]*/g, ' ').replace(/\/\*[\s\S]*?\*\//g, ' ')
}

function firstWords(stmt: string, count: number): string[] {
  return stripComments(stmt).trim().toLowerCase().split(/\s+/).slice(0, count)
}

const TX_WORDS = new Set(['begin', 'commit', 'rollback', 'end', 'savepoint', 'release', 'abort'])

/** Returns the offending keyword if the script contains transaction control, else null. */
export function findTransactionControl(sql: string): string | null {
  for (const stmt of splitStatements(sql)) {
    const [w1, w2] = firstWords(stmt, 2)
    if (TX_WORDS.has(w1)) return w1.toUpperCase()
    if (w1 === 'start' && w2 === 'transaction') return 'START TRANSACTION'
    if (w1 === 'prepare' && w2 === 'transaction') return 'PREPARE TRANSACTION'
  }
  return null
}
