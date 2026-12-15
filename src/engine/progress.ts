// Progress rules: XP, unlocks, bosses, bounties, streaks. Pure functions that
// take a Progress and return a new one, so they're easy to test and to undo.

import { config } from './config'
import type { Arena, Boss, Challenge, ChallengeAttemptState, ContentBundle, NodeState, Progress, SideQuest } from './types'

export function newProgress(): Progress {
  return {
    version: 1,
    xp: 0,
    attempts: {},
    completed: {},
    bountyCompleted: {},
    lessonsSeen: {},
    quests: {},
    bosses: {},
    badges: {},
    clearedSkills: {},
    review: {},
    skillStats: {},
    bounties: null,
    arenas: {},
    streak: { current: 0, best: 0, lastDay: null },
    lastLocation: null,
  }
}

export function localDay(d = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function dayDiff(a: string, b: string): number {
  return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86_400_000)
}

export function addDays(day: string, n: number): string {
  const d = new Date(Date.parse(day + 'T00:00:00Z') + n * 86_400_000)
  return d.toISOString().slice(0, 10)
}

/** A slip (wrong attempt, hint, reveal) on a cleared skill brings it back for review tomorrow. */
function resetReview(p: Progress, ch: Challenge, now = new Date()): Progress {
  const cleared = ch.skills.filter((s) => p.clearedSkills[s])
  if (!cleared.length) return p
  const review = { ...p.review }
  const due = addDays(localDay(now), config.reviewIntervalsDays[0])
  for (const s of cleared) review[s] = { step: 0, due }
  return { ...p, review }
}

function advanceReview(p: Progress, ch: Challenge, now = new Date()): Progress {
  const review = { ...p.review }
  const last = config.reviewIntervalsDays.length - 1
  for (const s of ch.skills) {
    if (!p.clearedSkills[s]) continue
    const step = Math.min((review[s]?.step ?? 0) + 1, last)
    review[s] = { step, due: addDays(localDay(now), config.reviewIntervalsDays[step]) }
  }
  return { ...p, review }
}

// ---------- Challenge XP ----------

export function attemptState(p: Progress, id: string): ChallengeAttemptState {
  return p.attempts[id] ?? { hintsUsed: 0, wrongAttempts: 0, revealed: false }
}

/** XP the player would earn if they solved the challenge right now. */
export function potentialXp(ch: Challenge, st: ChallengeAttemptState): number {
  if (st.revealed) {
    if (typeof ch.reveal?.xp_cost === 'number') return Math.max(ch.xp.min, ch.xp.base - ch.reveal.xp_cost)
    return config.revealAward === 'zero' ? 0 : ch.xp.min
  }
  const hintCost = ch.hints.slice(0, st.hintsUsed).reduce((s, h) => s + h.xp_cost, 0)
  return Math.max(ch.xp.min, ch.xp.base - hintCost - st.wrongAttempts * ch.xp.wrong_attempt_penalty)
}

function bumpSkills(p: Progress, ch: Challenge, f: (s: Progress['skillStats'][string]) => void): Progress {
  const skillStats = { ...p.skillStats }
  for (const sk of ch.skills) {
    const s = { ...(skillStats[sk] ?? { attempts: 0, wrong: 0, hints: 0, reveals: 0 }) }
    f(s)
    skillStats[sk] = s
  }
  return { ...p, skillStats }
}

function setAttempt(p: Progress, id: string, st: ChallengeAttemptState): Progress {
  return { ...p, attempts: { ...p.attempts, [id]: st } }
}

export function takeHint(p: Progress, ch: Challenge): Progress {
  const st = attemptState(p, ch.id)
  if (st.hintsUsed >= ch.hints.length) return p
  p = setAttempt(p, ch.id, { ...st, hintsUsed: st.hintsUsed + 1 })
  return resetReview(bumpSkills(p, ch, (s) => s.hints++), ch)
}

export function reveal(p: Progress, ch: Challenge): Progress {
  const st = attemptState(p, ch.id)
  if (st.revealed) return p
  p = setAttempt(p, ch.id, { ...st, revealed: true })
  return resetReview(bumpSkills(p, ch, (s) => s.reveals++), ch)
}

export function recordWrong(p: Progress, ch: Challenge): Progress {
  const st = attemptState(p, ch.id)
  p = setAttempt(p, ch.id, { ...st, wrongAttempts: st.wrongAttempts + 1 })
  return resetReview(
    bumpSkills(p, ch, (s) => {
      s.attempts++
      s.wrong++
    }),
    ch,
  )
}

