-- Add model column to analyses table
ALTER TABLE analyses ADD COLUMN IF NOT EXISTS model TEXT NOT NULL DEFAULT 'gemini-2.5-flash';

COMMENT ON COLUMN analyses.model IS '사용된 AI 모델';
