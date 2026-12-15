-- The Royal Armory Ledgers
CREATE TABLE weapons (
  weapon_id    INTEGER PRIMARY KEY,
  name         TEXT NOT NULL,
  weapon_type  TEXT NOT NULL,
  element      TEXT,
  damage       INTEGER NOT NULL,
  crit_chance  NUMERIC(4,1) NOT NULL,
  rarity       TEXT NOT NULL,
  weight_kg    NUMERIC(5,2) NOT NULL,
  gold_value   INTEGER NOT NULL,
  level_req    INTEGER NOT NULL,
  forged_by    TEXT NOT NULL
);

CREATE TABLE armor (
  armor_id     INTEGER PRIMARY KEY,
  name         TEXT NOT NULL,
  slot         TEXT NOT NULL,
  defense      INTEGER NOT NULL,
  rarity       TEXT NOT NULL,
  weight_kg    NUMERIC(5,2) NOT NULL,
  gold_value   INTEGER NOT NULL
);

CREATE TABLE enchantments (
  enchant_id   INTEGER PRIMARY KEY,
  name         TEXT NOT NULL,
  school       TEXT NOT NULL,
  power        INTEGER NOT NULL,
  mana_cost    INTEGER NOT NULL
);
