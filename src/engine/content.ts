// Builds a ContentBundle from the raw files under content/.
// Pure: takes { path -> parsed JSON } and { path -> SQL text }, so it runs in
// the browser (via import.meta.glob) and in Node (tests and the content linter).

import { defaultCheck } from './checker'
import type {
  Arena,
  Boss,
  Challenge,
  Chapter,
  Character,
  ContentBundle,
  Dataset,
  Quest,
  SideQuest,
  Skill,
  Step,
  World,
} from './types'

export class ContentError extends Error {}

function dirname(p: string) {
  return p.slice(0, p.lastIndexOf('/'))
}

function joinPath(base: string, rel: string): string {
  const parts = (base + '/' + rel).split('/')
  const out: string[] = []
  for (const part of parts) {
    if (part === '..') out.pop()
    else if (part !== '.' && part !== '') out.push(part)
  }
  return (base.startsWith('/') ? '/' : '') + out.join('/')
}

export function buildBundle(json: Record<string, unknown>, sql: Record<string, string>): ContentBundle {
  const errors: string[] = []
  const readSql = (from: string, rel: string | undefined, inline: string | null | undefined, what: string): string => {
    if (inline != null && inline !== '') return inline
    if (!rel) return ''
    const full = joinPath(dirname(from), rel)
    const text = sql[full]
    if (text === undefined) errors.push(`${from}: ${what} file not found: ${rel}`)
    return text ?? ''
  }

  const byRel = (suffixRe: RegExp) => Object.entries(json).filter(([p]) => suffixRe.test(p))

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  type Raw = any

  const normChallenge = (raw: Raw, from: string): Challenge => {
    const check = { ...defaultCheck, ...(raw.check ?? {}) }
    check.verify_sql = readSql(from, raw.check?.verify_file, raw.check?.verify_sql, 'verify') || null
    const ch: Challenge = {
      ...raw,
      kind: 'challenge',
      setup_sql: readSql(from, raw.setup_file, raw.setup_sql, 'setup') || null,
      solution_sql: readSql(from, raw.solution_file, raw.solution_sql, 'solution'),
      check,
      hints: raw.hints ?? [],
      skills: raw.skills ?? [],
      mode: raw.mode ?? 'query',
      xp: { base: 50, wrong_attempt_penalty: 5, min: 10, ...(raw.xp ?? {}) },
    }
    if (!ch.solution_sql) errors.push(`${from}: challenge ${ch.id} has no solution`)
    if (ch.mode === 'mutation' && !ch.check.verify_sql) errors.push(`${from}: mutation challenge ${ch.id} needs verify_sql`)
    return ch
  }

  const normSteps = (steps: Raw[], from: string): Step[] =>
    (steps ?? []).map((s) => (s.kind === 'lesson' ? (s as Step) : normChallenge(s, from)))

  // Datasets
  const datasets: Record<string, Dataset> = {}
  for (const [p, raw] of byRel(/\/datasets\/[^/]+\.json$/) as [string, Raw][]) {
    datasets[raw.id] = {
      ...raw,
      schema_sql: readSql(p, raw.schema_file, raw.schema_sql, 'schema'),
      seed_sql: readSql(p, raw.seed_file, raw.seed_sql, 'seed'),
      tables_shown: raw.tables_shown ?? [],
    }
  }

  const quests: Record<string, Quest> = {}
  for (const [p, raw] of byRel(/\/chapters\/[^/]+\/quests\/[^/]+\.json$/) as [string, Raw][]) {
    quests[raw.id] = { ...raw, steps: normSteps(raw.steps, p) }
  }

  const bosses: Record<string, Boss> = {}
  for (const [p, raw] of byRel(/\/chapters\/[^/]+\/boss\.json$/) as [string, Raw][]) {
    bosses[raw.id] = {
      hints_allowed: false,
      pass_rule: { must_solve: 'all' },
      ...raw,
      challenges: (raw.challenges ?? []).map((c: Raw) => normChallenge(c, p)),
    }
  }

  const chapterList: Chapter[] = (byRel(/\/chapters\/[^/]+\/chapter\.json$/) as [string, Raw][]).map(([, raw]) => raw)

  const sideQuests: Record<string, SideQuest> = {}
  for (const [p, raw] of byRel(/\/side-quests\/[^/]+\.json$/) as [string, Raw][]) {
    sideQuests[raw.id] = { ...raw, steps: normSteps(raw.steps, p) }
  }

  const bounties: Record<string, Challenge> = {}
  for (const [p, raw] of byRel(/\/bounties\/[^/]+\.json$/) as [string, Raw][]) {
    bounties[raw.id] = normChallenge(raw, p)
  }

  const arenas: Record<string, Arena> = {}
  for (const [p, raw] of byRel(/\/arena\/[^/]+\.json$/) as [string, Raw][]) {
    arenas[raw.id] = { ...raw, hints_allowed: false, challenges: (raw.challenges ?? []).map((c: Raw) => normChallenge(c, p)) }
  }

  const worldEntry = byRel(/\/world\.json$/)[0]
  const world: World = (worldEntry?.[1] as World) ?? { chapters: [] }

  // Chapter order: world.json order first, then `order`.
  const worldOrder = world.chapters.map((c) => c.id)
  const chapters = [...chapterList].sort((a, b) => {
    const ia = worldOrder.indexOf(a.id)
    const ib = worldOrder.indexOf(b.id)
    if (ia !== -1 && ib !== -1) return ia - ib
    if (ia !== -1) return -1
    if (ib !== -1) return 1
    return (a.order ?? 0) - (b.order ?? 0)
  })

  const charEntry = byRel(/\/characters\.json$/)[0]
  const characters: Record<string, Character> = {}
  for (const c of ((charEntry?.[1] as Character[]) ?? [])) characters[c.id] = c

  const skillEntry = byRel(/\/skills\.json$/)[0]
  const skills: Record<string, Skill> = {}
  for (const s of ((skillEntry?.[1] as Skill[]) ?? [])) skills[s.id] = s

  // Index challenges and check ids are unique.
  const challenges: Record<string, Challenge> = {}
  const challengeHome: ContentBundle['challengeHome'] = {}
  const seen = new Set<string>()
  const addId = (id: string, where: string) => {
    if (!id) errors.push(`${where}: missing id`)
    else if (seen.has(id)) errors.push(`Duplicate id "${id}" (${where})`)
    seen.add(id)
  }
  const addChallenge = (c: Challenge, kind: ContentBundle['challengeHome'][string]['kind'], parentId: string | null) => {
    addId(c.id, `${kind} ${parentId ?? ''}`)
    challenges[c.id] = c
    challengeHome[c.id] = { kind, parentId }
  }
  for (const ch of chapters) addId(ch.id, 'chapter')
  for (const q of Object.values(quests)) {
    addId(q.id, 'quest')
    for (const s of q.steps) {
      if (s.kind === 'challenge') addChallenge(s, 'quest', q.id)
      else addId(s.id, `lesson in ${q.id}`)
    }
  }
  for (const b of Object.values(bosses)) {
    addId(b.id, 'boss')
    for (const c of b.challenges) addChallenge(c, 'boss', b.id)
  }
  for (const sq of Object.values(sideQuests)) {
    addId(sq.id, 'side quest')
    for (const s of sq.steps) {
      if (s.kind === 'challenge') addChallenge(s, 'side_quest', sq.id)
      else addId(s.id, `lesson in ${sq.id}`)
    }
  }
  for (const b of Object.values(bounties)) addChallenge(b, 'bounty', null)
  for (const a of Object.values(arenas)) {
    addId(a.id, 'arena')
    for (const c of a.challenges) addChallenge(c, 'arena', a.id)
  }

  // Cross references.
  for (const ch of chapters) {
    for (const q of ch.quest_ids ?? []) if (!quests[q]) errors.push(`chapter ${ch.id}: unknown quest ${q}`)
    if (!bosses[ch.boss_id]) errors.push(`chapter ${ch.id}: unknown boss ${ch.boss_id}`)
  }
  for (const c of Object.values(challenges)) {
    if (!datasets[c.dataset_id]) errors.push(`challenge ${c.id}: unknown dataset ${c.dataset_id}`)
  }

  if (errors.length) throw new ContentError('Content problems:\n- ' + errors.join('\n- '))

  return { world, chapters, quests, bosses, sideQuests, bounties, arenas, datasets, characters, skills, challenges, challengeHome }
}
