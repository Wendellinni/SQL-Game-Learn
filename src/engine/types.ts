// Shared types for the Grimoire of Queries engine.
// Content types mirror /mnt/project-files/curriculum/quest-format.md (v0.3).

// ---------- Content ----------

export interface DialogueLine {
  speaker: string
  text: string
}

/** Story fields are either Markdown narration or a dialogue array. */
export type Story = string | DialogueLine[]

export interface Character {
  id: string
  name: string
  portrait?: string
}

export interface Dataset {
  id: string
  title: string
  description?: string
  /** Resolved SQL (the loader inlines schema_file / seed_file). */
  schema_sql: string
  seed_sql: string
  tables_shown: string[]
}

export interface LessonExample {
  sql: string
  dataset_id: string
  runnable?: boolean
  caption?: string
}

export interface LessonStep {
  kind: 'lesson'
  id: string
  title: string
  body: string
  excel_bridge?: string
  examples?: LessonExample[]
}

export interface Hint {
  text: string
  xp_cost: number
}

export interface CheckOptions {
  order_matters: boolean
  column_names_matter: boolean
  column_order_matters: boolean
  numeric_tolerance: number
  verify_sql: string | null
}

export interface FeedbackRule {
  match: string
  message: string
}

export interface Challenge {
  kind: 'challenge'
  id: string
  title: string
  story?: Story
  task: string
  dataset_id: string
  setup_sql: string | null
  starter_sql?: string
  skills: string[]
  difficulty?: number
  mode: 'query' | 'mutation'
  /** Resolved SQL (the loader inlines solution_file). */
  solution_sql: string
  check: CheckOptions
  hints: Hint[]
  reveal?: { explanation: string; xp_cost: 'all' | number }
  xp: { base: number; wrong_attempt_penalty: number; min: number }
  style_checks?: string[]
  feedback?: FeedbackRule[]
  /** Boss challenges only. */
  damage?: number
  /** Bounty files only. */
  bounty?: boolean
}

export type Step = LessonStep | Challenge

export interface Quest {
  id: string
  chapter_id: string
  title: string
  order: number
  estimated_minutes?: number
  skills_taught: string[]
  intro_story?: Story
  outro_story?: Story
  steps: Step[]
}

export interface SideQuest extends Quest {
  available_after_chapter: string
  review_skills: string[]
}

export interface Badge {
  id: string
  name: string
  description: string
}

export interface Boss {
  id: string
  chapter_id: string
  title: string
  intro_story?: Story
  victory_story?: Story
  defeat_story?: Story
  hints_allowed: boolean
  pass_rule: { must_solve: 'all' | number }
  challenges: Challenge[]
  boss_hp: number
  xp_bonus_on_victory: number
  badge?: Badge
}

export interface Chapter {
  id: string
  title: string
  topic_line?: string
  order: number
  intro_story?: Story
  outro_story?: Story
  skills: string[]
  quest_ids: string[]
  boss_id: string
  dataset_ids: string[]
}

export interface Arena {
  id: string
  title: string
  story?: Story
  unlock_after_chapter: string
  time_limit_seconds: number
  tier?: 'bronze' | 'silver' | 'gold' | string
  /** Extra XP (percent) on each solved challenge if the set finishes inside the time limit. */
  time_bonus_pct?: number
  hints_allowed: false
  challenges: Challenge[]
}

export interface WorldChapterRef {
  id: string
  title?: string
  map_position?: { x: number; y: number }
  side_quests_after?: string[]
}

export interface World {
  chapters: WorldChapterRef[]
}

export interface Skill {
  id: string
  name: string
  chapter_id: string
}

/** Everything the game needs, resolved and indexed. */
export interface ContentBundle {
  world: World
  chapters: Chapter[] // in play order
  quests: Record<string, Quest>
  bosses: Record<string, Boss>
  sideQuests: Record<string, SideQuest>
  bounties: Record<string, Challenge>
  arenas: Record<string, Arena>
  datasets: Record<string, Dataset>
  characters: Record<string, Character>
  skills: Record<string, Skill>
  /** Every challenge in the game by id (quests, bosses, side quests, bounties). */
  challenges: Record<string, Challenge>
  /** Where each challenge lives. */
  challengeHome: Record<string, { kind: 'quest' | 'boss' | 'side_quest' | 'bounty' | 'arena'; parentId: string | null }>
}

// ---------- SQL execution ----------

export interface ResultSet {
  columns: string[]
  /** Postgres type OIDs per column. */
  columnTypes: number[]
  rows: unknown[][]
}

export interface StatementResult {
  command: string
  affectedRows: number
  /** Present when the statement returned columns. */
  resultSet: ResultSet | null
}

export interface SqlError {
  message: string
  /** 1-based character position in the player's SQL, when Postgres reports one. */
  position?: number
}

export interface RunOutput {
  /** Last statement's result (what gets graded), or null if it errored / nothing ran. */
  last: StatementResult | null
  /** All statements' results, in order. */
  all: StatementResult[]
  error: SqlError | null
  /** Result of an extra SQL run after the player's SQL (mutation verify_sql). */
  after: ResultSet | null
  ms: number
}

// ---------- Grading ----------

export interface CheckResult {
  pass: boolean
  /** Plain-English reasons, best first. Empty when pass. */
  reasons: string[]
}

export interface GradeResult {
  correct: boolean
  /** What to show in the results panel: the player's output. */
  output: RunOutput
  /** Messages to show when wrong (generic diff + matched feedback rules). */
  messages: string[]
  /** XP awarded if this attempt completed the challenge (0 otherwise). */
  xpAwarded: number
}

// ---------- Progress ----------

export interface ChallengeAttemptState {
  hintsUsed: number
  wrongAttempts: number
  revealed: boolean
}

export interface ChallengeCompletion {
  xp: number
  hintsUsed: number
  wrongAttempts: number
  revealed: boolean
  completedAt: string // ISO
}

export interface SkillStats {
  attempts: number
  wrong: number
  hints: number
  reveals: number
}

export interface BountyDay {
  date: string // YYYY-MM-DD, local
  challengeIds: string[]
  completed: string[]
}

export interface Progress {
  version: 1
  xp: number
  /** Challenges in flight (hints/wrong counted so far). */
  attempts: Record<string, ChallengeAttemptState>
  /** Challenges solved, first time only (keyed by challenge id). */
  completed: Record<string, ChallengeCompletion>
  /** Bounty completions keyed by `${date}:${challengeId}` so old challenges can be re-solved as bounties. */
  bountyCompleted: Record<string, ChallengeCompletion>
  /** Lesson steps the player has seen. */
  lessonsSeen: Record<string, string>
  quests: Record<string, { completedAt: string }>
  bosses: Record<string, { defeatedAt: string }>
  badges: Record<string, { earnedAt: string }>
  /** Skills cleared (a chapter's skills are cleared when its boss is beaten). */
  clearedSkills: Record<string, string>
  /** Spaced review per cleared skill: index into config.reviewIntervalsDays and next due day. */
  review: Record<string, { step: number; due: string }>
  skillStats: Record<string, SkillStats>
  bounties: BountyDay | null
  /** Arena runs: best result per arena set. */
  arenas: Record<string, { bestSolved: number; bestSeconds: number | null; runs: number }>
  streak: { current: number; best: number; lastDay: string | null }
  /** Last place the player was, for "Continue". */
  lastLocation: { kind: 'quest' | 'boss' | 'side_quest'; id: string; stepIndex: number } | null
}

export type NodeState = 'cleared' | 'current' | 'sealed'
