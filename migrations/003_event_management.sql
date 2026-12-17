CREATE TABLE clubs (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
);
INSERT INTO clubs (id, name) VALUES (1, 'Informatics Club');

ALTER TABLE events ADD COLUMN club_id INTEGER REFERENCES clubs(id);
ALTER TABLE events ADD COLUMN organizer_id INTEGER REFERENCES users(id);
ALTER TABLE events ADD COLUMN location TEXT;
UPDATE events SET club_id = 1;