function touchStreak(p: Progress, today: string): Progress {
  const last = p.streak.lastDay
  if (last === today) return p
  const current = last && dayDiff(last, today) === 1 ? p.streak.current + 1 : 1
  return { ...p, streak: { current, best: Math.max(p.streak.best, current), lastDay: today } }
}

/**
 * Record a correct answer. Returns the new progress and the XP awarded.
 * Re-solving an already completed challenge awards nothing (except as today's bounty).
 */
export function recordCorrect(p: Progress, ch: Challenge, now = new Date()): { progress: Progress; xp: number } {
  const st = attemptState(p, ch.id)
  const today = localDay(now)
  const bountyKey = `${today}:${ch.id}`
  const isBountyToday = !!p.bounties && p.bounties.date === today && p.bounties.challengeIds.includes(ch.id)
  const firstClear = !p.completed[ch.id]
  const bountyClear = isBountyToday && !p.bountyCompleted[bountyKey]
  if (!firstClear && !bountyClear) {
    const attempts = { ...p.attempts }
    delete attempts[ch.id]
    return { progress: { ...p, attempts }, xp: 0 }
  }
  const full = potentialXp(ch, st)
  // A first clear pays in full; a bounty re-solve pays the bounty share.
  const xp = firstClear ? full : Math.round(full * config.bountyXpShare)
  const completion = {
    xp,
    hintsUsed: st.hintsUsed,
    wrongAttempts: st.wrongAttempts,
    revealed: st.revealed,
    completedAt: now.toISOString(),
  }
  const attempts = { ...p.attempts }
  delete attempts[ch.id]
  let next: Progress = { ...p, xp: p.xp + xp, attempts }
  if (firstClear) next.completed = { ...p.completed, [ch.id]: completion }
  if (bountyClear) {
    next.bountyCompleted = { ...p.bountyCompleted, [bountyKey]: completion }
    next.bounties = { ...p.bounties!, completed: [...p.bounties!.completed, ch.id] }
  }
  next = bumpSkills(next, ch, (s) => s.attempts++)
  if (bountyClear && st.hintsUsed === 0 && st.wrongAttempts === 0 && !st.revealed) next = advanceReview(next, ch, now)
  next = touchStreak(next, today)
  return { progress: next, xp }
}

export function markLessonSeen(p: Progress, lessonId: string, now = new Date()): Progress {
  if (p.lessonsSeen[lessonId]) return p
  return { ...p, lessonsSeen: { ...p.lessonsSeen, [lessonId]: now.toISOString() } }
}

// ---------- Quests, chapters, bosses ----------

export function questChallengeIds(content: ContentBundle, questId: string): string[] {
  const q = content.quests[questId] ?? content.sideQuests[questId]
  return q ? q.steps.filter((s) => s.kind === 'challenge').map((s) => s.id) : []
}

export function isQuestDone(content: ContentBundle, p: Progress, questId: string): boolean {
  return questChallengeIds(content, questId).every((id) => p.completed[id])
}

/** Call after the last challenge of a quest. No-op until every challenge is solved. Awards the quest bonus. */
export function completeQuest(
  content: ContentBundle,
  p: Progress,
  questId: string,
  now = new Date(),
): { progress: Progress; completed: boolean; xpBonus: number } {
  if (p.quests[questId] || !isQuestDone(content, p, questId)) return { progress: p, completed: false, xpBonus: 0 }
  const xpBonus = config.questCompletionBonus
  return {
    progress: { ...p, xp: p.xp + xpBonus, quests: { ...p.quests, [questId]: { completedAt: now.toISOString() } } },
    completed: true,
    xpBonus,
  }
}

export function bossDamageDealt(p: Progress, boss: Boss): number {
  return boss.challenges.filter((c) => p.completed[c.id]).reduce((s, c) => s + (c.damage ?? 0), 0)
}

export function bossHp(p: Progress, boss: Boss): { hp: number; max: number } {
  return { hp: Math.max(0, boss.boss_hp - bossDamageDealt(p, boss)), max: boss.boss_hp }
}

export function isBossBeatable(p: Progress, boss: Boss): boolean {
  const solved = boss.challenges.filter((c) => p.completed[c.id]).length
  const need = boss.pass_rule.must_solve === 'all' ? boss.challenges.length : boss.pass_rule.must_solve
  return solved >= need
}

