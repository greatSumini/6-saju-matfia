import { Hono } from 'hono';
import { withClerkAuth, requireAuth } from '@/backend/middleware/clerk';
import { saveAnalysisSchema } from './schema';
import { SajuService } from './service';
import { ErrorCodes } from './error';
import type { AppEnv } from '@/backend/hono/context';

export const registerSajuRoutes = (app: Hono<AppEnv>) => {
  app.use('/api/saju/*', withClerkAuth(), requireAuth());

  // 분석 결과 저장 전용 API
  app.post('/api/saju/save', async (c) => {
    try {
      const body = await c.req.json();
      const parseResult = saveAnalysisSchema.safeParse(body);

      if (!parseResult.success) {
        return c.json(
          {
            error: {
              code: ErrorCodes.VALIDATION_ERROR,
              message: '입력값이 유효하지 않습니다.',
              details: parseResult.error.errors
            }
          },
          400
        );
      }

      const data = parseResult.data;
      const userId = c.get('userId')!;
      const supabase = c.get('supabase');
      const logger = c.get('logger');

      const sajuService = new SajuService(supabase, logger);
      const user = await sajuService.getUserWithLock(userId);

      // 모델명 결정
      const modelName = user.tier === 'pro'
        ? 'gemini-2.5-pro'
        : 'gemini-2.5-flash';

      logger.info('Saving analysis', {
        userId: user.id,
        textLength: data.result.length,
      });

      const analysis = await sajuService.saveAnalysisAndDecrementCredit({
        userId: user.id,
        name: data.name,
        birthDate: data.birthDate,
        birthTime: data.birthTime,
        isTimeUnknown: data.isTimeUnknown,
        gender: data.gender,
        result: data.result,
        model: modelName,
      });

      logger.info('Analysis saved successfully', {
        userId: user.id,
        analysisId: analysis.id,
      });

      return c.json({
        success: true,
        analysisId: analysis.id,
      });

    } catch (error) {
      const logger = c.get('logger');
      logger.error('Failed to save analysis', { error });

      return c.json(
        {
          error: {
            code: ErrorCodes.ANALYSIS_FAILED,
            message: '분석 결과 저장 중 오류가 발생했습니다.'
          }
        },
        500
      );
    }
  });

  app.get('/api/saju/analyses/:id', async (c) => {
    try {
      const analysisId = c.req.param('id');
      const userId = c.get('userId')!;
      const supabase = c.get('supabase');
      const logger = c.get('logger');

      const sajuService = new SajuService(supabase, logger);
      const analysis = await sajuService.getAnalysisById(analysisId, userId);

      if (!analysis) {
        return c.json(
          {
            error: {
              code: ErrorCodes.ANALYSIS_NOT_FOUND,
              message: '분석을 찾을 수 없습니다.'
            }
          },
          404
        );
      }

      return c.json(analysis);
    } catch (error) {
      const logger = c.get('logger');
      logger.error('Failed to fetch analysis', { error });

      return c.json(
        {
          error: {
            code: ErrorCodes.INTERNAL_ERROR,
            message: '분석을 조회하는 중 오류가 발생했습니다.'
          }
        },
        500
      );
    }
  });
};
