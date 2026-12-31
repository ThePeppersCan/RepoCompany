-- Additive D1 migration. No account, profile or friendship data is rewritten.
CREATE TABLE IF NOT EXISTS dashboard_friend_cards (
 user_id TEXT PRIMARY KEY NOT NULL,
 colour TEXT NOT NULL CHECK(colour GLOB '#[0-9A-F][0-9A-F][0-9A-F][0-9A-F][0-9A-F][0-9A-F]'),
 flow TEXT NOT NULL CHECK(flow IN ('crest','loop','drift','braid'))
);