/** Call after each boss challenge. Defeats the boss once the pass rule is met. */
export function tryDefeatBoss(
  content: ContentBundle,
  p: Progress,
  bossId: string,
  now = new Date(),
): { progress: Progress; defeated: boolean; xpBonus: number } {
  const boss = content.bosses[bossId]
  if (!boss || p.bosses[bossId] || !isBossBeatable(p, boss)) return { progress: p, defeated: false, xpBonus: 0 }
  const chapter = content.chapters.find((c) => c.id === boss.chapter_id)
  const clearedSkills = { ...p.clearedSkills }
  const review = { ...p.review }
  const firstDue = addDays(localDay(now), config.reviewIntervalsDays[0])
  for (const sk of chapter?.skills ?? []) {
    clearedSkills[sk] ??= now.toISOString()
    review[sk] ??= { step: 0, due: firstDue }
  }
  const badges = boss.badge ? { ...p.badges, [boss.badge.id]: { earnedAt: now.toISOString() } } : p.badges
  const next: Progress = {
    ...p,
    xp: p.xp + boss.xp_bonus_on_victory,
    bosses: { ...p.bosses, [bossId]: { defeatedAt: now.toISOString() } },
    badges,
    clearedSkills,
    review,
  }
  return { progress: next, defeated: true, xpBonus: boss.xp_bonus_on_victory }
}

/** Retreat from a boss fight (used only when config.bossAttemptLimit is set): resets boss challenges. */
export function retreatFromBoss(p: Progress, boss: Boss): Progress {
  const attempts = { ...p.attempts }
  const completed = { ...p.completed }
  for (const c of boss.challenges) {
    delete attempts[c.id]
    delete completed[c.id]
  }
  return { ...p, attempts, completed }
}

export function bossWrongAttempts(p: Progress, boss: Boss): number {
  return boss.challenges.reduce((s, c) => s + attemptState(p, c.id).wrongAttempts + (p.completed[c.id]?.wrongAttempts ?? 0), 0)
}

// ---------- Unlocks ----------

export function isChapterUnlocked(content: ContentBundle, p: Progress, chapterId: string): boolean {
  const idx = content.chapters.findIndex((c) => c.id === chapterId)
  if (idx <= 0) return idx === 0
  return !!p.bosses[content.chapters[idx - 1].boss_id]
}

export function isQuestUnlocked(content: ContentBundle, p: Progress, questId: string): boolean {
  const q = content.quests[questId]
  if (!q) return false
  const ch = content.chapters.find((c) => c.id === q.chapter_id)
  if (!ch || !isChapterUnlocked(content, p, ch.id)) return false
  const i = ch.quest_ids.indexOf(questId)
  return i <= 0 || !!p.quests[ch.quest_ids[i - 1]]
}

export function isBossUnlocked(content: ContentBundle, p: Progress, bossId: string): boolean {
  const boss = content.bosses[bossId]
  if (!boss) return false
  const ch = content.chapters.find((c) => c.id === boss.chapter_id)
  return !!ch && isChapterUnlocked(content, p, ch.id) && ch.quest_ids.every((q) => p.quests[q])
}

export function isSideQuestAvailable(content: ContentBundle, p: Progress, sq: SideQuest): boolean {
  const ch = content.chapters.find((c) => c.id === sq.available_after_chapter)
  return !!ch && !!p.bosses[ch.boss_id]
}

export function isArenaUnlocked(content: ContentBundle, p: Progress, arenaId: string): boolean {
  const a = content.arenas[arenaId]
  const ch = a && content.chapters.find((c) => c.id === a.unlock_after_chapter)
  return !!ch && !!p.bosses[ch.boss_id]
}

export function chapterState(content: ContentBundle, p: Progress, chapterId: string): NodeState {
  const ch = content.chapters.find((c) => c.id === chapterId)
  if (!ch) return 'sealed'
  if (p.bosses[ch.boss_id]) return 'cleared'
  return isChapterUnlocked(content, p, chapterId) ? 'current' : 'sealed'
}

export function questState(content: ContentBundle, p: Progress, questId: string): NodeState {
  if (p.quests[questId]) return 'cleared'
  return isQuestUnlocked(content, p, questId) ? 'current' : 'sealed'
}

/** Where "Continue" should take the player. */
export function nextUp(
  content: ContentBundle,
  p: Progress,
): { kind: 'quest' | 'boss'; id: string; chapterId: string } | { kind: 'done' } {
  for (const ch of content.chapters) {
    if (p.bosses[ch.boss_id]) continue
    for (const q of ch.quest_ids) if (!p.quests[q]) return { kind: 'quest', id: q, chapterId: ch.id }
    return { kind: 'boss', id: ch.boss_id, chapterId: ch.id }
  }
  return { kind: 'done' }
}

