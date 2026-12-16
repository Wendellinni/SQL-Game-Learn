-- The Forge of Foundations: the smithy's working ledgers. "Today" in the realm is 2042-06-15.
CREATE TABLE smiths (
  smith_id   INTEGER PRIMARY KEY,
  name       TEXT NOT NULL,
  specialty  TEXT NOT NULL,
  hired_on   DATE NOT NULL,
  active     BOOLEAN NOT NULL
);

CREATE TABLE price_list (
  item_name   TEXT PRIMARY KEY,
  unit_price  NUMERIC(8,2) NOT NULL,
  metal       TEXT NOT NULL
);

CREATE TABLE forge_orders (
  order_id    INTEGER PRIMARY KEY,
  hero_name   TEXT NOT NULL,
  item_name   TEXT NOT NULL,
  quantity    INTEGER NOT NULL,
  unit_price  NUMERIC(8,2) NOT NULL,
  status      TEXT NOT NULL,
  ordered_on  DATE NOT NULL,
  smith_id    INTEGER REFERENCES smiths (smith_id)
);

CREATE TABLE new_prices (
  item_name  TEXT PRIMARY KEY,
  new_price  NUMERIC(8,2) NOT NULL
);

CREATE TABLE order_archive (
  order_id      INTEGER PRIMARY KEY,
  hero_name     TEXT NOT NULL,
  item_name     TEXT NOT NULL,
  total         NUMERIC(10,2) NOT NULL,
  archived_on   DATE NOT NULL
);
