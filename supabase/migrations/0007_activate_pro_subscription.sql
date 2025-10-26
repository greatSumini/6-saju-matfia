-- Pro 구독 활성화 함수 (트랜잭션 보장)
CREATE OR REPLACE FUNCTION activate_pro_subscription(
  p_user_id UUID,
  p_billing_key TEXT
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- 1. 구독 상태를 active로 변경
  UPDATE subscriptions
  SET status = 'active',
      last_billing_date = NOW(),
      updated_at = NOW()
  WHERE billing_key = p_billing_key;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Subscription not found';
  END IF;

  -- 2. 사용자 tier를 pro로 변경, 검사 횟수 10회 부여
  UPDATE users
  SET tier = 'pro',
      test_count = 10,
      updated_at = NOW()
  WHERE id = p_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'User not found';
  END IF;
END;
$$;

COMMENT ON FUNCTION activate_pro_subscription IS 'Pro 구독 활성화 (트랜잭션)';
