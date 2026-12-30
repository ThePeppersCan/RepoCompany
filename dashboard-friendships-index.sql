-- Apply once to existing dashboard databases. New installs include this in
-- dashboard-social-schema.sql. The primary key already covers player_a first.
CREATE INDEX IF NOT EXISTS idx_friend_reverse ON dashboard_friendships(player_b,player_a);
