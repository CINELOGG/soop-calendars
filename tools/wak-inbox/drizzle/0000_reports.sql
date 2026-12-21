CREATE TABLE reports (
  handle TEXT PRIMARY KEY,
  receipt_hash TEXT NOT NULL UNIQUE,
  received INTEGER NOT NULL,
  kind TEXT NOT NULL,
  details TEXT NOT NULL,
  description TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX reports_by_time ON reports(received);
--> statement-breakpoint
CREATE TABLE limits_by_hour (bucket TEXT PRIMARY KEY, started INTEGER NOT NULL, hits INTEGER NOT NULL);
