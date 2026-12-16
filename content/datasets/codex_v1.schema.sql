-- The Abyssal Codex: the oldest pages of the Archives. "Today" in the realm is 2042-06-15.
CREATE TABLE guild_ranks (
  member_id   INTEGER PRIMARY KEY,
  name        TEXT NOT NULL,
  title       TEXT NOT NULL,
  reports_to  INTEGER REFERENCES guild_ranks (member_id)
);

CREATE TABLE tunnels (
  from_chamber  TEXT NOT NULL,
  to_chamber    TEXT NOT NULL,
  distance      INTEGER NOT NULL,
  PRIMARY KEY (from_chamber, to_chamber)
);

CREATE TABLE offerings (
  offering_day  DATE NOT NULL,
  shrine        TEXT NOT NULL,
  amount        INTEGER NOT NULL,
  PRIMARY KEY (offering_day, shrine)
);

CREATE TABLE quarterly_tithes (
  shrine  TEXT PRIMARY KEY,
  q1      INTEGER NOT NULL,
  q2      INTEGER NOT NULL,
  q3      INTEGER NOT NULL,
  q4      INTEGER NOT NULL
);

CREATE TABLE scroll_registry (
  scroll_id  INTEGER PRIMARY KEY,
  title      TEXT NOT NULL,
  author     TEXT,
  copied_on  TEXT NOT NULL,
  pages      TEXT,
  condition  TEXT
);
