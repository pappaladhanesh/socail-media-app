CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE users (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  username      VARCHAR(30)  NOT NULL UNIQUE,
  email         VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255),
  full_name     VARCHAR(100) NOT NULL,
  bio           TEXT,
  avatar_url    TEXT,
  cover_url     TEXT,
  is_verified   BOOLEAN DEFAULT FALSE,
  is_private    BOOLEAN DEFAULT FALSE,
  google_id     VARCHAR(255) UNIQUE,
  verify_token  VARCHAR(255),
  reset_token   VARCHAR(255),
  reset_expires TIMESTAMPTZ,
  last_seen     TIMESTAMPTZ DEFAULT NOW(),
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_users_email    ON users(email);
CREATE INDEX idx_users_username ON users(username);
CREATE INDEX idx_users_google   ON users(google_id) WHERE google_id IS NOT NULL;

CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER users_updated_at
  BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION update_updated_at();
