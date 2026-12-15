import { describe, expect, it } from 'vitest'
import { compareResults } from '../checker'
import type { ResultSet } from '../types'

const rs = (columns: string[], rows: unknown[][], types?: number[]): ResultSet => ({
  columns,
  columnTypes: types ?? columns.map(() => 25),
  rows,
})

describe('compareResults', () => {
  it('passes identical results', () => {
    const a = rs(['name'], [['a'], ['b']])
    expect(compareResults(a, a).pass).toBe(true)
  })
  it('ignores order unless order_matters', () => {
    const e = rs(['name'], [['a'], ['b']])
    const a = rs(['name'], [['b'], ['a']])
    expect(compareResults(e, a).pass).toBe(true)
    const r = compareResults(e, a, { order_matters: true })
    expect(r.pass).toBe(false)
    expect(r.reasons[0]).toMatch(/wrong order/)
  })
  it('ignores aliases by default, enforces when asked', () => {
    const e = rs(['total_gold'], [[1]])
    const a = rs(['sum'], [[1]])
    expect(compareResults(e, a).pass).toBe(true)
    expect(compareResults(e, a, { column_names_matter: true }).pass).toBe(false)
  })
  it('compares numerics with tolerance across types', () => {
    const e = rs(['avg'], [['3.5000000000000000']], [1700])
    const a = rs(['avg'], [[3.5004]], [701])
    expect(compareResults(e, a, { numeric_tolerance: 0.001 }).pass).toBe(true)
    expect(compareResults(e, rs(['avg'], [[3.6]], [701]), { numeric_tolerance: 0.001 }).pass).toBe(false)
  })
  it('treats NULL = NULL', () => {
    const e = rs(['x'], [[null], ['a']])
    expect(compareResults(e, rs(['x'], [['a'], [null]])).pass).toBe(true)
    expect(compareResults(e, rs(['x'], [['a'], ['']])).pass).toBe(false)
  })
  it('reports column and row count problems', () => {
    const e = rs(['a', 'b'], [[1, 2]])
    expect(compareResults(e, rs(['a'], [[1]])).reasons[0]).toMatch(/needs 2 columns/)
    const r = compareResults(rs(['a'], [[1]]), rs(['a'], [[1], [2]]))
    expect(r.reasons[0]).toMatch(/1 row; yours returned 2/)
    expect(r.reasons[1]).toMatch(/a = 2/)
  })
  it('handles duplicate rows as a multiset', () => {
    const e = rs(['a'], [[1], [1], [2]])
    expect(compareResults(e, rs(['a'], [[1], [2], [2]])).pass).toBe(false)
    expect(compareResults(e, rs(['a'], [[2], [1], [1]])).pass).toBe(true)
  })
  it('matches columns in any order when column_order_matters is false', () => {
    const e = rs(['a', 'b'], [[1, 'x']], [23, 25])
    const a = rs(['b', 'a'], [['x', 1]], [25, 23])
    expect(compareResults(e, a).pass).toBe(false)
    expect(compareResults(e, a, { column_order_matters: false }).pass).toBe(true)
  })
})
