CREATE TABLE IF NOT EXISTS stats_owner (slot INTEGER PRIMARY KEY CHECK(slot=1), public_key TEXT NOT NULL CHECK(length(public_key)=88));
