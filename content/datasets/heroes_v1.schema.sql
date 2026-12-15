-- The Hall of Heroes roster
CREATE TABLE heroes (
  hero_id           INTEGER PRIMARY KEY,
  name              TEXT NOT NULL,
  class             TEXT NOT NULL,
  race              TEXT NOT NULL,
  level             INTEGER NOT NULL,
  guild             TEXT,
  home_region       TEXT NOT NULL,
  mentor            TEXT,
  title             TEXT,
  hp                INTEGER NOT NULL,
  quests_completed  INTEGER NOT NULL
);
