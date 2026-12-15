import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { resolve } from 'node:path'
import { DirectBackend } from '../sql/backend'
import { gradeSql, runOnly } from '../grader'
import { lintContent } from '../lint'
import { loadContentFromDisk } from '../nodeContent'
import * as P from '../progress'
import type { ContentBundle } from '../types'

let backend: DirectBackend
let content: ContentBundle

beforeAll(async () => {
  backend = new DirectBackend()
  content = loadContentFromDisk(resolve(__dirname, 'fixtures/content'))
}, 60_000)
afterAll(() => backend.close())

describe('grading against Postgres', () => {
  it('accepts a correct answer written differently', async () => {
    const ch = content.challenges['ch1_q1_c1']
    const v = await gradeSql(backend, content, ch, 'select w.name as n, w.weapon_type from weapons w order by 1')
    expect(v.messages).toEqual([])
    expect(v.correct).toBe(true)
  })
  it('rejects a wrong answer with a useful message', async () => {
    const ch = content.challenges['ch1_q1_c2']
    const v = await gradeSql(backend, content, ch, 'SELECT name, weight_kg FROM weapons WHERE weapon_type = \'sword\' ORDER BY weight_kg')
    expect(v.correct).toBe(false)
    expect(v.messages[0]).toMatch(/wrong order/)
  })
  it('reports Postgres errors and matching feedback', async () => {
    const ch = content.challenges['ch1_q1_c2']
    const v = await gradeSql(backend, content, ch, 'SELECT name FROM weapons WHERE weapon_type = "sword"')
    expect(v.correct).toBe(false)
    expect(v.messages[0]).toMatch(/Postgres says: column "sword" does not exist/)
    expect(v.messages.some((m) => m.includes('single quotes'))).toBe(true)
  })
  it('grades mutations by their effect and resets between attempts', async () => {
    const ch = content.challenges['ch1_boss_c2']
    expect((await gradeSql(backend, content, ch, 'UPDATE weapons SET damage = 50 WHERE weapon_id = 1')).correct).toBe(true)
    expect((await gradeSql(backend, content, ch, 'UPDATE weapons SET damage = 50')).correct).toBe(false)
    expect((await gradeSql(backend, content, ch, 'DELETE FROM weapons')).correct).toBe(false)
    // Nothing leaked: the data is back to its seed state.
    const out = await runOnly(backend, content, 'armory_v1', 'SELECT damage FROM weapons WHERE weapon_id = 1')
    expect(out.last?.resultSet?.rows).toEqual([[42]])
  })
  it('blocks transaction control and survives DROP', async () => {
    const out = await runOnly(backend, content, 'armory_v1', 'SELECT 1; COMMIT;')
    expect(out.error?.message).toMatch(/COMMIT isn't allowed/)
    const ch = content.challenges['ch1_q1_c1']
    await gradeSql(backend, content, ch, 'DROP TABLE weapons CASCADE; CREATE SCHEMA evil;')
    expect((await gradeSql(backend, content, ch, 'SELECT name, weapon_type FROM weapons')).correct).toBe(true)
  })
  it('grades the last statement when several are sent', async () => {
    const ch = content.challenges['ch1_q1_c1']
    expect((await gradeSql(backend, content, ch, 'SELECT 1; SELECT name, weapon_type FROM weapons;')).correct).toBe(true)
  })
  it('requires a result set in query mode', async () => {
    const ch = content.challenges['ch1_q1_c1']
    const v = await gradeSql(backend, content, ch, "UPDATE weapons SET name = 'x'")
    expect(v.messages[0]).toMatch(/didn't return any rows/)
  })
  it('returns dates as Postgres text', async () => {
    const out = await runOnly(backend, content, 'armory_v1', "SELECT DATE '2024-03-05' AS d, TIMESTAMP '2024-03-05 10:00' AS t")
    expect(out.last?.resultSet?.rows).toEqual([['2024-03-05', '2024-03-05 10:00:00']])
  })
  it('runs the sandbox with persistence until reset', async () => {
    const ds = content.datasets['armory_v1']
    await backend.sandboxReset([ds.schema_sql, ds.seed_sql])
    await backend.sandboxRun('DELETE FROM weapons WHERE weapon_id = 1')
    expect((await backend.sandboxRun('SELECT count(*) FROM weapons')).last?.resultSet?.rows).toEqual([[7]])
    await backend.sandboxReset([ds.schema_sql, ds.seed_sql])
    expect((await backend.sandboxRun('SELECT count(*) FROM weapons')).last?.resultSet?.rows).toEqual([[8]])
  })
})

describe('content linter (fixture)', () => {
  it('fixture content is clean', async () => {
    const issues = await lintContent(backend, content)
    expect(issues.filter((i) => i.level === 'error')).toEqual([])
  }, 60_000)
  it('flags ORDER BY ties', async () => {
    const bad = structuredClone(content)
    const ch = bad.challenges['ch1_q1_c2']
    ch.id = 'tie_test'
    ch.solution_sql = 'SELECT name FROM weapons ORDER BY weapon_type'
    bad.challenges = { tie_test: ch }
    bad.quests = {}
    const issues = await lintContent(backend, bad)
    expect(issues.some((i) => i.id === 'tie_test' && /storage order/.test(i.message))).toBe(true)
  }, 60_000)
})

describe('progress rules', () => {
  const now = new Date('2026-12-14T20:00:00')
  it('awards XP minus hints and wrong attempts, never below min', () => {
    const ch = content.challenges['ch1_q1_c1'] // base 50, hints 5/10, penalty 5, min 10
    let p = P.newProgress()
    p = P.takeHint(p, ch)
    p = P.recordWrong(p, ch)
    expect(P.potentialXp(ch, P.attemptState(p, ch.id))).toBe(40)
    for (let i = 0; i < 20; i++) p = P.recordWrong(p, ch)
    const r = P.recordCorrect(p, ch, now)
    expect(r.xp).toBe(10)
    expect(r.progress.xp).toBe(10)
    // No XP for solving again.
    expect(P.recordCorrect(r.progress, ch, now).xp).toBe(0)
  })
  it('reveal awards 0', () => {
    const ch = content.challenges['ch1_q1_c1']
    const p = P.reveal(P.newProgress(), ch)
    expect(P.recordCorrect(p, ch, now).xp).toBe(0)
  })
  it('unlocks quests, boss and next chapter in order', () => {
    let p = P.newProgress()
    expect(P.isQuestUnlocked(content, p, 'ch1_q1')).toBe(true)
    expect(P.isBossUnlocked(content, p, 'ch1_boss')).toBe(false)
    for (const id of P.questChallengeIds(content, 'ch1_q1')) p = P.recordCorrect(p, content.challenges[id], now).progress
    const q = P.completeQuest(content, p, 'ch1_q1', now)
    expect(q.completed).toBe(true)
    expect(q.xpBonus).toBe(50)
    p = q.progress
    expect(P.isBossUnlocked(content, p, 'ch1_boss')).toBe(true)
    const boss = content.bosses['ch1_boss']
    p = P.recordCorrect(p, boss.challenges[0], now).progress
    expect(P.bossHp(p, boss)).toEqual({ hp: 50, max: 100 })
    expect(P.tryDefeatBoss(content, p, 'ch1_boss', now).defeated).toBe(false)
    p = P.recordCorrect(p, boss.challenges[1], now).progress
    const d = P.tryDefeatBoss(content, p, 'ch1_boss', now)
    expect(d.defeated).toBe(true)
    expect(d.progress.badges['badge_ch1']).toBeTruthy()
    expect(d.progress.clearedSkills['where_basic']).toBeTruthy()
    expect(P.chapterState(content, d.progress, 'ch1')).toBe('cleared')
    expect(P.isArenaUnlocked(content, d.progress, 'arena_warmup')).toBe(true)
    expect(P.nextUp(content, d.progress)).toEqual({ kind: 'done' })
  })
  it('schedules bounties from due skills and pays half', () => {
    let p = P.newProgress()
    for (const id of P.questChallengeIds(content, 'ch1_q1')) p = P.recordCorrect(p, content.challenges[id], now).progress
    p = P.completeQuest(content, p, 'ch1_q1', now).progress
    for (const c of content.bosses['ch1_boss'].challenges) p = P.recordCorrect(p, c, now).progress
    p = P.tryDefeatBoss(content, p, 'ch1_boss', now).progress
    // Nothing due on the day the boss falls.
    expect(P.ensureBounties(content, p, now).bounties?.challengeIds).toEqual([])
    const tomorrow = new Date('2026-12-15T09:00:00')
    p = P.ensureBounties(content, p, tomorrow)
    expect(p.bounties!.challengeIds.length).toBe(3)
    const id = p.bounties!.challengeIds[0]
    const ch = content.challenges[id]
    const before = p.xp
    const r = P.recordCorrect(p, ch, tomorrow)
    expect(r.xp).toBe(Math.round(P.potentialXp(ch, P.attemptState(p, id)) * 0.5))
    expect(r.progress.xp).toBe(before + r.xp)
    // A clean solve pushes those skills out to the next interval (3 days).
    expect(r.progress.review[ch.skills[0]].due).toBe('2026-12-18')
  })
  it('arena time bonus applies only inside the limit', () => {
    const arena = content.arenas['arena_warmup']
    const a2 = { ...arena, time_bonus_pct: 25 }
    const inTime = P.finishArenaRun(P.newProgress(), a2, { arena_warmup_c1: 40 }, 100)
    expect(inTime.timeBonus).toBe(10)
    const late = P.finishArenaRun(inTime.progress, a2, { arena_warmup_c1: 40 }, 9999)
    expect(late.timeBonus).toBe(0)
    expect(late.progress.arenas['arena_warmup']).toEqual({ runs: 2, bestSolved: 1, bestSeconds: 100 })
  })
})
