import { Hono } from 'hono';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { streamText } from 'ai';
import { withClerkAuth, requireAuth } from '@/backend/middleware/clerk';
import { createAnalysisSchema, saveAnalysisSchema } from './schema';
import { SajuService } from './service';
import { ErrorCodes } from './error';
import type { AppEnv } from '@/backend/hono/context';

export const registerSajuRoutes = (app: Hono<AppEnv>) => {
  app.use('/api/saju/*', withClerkAuth(), requireAuth());

  // AI 스트리밍 전용 API (저장 없음)
  app.post('/api/saju/stream', async (c) => {
    try {
      const body = await c.req.json();
      const { prompt }: { prompt: string } = body;

      if (!prompt) {
        return c.json(
          {
            error: {
              code: ErrorCodes.VALIDATION_ERROR,
              message: 'prompt가 필요합니다.',
            }
          },
          400
        );
      }

      const userId = c.get('userId')!;
      const supabase = c.get('supabase');
      const logger = c.get('logger');
      const config = c.get('config');

      const sajuService = new SajuService(supabase, logger);
      const user = await sajuService.getUserWithLock(userId);

      if (user.test_count === 0) {
        return c.json(
          {
            error: {
              code: ErrorCodes.NO_CREDITS,
              message: '잔여 검사 횟수가 부족합니다.'
            }
          },
          403
        );
      }

      const modelName = user.tier === 'pro'
        ? 'gemini-2.5-pro'
        : 'gemini-2.5-flash';

      const systemPrompt = `당신은 사주와 명리학에 정통한 최고의 전문가입니다.
사용자의 생년월일 정보를 바탕으로, 전통 명리학 이론에 근거하여 사주를 분석해야 합니다.

분석 원칙:
1. 항상 긍정적이고 희망적인 관점에서 서술합니다
2. 사용자가 자신의 삶을 더 나은 방향으로 이끌 수 있도록 조언합니다
3. 명확하고 이해하기 쉬운 문체로 작성합니다
4. 구체적인 근거와 함께 설명합니다

응답 구조:
- 전체 운세 개요
- 사주 팔자 분석
- 오행 균형 분석
- 성격 및 재능
- 연도별 운세
- 조언 및 권고사항`;

      const google = createGoogleGenerativeAI({
        apiKey: config.gemini.apiKey,
      });

      logger.info('Starting AI streaming', { userId: user.id, modelName });

      const result = streamText({
        model: google(modelName),
        system: systemPrompt,
        prompt,
        temperature: 0.7,
        maxOutputTokens: 2000,
      });

      return result.toTextStreamResponse();

    } catch (error) {
      const logger = c.get('logger');
      logger.error('Saju streaming error', { error });

      return c.json(
        {
          error: {
            code: ErrorCodes.ANALYSIS_FAILED,
            message: '사주 분석 스트리밍 중 오류가 발생했습니다.'
          }
        },
        500
      );
    }
  });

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
