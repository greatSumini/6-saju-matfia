-- Enable extensions
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Store Cron secret in Vault
-- Note: Replace 'CHANGE-THIS-TO-SECURE-RANDOM-STRING' with actual secret from .env
INSERT INTO vault.secrets (name, secret, description)
VALUES (
  'cron_secret',
  'CHANGE-THIS-TO-SECURE-RANDOM-STRING',
  'Secret for authenticating cron jobs'
) ON CONFLICT (name) DO NOTHING;

-- Cron function
CREATE OR REPLACE FUNCTION process_subscription_payments()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  PERFORM net.http_post(
    url := 'https://your-domain.com/api/subscription/process',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'X-Cron-Secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'cron_secret')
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
