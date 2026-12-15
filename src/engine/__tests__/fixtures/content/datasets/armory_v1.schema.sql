CREATE TABLE adventurers (
  adventurer_id INT PRIMARY KEY,
  name TEXT NOT NULL,
  class TEXT NOT NULL,
  level INT NOT NULL
);

CREATE TABLE weapons (
  weapon_id INT PRIMARY KEY,
  name TEXT NOT NULL,
  weapon_type TEXT NOT NULL,
  damage INT NOT NULL,
  rarity TEXT NOT NULL,
  gold_value NUMERIC(10,2) NOT NULL,
  weight_kg NUMERIC(5,2) NOT NULL,
  owner_id INT REFERENCES adventurers(adventurer_id)
);
