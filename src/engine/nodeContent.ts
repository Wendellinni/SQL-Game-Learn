// Node-only: reads content/ from disk (for tests and the content linter).

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { buildBundle } from './content'
import type { ContentBundle } from './types'

export function loadContentFromDisk(root: string): ContentBundle {
  const json: Record<string, unknown> = {}
  const sql: Record<string, string> = {}
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name)
      if (statSync(full).isDirectory()) walk(full)
      else {
        // Same keys Vite's import.meta.glob produces: "/content/...".
        const key = '/content/' + relative(root, full).split('\\').join('/')
        if (name.endsWith('.json')) json[key] = JSON.parse(readFileSync(full, 'utf8'))
        else if (name.endsWith('.sql')) sql[key] = readFileSync(full, 'utf8')
      }
    }
  }
  walk(root)
  return buildBundle(json, sql)
}
