-- The Counting House: market sales across the realm (January to June 2042)
CREATE TABLE market_sales (
  sale_id       INTEGER PRIMARY KEY,
  sold_at       TIMESTAMP NOT NULL,
  merchant      TEXT NOT NULL,
  region        TEXT NOT NULL,
  item_name     TEXT NOT NULL,
  category      TEXT NOT NULL,
  quantity      INTEGER NOT NULL,
  unit_price    NUMERIC(8,2) NOT NULL,
  buyer_guild   TEXT,
  discount_pct  INTEGER
);
