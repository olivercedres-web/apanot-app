-- Esquema de la base de datos D1 de APANOT.
DROP TABLE IF EXISTS requests;
DROP TABLE IF EXISTS animals;

CREATE TABLE animals (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  name           TEXT    NOT NULL,
  species        TEXT    NOT NULL CHECK (species IN ('dog', 'cat')),
  sex            TEXT    NOT NULL CHECK (sex IN ('male', 'female')),
  size           TEXT    NOT NULL CHECK (size IN ('small', 'medium', 'large')),
  age_group      TEXT    NOT NULL CHECK (age_group IN ('puppy', 'adult', 'senior')),
  age_text       TEXT    NOT NULL DEFAULT '',
  description    TEXT    NOT NULL DEFAULT '',
  good_with_dogs INTEGER,             -- 1 sí, 0 no, NULL no se sabe
  good_with_cats INTEGER,
  good_with_kids INTEGER,
  status         TEXT    NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'reserved', 'adopted')),
  urgent         INTEGER NOT NULL DEFAULT 0,
  photo_key      TEXT,
  arrived_at     TEXT,
  created_at     TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at     TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_animals_status  ON animals (status);
CREATE INDEX idx_animals_species ON animals (species);

CREATE TABLE requests (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  animal_id  INTEGER REFERENCES animals (id) ON DELETE SET NULL,
  type       TEXT    NOT NULL CHECK (type IN ('adoption', 'sponsorship', 'volunteer')),
  name       TEXT    NOT NULL,
  email      TEXT    NOT NULL,
  phone      TEXT    NOT NULL DEFAULT '',
  message    TEXT    NOT NULL DEFAULT '',
  data       TEXT    NOT NULL DEFAULT '{}', -- respuestas del cuestionario en JSON
  status     TEXT    NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'approved', 'rejected')),
  created_at TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_requests_status ON requests (status);
