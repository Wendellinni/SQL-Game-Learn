import { describe, expect, it } from 'vitest'
import { findTransactionControl, splitStatements } from '../sql/statements'

describe('statements', () => {
  it('splits on semicolons outside quotes and comments', () => {
    expect(splitStatements("SELECT ';'; -- a;b\nSELECT 2; /* x; */ SELECT $$;$$")).toEqual([
      "SELECT ';'",
      '-- a;b\nSELECT 2',
      '/* x; */ SELECT $$;$$',
    ])
  })
  it('finds transaction control', () => {
    expect(findTransactionControl('select 1; commit')).toBe('COMMIT')
    expect(findTransactionControl('  begin;')).toBe('BEGIN')
    expect(findTransactionControl("select 'commit'")).toBeNull()
    expect(findTransactionControl('select 1 -- rollback')).toBeNull()
    expect(findTransactionControl('START TRANSACTION')).toBe('START TRANSACTION')
  })
})
