CREATE TABLE IF NOT EXISTS scores (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT    NOT NULL CHECK(length(name) BETWEEN 1 AND 24),
  score      INTEGER NOT NULL CHECK(score >= 0 AND score <= 9999999),
  level      INTEGER NOT NULL CHECK(level >= 1),
  created_at TEXT    NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_scores_score ON scores (score DESC);