// Lints the real game content in /content. Engine behaviour tests use fixtures instead.
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { lintContent } from '../lint'
import { loadContentFromDisk } from '../nodeContent'
import { DirectBackend } from '../sql/backend'

const root = resolve(__dirname, '../../../content')
const backend = new DirectBackend()
afterAll(() => backend.close())

describe('game content', () => {
  it.runIf(existsSync(resolve(root, 'world.json')))('has no lint errors', async () => {
    const content = loadContentFromDisk(root)
    const issues = await lintContent(backend, content)
    for (const w of issues.filter((i) => i.level === 'warning')) console.warn(`warning ${w.id}: ${w.message}`)
    expect(issues.filter((i) => i.level === 'error')).toEqual([])
  }, 300_000)
})
