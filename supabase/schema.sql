-- Schema
CREATE TABLE routines (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    order_index INT NOT NULL
);

CREATE TABLE exercises (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    routine_id UUID REFERENCES routines(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    order_index INT NOT NULL
);

CREATE TABLE workout_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    routine_id UUID REFERENCES routines(id) ON DELETE SET NULL,
    started_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    completed_at TIMESTAMP WITH TIME ZONE
);

CREATE TABLE set_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workout_log_id UUID REFERENCES workout_logs(id) ON DELETE CASCADE,
    exercise_id UUID REFERENCES exercises(id) ON DELETE CASCADE,
    set_number INT NOT NULL,
    weight NUMERIC NOT NULL,
    reps INT NOT NULL,
    is_completed BOOLEAN DEFAULT FALSE,
    notes TEXT
);

-- App is single-user, no auth: open access for anon key
ALTER TABLE routines ENABLE ROW LEVEL SECURITY;
ALTER TABLE exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE workout_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE set_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY anon_all ON routines FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY anon_all ON exercises FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY anon_all ON workout_logs FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY anon_all ON set_logs FOR ALL USING (true) WITH CHECK (true);

-- Seed
DO $$
DECLARE r1 UUID; r2 UUID; r3 UUID; r4 UUID; r5 UUID;
BEGIN
INSERT INTO routines (name, order_index) VALUES ('Día 1 - Push 1', 1) RETURNING id INTO r1;
INSERT INTO routines (name, order_index) VALUES ('Día 2 - Pull 1', 2) RETURNING id INTO r2;
INSERT INTO routines (name, order_index) VALUES ('Día 3 - Legs', 3) RETURNING id INTO r3;
INSERT INTO routines (name, order_index) VALUES ('Día 4 - Push 2', 4) RETURNING id INTO r4;
INSERT INTO routines (name, order_index) VALUES ('Día 5 - Pull 2', 5) RETURNING id INTO r5;

INSERT INTO exercises (routine_id, name, category, order_index) VALUES
(r1, 'Press de banca plano con mancuernas', 'Push', 1),
(r1, 'Elevación frontal en polea', 'Push', 2),
(r1, 'Fondos en paralelas', 'Push', 3),
(r1, 'Peck Deck', 'Push', 4),
(r1, 'Elevación lateral en polea', 'Push', 5),
(r1, 'Elevación lateral con mancuernas', 'Push', 6),
(r1, 'Press francés en banco inclinado', 'Push', 7),
(r1, 'Extensión de tríceps unilateral en polea', 'Push', 8),

(r2, 'Jalón al pecho unilateral en máquina', 'Pull', 1),
(r2, 'Remo sentado agarre neutro', 'Pull', 2),
(r2, 'Remo con barra en Multipower', 'Pull', 3),
(r2, 'Peck Deck Inverso (Pájaros)', 'Pull', 4),
(r2, 'Face Pull en polea', 'Pull', 5),
(r2, 'Remo Gironda en polea baja', 'Pull', 6),
(r2, 'Curl de bíceps con mancuernas de pie', 'Pull', 7),
(r2, 'Curl de bíceps en polea recta', 'Pull', 8),
(r2, 'Extensiones de espalda', 'Pull', 9),

(r3, 'Máquina de abductores', 'Legs', 1),
(r3, 'Sentadilla Hack', 'Legs', 2),
(r3, 'Elevación de talones en prensa a 45°', 'Legs', 3),
(r3, 'Prensa de piernas a 45°', 'Legs', 4),
(r3, 'Hip Thrust con barra', 'Legs', 5),
(r3, 'Extensión de cuádriceps en máquina', 'Legs', 6),
(r3, 'Curl femoral sentado', 'Legs', 7),
(r3, 'Crunch abdominal', 'Legs', 8),

(r4, 'Press de pecho en máquina agarre neutro', 'Push', 1),
(r4, 'Press de banca inclinado con mancuernas', 'Push', 2),
(r4, 'Fondos en máquina para tríceps', 'Push', 3),
(r4, 'Peck Deck', 'Push', 4),
(r4, 'Elevación lateral en polea', 'Push', 5),
(r4, 'Elevación lateral con mancuernas sentado', 'Push', 6),
(r4, 'Press francés acostado con barra', 'Push', 7),
(r4, 'Extensión de tríceps unilateral en polea', 'Push', 8),

(r5, 'Jalón al pecho agarre estrecho neutro', 'Pull', 1),
(r5, 'Jalón al pecho agarre prono', 'Pull', 2),
(r5, 'Remo unilateral en máquina', 'Pull', 3),
(r5, 'Remo Gironda unilateral en polea baja', 'Pull', 4),
(r5, 'Band Pull-aparts en polea', 'Pull', 5),
(r5, 'Pájaros en polea alta unilateral', 'Pull', 6),
(r5, 'Curl araña con barra Z', 'Pull', 7),
(r5, 'Curl predicador unilateral con mancuerna', 'Pull', 8);
END $$;
