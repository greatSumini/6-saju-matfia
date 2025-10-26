-- Create subscriptions table
CREATE TABLE IF NOT EXISTS subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  billing_key TEXT NOT NULL,
  customer_key TEXT NOT NULL,
  card_number TEXT,
  card_company TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  next_billing_date TIMESTAMP WITH TIME ZONE NOT NULL,
  last_billing_date TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

COMMENT ON TABLE subscriptions IS 'Pro 구독 정보';
COMMENT ON COLUMN subscriptions.billing_key IS '토스페이먼츠 빌링키';
COMMENT ON COLUMN subscriptions.status IS '구독 상태 (active/cancelled/inactive/payment_failed)';
COMMENT ON COLUMN subscriptions.next_billing_date IS '다음 결제일';

-- Indexes
CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id ON subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_billing_date
ON subscriptions(next_billing_date) WHERE status = 'active';

-- Trigger
CREATE TRIGGER update_subscriptions_updated_at
BEFORE UPDATE ON subscriptions
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();

-- Disable RLS
ALTER TABLE subscriptions DISABLE ROW LEVEL SECURITY;
