import type { Hono } from 'hono';
import { withClerkAuth, requireAuth } from '@/backend/middleware/clerk';
import { getSupabase, type AppEnv } from '@/backend/hono/context';
import { respond } from '@/backend/http/response';
import { GetAnalysesQuerySchema } from './schema';
import { getAnalysesByClerkId } from './service';

export const registerDashboardRoutes = (app: Hono<AppEnv>) => {
  app.use('/api/dashboard/*', withClerkAuth(), requireAuth());

  app.get('/api/dashboard/analyses', async (c) => {
    const userId = c.get('userId');
    const supabase = getSupabase(c);

    const parsedQuery = GetAnalysesQuerySchema.safeParse({
      search: c.req.query('search'),
      limit: c.req.query('limit'),
      offset: c.req.query('offset'),
    });

    if (!parsedQuery.success) {
      return c.json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: '유효하지 않은 쿼리 파라미터입니다.',
            details: parsedQuery.error.format(),
          },
        },
        400,
      );
    }

    const result = await getAnalysesByClerkId(supabase, userId!, parsedQuery.data);
    return respond(c, result);
  });
};
