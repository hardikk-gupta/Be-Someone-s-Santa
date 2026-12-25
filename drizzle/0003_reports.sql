CREATE TABLE IF NOT EXISTS ornament_reports (
 id TEXT PRIMARY KEY,
 ornament_id TEXT NOT NULL,
 reason TEXT NOT NULL,
 created_at INTEGER NOT NULL
);
