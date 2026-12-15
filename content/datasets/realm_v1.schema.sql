-- The Realm: the Archives' connected tables
CREATE TABLE guilds (
  guild_id       INTEGER PRIMARY KEY,
  name           TEXT NOT NULL,
  hall_region    TEXT NOT NULL,
  founded_year   INTEGER NOT NULL,
  treasury_gold  INTEGER NOT NULL
);

CREATE TABLE heroes (
  hero_id    INTEGER PRIMARY KEY,
  name       TEXT NOT NULL,
  class      TEXT NOT NULL,
  race       TEXT NOT NULL,
  level      INTEGER NOT NULL,
  guild_id   INTEGER REFERENCES guilds (guild_id),
  mentor_id  INTEGER REFERENCES heroes (hero_id)
);

CREATE TABLE items (
  item_id     INTEGER PRIMARY KEY,
  name        TEXT NOT NULL,
  category    TEXT NOT NULL,
  rarity      TEXT NOT NULL,
  base_value  INTEGER NOT NULL
);

CREATE TABLE inventory (
  hero_id      INTEGER NOT NULL REFERENCES heroes (hero_id),
  item_id      INTEGER NOT NULL REFERENCES items (item_id),
  quantity     INTEGER NOT NULL,
  acquired_on  DATE NOT NULL,
  PRIMARY KEY (hero_id, item_id)
);

CREATE TABLE monsters (
  monster_id    INTEGER PRIMARY KEY,
  name          TEXT NOT NULL,
  kind          TEXT NOT NULL,
  threat_level  INTEGER NOT NULL
);

CREATE TABLE dungeons (
  dungeon_id  INTEGER PRIMARY KEY,
  name        TEXT NOT NULL,
  region      TEXT NOT NULL,
  depth       INTEGER NOT NULL
);

CREATE TABLE encounters (
  encounter_id  INTEGER PRIMARY KEY,
  hero_id       INTEGER NOT NULL REFERENCES heroes (hero_id),
  monster_id    INTEGER NOT NULL REFERENCES monsters (monster_id),
  dungeon_id    INTEGER NOT NULL REFERENCES dungeons (dungeon_id),
  fought_on     DATE NOT NULL,
  damage_dealt  INTEGER NOT NULL,
  outcome       TEXT NOT NULL
);

CREATE TABLE bounties (
  monster_name  TEXT PRIMARY KEY,
  bounty_gold   INTEGER NOT NULL
);
