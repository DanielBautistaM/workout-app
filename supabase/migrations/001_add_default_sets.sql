-- Add default_sets column (default 2 for all exercises)
ALTER TABLE exercises ADD COLUMN IF NOT EXISTS default_sets INT NOT NULL DEFAULT 2;

-- Override to 3 sets for specific exercises
UPDATE exercises SET default_sets = 3 WHERE name IN (
  'Peck Deck',
  'Remo con barra en Multipower',
  'Face Pull en polea',
  'Elevación de talones en prensa a 45°',
  'Hip Thrust con barra',
  'Extensión de cuádriceps en máquina',
  'Elevación lateral en polea',
  'Remo unilateral en máquina',
  'Pájaros en polea alta unilateral'
);
