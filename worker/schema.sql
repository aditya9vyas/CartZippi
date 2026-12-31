CREATE TABLE IF NOT EXISTS searches (requested INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS by_time ON searches(requested);
