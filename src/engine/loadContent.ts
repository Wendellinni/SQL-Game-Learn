// Browser content loader: bundles everything under /content at build time.

import { buildBundle } from './content'
import type { ContentBundle } from './types'

const jsonFiles = import.meta.glob('/content/**/*.json', { eager: true, import: 'default' })
const sqlFiles = import.meta.glob('/content/**/*.sql', { eager: true, query: '?raw', import: 'default' }) as Record<
  string,
  string
>

let cached: ContentBundle | null = null

export function loadContent(): ContentBundle {
  cached ??= buildBundle(jsonFiles as Record<string, unknown>, sqlFiles)
  return cached
}
