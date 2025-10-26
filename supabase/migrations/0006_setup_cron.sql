-- Enable extensions
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Cron function
-- Note: CRON_SECRET을 Supabase Dashboard > Project Settings > Database > Secrets에서 설정하세요
CREATE OR REPLACE FUNCTION process_subscription_payments()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  cron_secret text;
BEGIN
  -- Get secret from environment variable
  cron_secret := current_setting('app.settings.cron_secret', true);

  -- If secret is not set, use vault as fallback (requires proper vault permissions)
  IF cron_secret IS NULL THEN
    SELECT decrypted_secret INTO cron_secret
    FROM vault.decrypted_secrets
    WHERE name = 'cron_secret'
    LIMIT 1;
  END IF;

  PERFORM net.http_post(
    url := 'https://saju-matfia.vercel.app/api/subscription/process',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'X-Cron-Secret', COALESCE(cron_secret, '')
    ),
    body := jsonb_build_object('date', CURRENT_DATE::text)
  );
END;
$$;

COMMENT ON FUNCTION process_subscription_payments() IS '정기 결제 처리 Cron Job';

-- Schedule: 매일 02:00 (KST)
-- Note: Replace cron schedule if needed
SELECT cron.schedule(
  'process-subscription-payments',
  '0 2 * * *',
  'SELECT process_subscription_payments();'
);

COMMENT ON EXTENSION pg_cron IS '정기 결제 자동 처리용 Cron 스케줄러';
