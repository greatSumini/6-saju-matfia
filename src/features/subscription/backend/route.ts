import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import type { AppEnv } from '@/backend/hono/context';
import { withClerkAuth, requireAuth } from '@/backend/middleware/clerk';
import { respond } from '@/backend/http/response';
import {
  getSubscriptionStatus,
  cancelSubscription,
  resumeSubscription,
  confirmSubscription,
  confirmBillingService,
} from './service';
import { confirmSubscriptionRequestSchema, ConfirmBillingSchema } from './schema';
import { success, failure } from '@/backend/http/response';

export const registerSubscriptionRoutes = (app: Hono<AppEnv>) => {
  // Clerk 인증 미들웨어 적용
  app.use('/api/subscription/*', withClerkAuth(), requireAuth());

  /**
   * GET /api/subscription/status
   * 구독 상태 조회
   */
  app.get('/api/subscription/status', async (c) => {
    const userId = c.get('userId')!;
    const supabase = c.get('supabase');

    const result = await getSubscriptionStatus(supabase, userId);
    return respond(c, result);
  });

  /**
   * POST /api/subscription/cancel
   * 구독 취소
   */
  app.post('/api/subscription/cancel', async (c) => {
    const userId = c.get('userId')!;
    const supabase = c.get('supabase');

    const result = await cancelSubscription(supabase, userId);
    return respond(c, result);
  });

  /**
   * POST /api/subscription/resume
   * 구독 재개
   */
  app.post('/api/subscription/resume', async (c) => {
    const userId = c.get('userId')!;
    const supabase = c.get('supabase');

    const result = await resumeSubscription(supabase, userId);
    return respond(c, result);
  });

  /**
   * POST /api/subscription/confirm
   * 빌링키 발급 + 첫 결제 + Pro 활성화 (계획 문서용)
   */
  app.post(
    '/api/subscription/confirm',
    zValidator('json', ConfirmBillingSchema),
    async (c) => {
      const userId = c.get('userId')!;
      const { authKey, customerKey } = c.req.valid('json');
      const supabase = c.get('supabase');
      const logger = c.get('logger');

      try {
        const result = await confirmBillingService(
          supabase,
          logger,
          userId,
          authKey,
          customerKey
        );

        return c.json(success(result), 200);
      } catch (error: any) {
        logger.error('빌링키 발급 실패:', error);
        return c.json(failure(error.code || 'BILLING_FAILED', error.message), 500);
      }
    }
  );
};
