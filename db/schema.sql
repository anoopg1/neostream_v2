CREATE TABLE IF NOT EXISTS sessions (
  id SERIAL PRIMARY KEY,
  started_at TIMESTAMPTZ DEFAULT NOW(),
  ended_at TIMESTAMPTZ,
  peak_viewers INT DEFAULT 0,
  total_messages INT DEFAULT 0
);

CREATE TABLE IF NOT EXISTS viewers (
  twitch_id TEXT PRIMARY KEY,
  username TEXT NOT NULL,
  points INT DEFAULT 0,
  rank TEXT DEFAULT 'Lurker',
  broadcaster_type TEXT DEFAULT 'none',
  is_turbo BOOLEAN DEFAULT false,
  sub_tier TEXT,
  is_mod BOOLEAN DEFAULT false,
  is_vip BOOLEAN DEFAULT false,
  stream_streak INT DEFAULT 1,
  flagged BOOLEAN DEFAULT false,
  first_seen TIMESTAMPTZ DEFAULT NOW(),
  last_seen TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS session_chatters (
  session_id INT REFERENCES sessions(id) ON DELETE CASCADE,
  viewer_id TEXT REFERENCES viewers(twitch_id) ON DELETE CASCADE,
  message_count INT DEFAULT 0,
  joined_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (session_id, viewer_id)
);

CREATE TABLE IF NOT EXISTS cooldowns (
  target TEXT NOT NULL,
  type TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (target, type)
);

CREATE TABLE IF NOT EXISTS blacklist (
  channel_name TEXT PRIMARY KEY,
  added_at TIMESTAMPTZ DEFAULT NOW(),
  reason TEXT
);

CREATE TABLE IF NOT EXISTS logs (
  id SERIAL PRIMARY KEY,
  type TEXT NOT NULL,
  recipient TEXT,
  channel TEXT,
  message TEXT,
  sent_at TIMESTAMPTZ DEFAULT NOW(),
  session_id INT REFERENCES sessions(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS session_stats (
  session_id INT REFERENCES sessions(id) ON DELETE CASCADE,
  metric_key TEXT NOT NULL,
  metric_value TEXT,
  PRIMARY KEY (session_id, metric_key)
);

CREATE TABLE IF NOT EXISTS oauth_tokens (
  account_type TEXT PRIMARY KEY,
  username TEXT NOT NULL,
  access_token TEXT NOT NULL,
  refresh_token TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL
);
