-- The Hall of Echoes: chronicles kept day by day. "Today" in the realm is 2042-06-15.
CREATE TABLE hall_visits (
  visit_id    INTEGER PRIMARY KEY,
  hero_name   TEXT NOT NULL,
  visit_date  DATE NOT NULL,
  UNIQUE (hero_name, visit_date)
);

CREATE TABLE ley_readings (
  reading_day  DATE NOT NULL,
  ley_line     TEXT NOT NULL,
  mana         INTEGER NOT NULL,
  PRIMARY KEY (reading_day, ley_line)
);
