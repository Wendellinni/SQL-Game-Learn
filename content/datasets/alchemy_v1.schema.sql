-- The Alchemist's Workshop stores
CREATE TABLE reagents (
  reagent_id    INTEGER PRIMARY KEY,
  name          TEXT NOT NULL,
  rune_code     TEXT NOT NULL,
  origin        TEXT NOT NULL,
  price_copper  INTEGER NOT NULL,
  weight_g      INTEGER NOT NULL,
  potency       NUMERIC(4,2) NOT NULL,
  stock         INTEGER NOT NULL,
  notes         TEXT
);

CREATE TABLE potions (
  potion_id     INTEGER PRIMARY KEY,
  label         TEXT NOT NULL,
  effect        TEXT NOT NULL,
  strength      INTEGER NOT NULL,
  duration_min  INTEGER,
  price_text    TEXT NOT NULL,
  batch_code    TEXT NOT NULL,
  brewer        TEXT
);
