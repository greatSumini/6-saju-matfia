-- Create analyses table
CREATE TABLE IF NOT EXISTS analyses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  birth_date DATE NOT NULL,
  birth_time TIME,
  is_time_unknown BOOLEAN DEFAULT FALSE,
  gender TEXT NOT NULL,
  result TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

COMMENT ON TABLE analyses IS '사주 검사 정보 및 분석 결과';
COMMENT ON COLUMN analyses.name IS '검사 대상자 이름';
COMMENT ON COLUMN analyses.result IS 'AI 생성 분석 결과';

-- Indexes
CREATE INDEX IF NOT EXISTS idx_analyses_user_id ON analyses(user_id);
CREATE INDEX IF NOT EXISTS idx_analyses_name ON analyses(name);
CREATE INDEX IF NOT EXISTS idx_analyses_user_created
ON analyses(user_id, created_at DESC);

-- Disable RLS
ALTER TABLE analyses DISABLE ROW LEVEL SECURITY;
