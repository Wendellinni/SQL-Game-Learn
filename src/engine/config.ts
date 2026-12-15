// Engine switches for rules that are still open. Change a value here, nothing else.

export const config = {
  /** XP awarded after "Show answer": 'min' gives the challenge's xp.min, 'zero' gives 0. */
  revealAward: 'zero' as 'min' | 'zero',
  /** Wrong attempts allowed per boss fight before the player must retreat and retry. null = no limit. */
  bossAttemptLimit: null as number | null,
  /** Run style checks listed on a challenge (warnings only, never a failure). Off: a correct result is enough. */
  styleChecksEnabled: false,
  /** XP bonus for finishing a quest. */
  questCompletionBonus: 50,
  /** Bounties pay this share of a challenge's normal XP. */
  bountyXpShare: 0.5,
  /** Spaced review intervals per skill, in days. A wrong attempt, hint or reveal resets to the first. */
  reviewIntervalsDays: [1, 3, 7, 14, 30],
  /** Daily bounties per day. */
  bountiesPerDay: 3,
  /** Seconds before a running query is stopped. */
  queryTimeoutSeconds: 8,
  /** Max rows returned to the UI from one statement (grading uses all rows). */
  displayRowLimit: 1000,
}

/** Total XP needed to reach a level: 30 × L² (level 1 starts at 0). */
export function xpForLevel(level: number): number {
  return level <= 1 ? 0 : 30 * level * level
}

export function levelForXp(xp: number): { level: number; intoLevel: number; levelSize: number } {
  let level = 1
  while (level < 30 && xp >= xpForLevel(level + 1)) level++
  const base = xpForLevel(level)
  const nextAt = level >= 30 ? base : xpForLevel(level + 1)
  return { level, intoLevel: xp - base, levelSize: nextAt - base }
}

const TITLES: [number, string][] = [
  [30, 'Archmage'],
  [25, 'Magister'],
  [20, 'Loremaster'],
  [15, 'Spellwright'],
  [10, 'Adept'],
  [5, 'Initiate of the Athenaeum'],
  [1, 'Apprentice'],
]

export function titleForLevel(level: number): string {
  return TITLES.find(([min]) => level >= min)![1]
}
