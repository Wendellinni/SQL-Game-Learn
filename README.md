# Grimoire of Queries (SQL-Game-Learn)

A fantasy RPG that teaches SQL. You're an apprentice mage exploring ancient archives; every
spell is a real PostgreSQL query, run in your browser.

Live: https://wendellinni.github.io/SQL-Game-Learn/ (after GitHub Pages is enabled, see below)

## Run it locally

```bash
npm install
npm run dev        # http://localhost:5173/SQL-Game-Learn/
npm test           # engine tests (runs real Postgres via PGlite)
npm run lint:content
npm run build
```

## How it fits together

| Folder | What lives there | Owner |
|---|---|---|
| `content/` | Chapters, quests, bosses, bounties, arena, datasets (JSON + .sql) | content thread |
| `src/engine/` | No React. Postgres runner, answer checker, XP/progress rules, content loader, linter | engine thread |
| `src/state/` | React hooks over the engine: `useGame`, `useChallenge`, `useSandbox` | engine thread |
| `src/components/`, `src/screens/` | UI | design thread (engine ships a working baseline) |
| `src/styles/theme.css` | Design tokens | design thread |

### Engine at a glance

- **SQL**: [PGlite](https://pglite.dev) runs real PostgreSQL (WebAssembly) in a web worker.
  Every graded attempt runs inside its own transaction that is rolled back, so each attempt
  starts from fresh data. Runaway queries are stopped after 8 seconds.
- **Checking answers** (`src/engine/checker.ts`): the solution and the player's SQL run on
  identical data and the result sets are compared. Aliases don't matter unless the task says
  so, row order only matters when `order_matters` is set, numbers compare with a tolerance and
  NULL equals NULL. Mutation challenges compare the tables afterwards via `verify_sql`.
  Wrong answers get plain-English reasons ("It should return 3 rows; yours returned 5").
- **Progress** (`src/engine/progress.ts`): pure functions. XP = base − hints − wrong attempts
  (never below min; 0 after "Show answer"). Quests unlock in order, the boss unlocks after all
  quests, beating the boss unlocks the next chapter, clears its skills and awards its badge.
  Daily bounties review cleared skills on a 1/3/7/14/30-day schedule at half XP.
  Arena runs are timed, with a time bonus for finishing inside the limit.
- **Saving**: progress lives in `localStorage`; Badges screen has export/import of a save file.
- **Open rules** live in `src/engine/config.ts` as switches.

## Deploying

`.github/workflows/deploy.yml` tests, builds and deploys `main` to GitHub Pages. One-time setup:
repo **Settings → Pages → Source: GitHub Actions**.