// ---------- Arena ----------

/**
 * Finish an arena run. `xpEarned` is the XP each challenge paid during this run.
 * If the run finished inside the time limit, each solved challenge earns time_bonus_pct extra.
 */
export function finishArenaRun(
  p: Progress,
  arena: Arena,
  xpEarned: Record<string, number>,
  seconds: number,
): { progress: Progress; timeBonus: number } {
  const solved = Object.keys(xpEarned).length
  const inTime = seconds <= arena.time_limit_seconds
  const timeBonus = inTime
    ? Object.values(xpEarned).reduce((s, x) => s + Math.round((x * (arena.time_bonus_pct ?? 0)) / 100), 0)
    : 0
  const prev = p.arenas[arena.id] ?? { bestSolved: 0, bestSeconds: null, runs: 0 }
  const better = solved > prev.bestSolved || (solved === prev.bestSolved && (prev.bestSeconds === null || seconds < prev.bestSeconds))
  return {
    timeBonus,
    progress: {
      ...p,
      xp: p.xp + timeBonus,
      arenas: {
        ...p.arenas,
        [arena.id]: {
          runs: prev.runs + 1,
          bestSolved: better ? solved : prev.bestSolved,
          bestSeconds: better ? seconds : prev.bestSeconds,
        },
      },
    },
  }
}

/** Arena runs are replayable: clear in-flight state for a fresh run. */
export function startArenaRun(p: Progress, arena: Arena): Progress {
  const attempts = { ...p.attempts }
  for (const c of arena.challenges) delete attempts[c.id]
  return { ...p, attempts }
}

// ---------- Daily bounties ----------

function hashString(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Challenges eligible for bounties: bounty files + quest/side-quest challenges whose skills are all cleared. */
export function bountyPool(content: ContentBundle, p: Progress): Challenge[] {
  const cleared = (ch: Challenge) => ch.skills.length > 0 && ch.skills.every((s) => p.clearedSkills[s])
  return Object.values(content.challenges).filter((ch) => {
    const home = content.challengeHome[ch.id]
    if (home?.kind === 'boss' || home?.kind === 'arena') return false
    return cleared(ch)
  })
}

/** Skills whose review is due today or earlier. */
export function dueSkills(p: Progress, today: string): string[] {
  return Object.entries(p.review)
    .filter(([s, r]) => p.clearedSkills[s] && r.due <= today)
    .map(([s]) => s)
}

/** Weight: overdue skills and skills with more slips come back more often. */
function weight(p: Progress, ch: Challenge, due: Set<string>, today: string): number {
  return ch.skills.reduce((w, s) => {
    if (!due.has(s)) return w
    const st = p.skillStats[s]
    const overdue = Math.max(0, dayDiff(p.review[s].due, today))
    return w + 1 + overdue + (st ? st.wrong + st.hints * 0.5 + st.reveals * 2 : 0)
  }, 0)
}

/**
 * Ensure today's bounties exist: up to config.bountiesPerDay challenges covering skills
 * that are due for review (spaced 1/3/7/14/30 days). Stable for the day.
 */
export function ensureBounties(content: ContentBundle, p: Progress, now = new Date()): Progress {
  const today = localDay(now)
  if (p.bounties?.date === today) return p
  const due = new Set(dueSkills(p, today))
  const candidates = bountyPool(content, p).filter((c) => c.skills.some((s) => due.has(s)))
  const rand = mulberry32(hashString(today))
  const picked: string[] = []
  const covered = new Set<string>()
  while (picked.length < config.bountiesPerDay && candidates.length) {
    // Prefer challenges that cover due skills not yet covered today.
    const weights = candidates.map((c) => weight(p, c, due, today) * (c.skills.some((s) => due.has(s) && !covered.has(s)) ? 4 : 1))
    const total = weights.reduce((a, b) => a + b, 0)
    let r = rand() * total
    let i = 0
    while (i < candidates.length - 1 && r >= weights[i]) r -= weights[i++]
    picked.push(candidates[i].id)
    candidates[i].skills.forEach((s) => covered.add(s))
    candidates.splice(i, 1)
  }
  // Fresh hint/attempt counts for today's bounties.
  const attempts = { ...p.attempts }
  for (const id of picked) if (p.completed[id]) delete attempts[id]
  return { ...p, attempts, bounties: { date: today, challengeIds: picked, completed: [] } }
}
