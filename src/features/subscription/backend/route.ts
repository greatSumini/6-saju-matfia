import { Hono } from 'hono';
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
import { ConfirmBillingSchema } from './schema';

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
  app.post('/api/subscription/confirm', async (c) => {
    const userId = c.get('userId')!;
    const supabase = c.get('supabase');
    const logger = c.get('logger');

    try {
      const body = await c.req.json();
      const parseResult = ConfirmBillingSchema.safeParse(body);

      if (!parseResult.success) {
        return c.json(
          {
            error: {
              code: 'INVALID_REQUEST',
              message: '요청 데이터가 유효하지 않습니다.',
              details: parseResult.error.issues,
            },
          },
          400
        );
      }

      const { authKey, customerKey } = parseResult.data;

      const result = await confirmBillingService(
        supabase,
        logger,
        userId,
        authKey,
        customerKey
      );

      return c.json(result, 200);
    } catch (error: any) {
      logger.error('빌링키 발급 실패:', error);
      return c.json(
        {
          error: {
            code: error.code || 'BILLING_FAILED',
            message: error.message || '빌링키 발급에 실패했습니다.',
          },
        },
        500
      );
    }
  });
};
