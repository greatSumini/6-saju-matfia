-- Create users table
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clerk_id TEXT UNIQUE NOT NULL,
  email TEXT NOT NULL,
  tier TEXT NOT NULL DEFAULT 'free',
  test_count INTEGER NOT NULL DEFAULT 3,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

COMMENT ON TABLE users IS '사용자 정보 및 구독 상태';
COMMENT ON COLUMN users.clerk_id IS 'Clerk 사용자 ID';
COMMENT ON COLUMN users.tier IS '구독 tier (free/pro)';
COMMENT ON COLUMN users.test_count IS '잔여 검사 횟수';

-- Indexes
CREATE INDEX IF NOT EXISTS idx_users_clerk_id ON users(clerk_id);
CREATE INDEX IF NOT EXISTS idx_users_tier ON users(tier);

-- Trigger
CREATE TRIGGER update_users_updated_at
BEFORE UPDATE ON users
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();

-- Disable RLS
ALTER TABLE users DISABLE ROW LEVEL SECURITY;
