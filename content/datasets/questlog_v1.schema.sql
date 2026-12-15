-- The Chronomancer's ledgers. "Today" in the realm is 2042-06-15.
CREATE TABLE quest_log (
  entry_id      INTEGER PRIMARY KEY,
  hero_name     TEXT NOT NULL,
  quest_name    TEXT NOT NULL,
  quest_type    TEXT NOT NULL,
  accepted_at   TIMESTAMP NOT NULL,
  completed_at  TIMESTAMP,
  reward_xp     INTEGER NOT NULL,
  outcome       TEXT NOT NULL
);

CREATE TABLE hero_records (
  hero_name       TEXT PRIMARY KEY,
  born_on         DATE NOT NULL,
  joined_hall_on  DATE NOT NULL
);

CREATE TABLE festivals (
  festival_id    INTEGER PRIMARY KEY,
  name           TEXT NOT NULL,
  festival_date  DATE NOT NULL,
  region         TEXT NOT NULL
);
