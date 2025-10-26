import { z } from 'zod';

export const createAnalysisSchema = z.object({
  name: z.string().min(1, '이름을 입력해주세요').max(100, '이름은 100자 이내로 입력해주세요'),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '올바른 날짜 형식이 아닙니다 (YYYY-MM-DD)'),
  birthTime: z.string().regex(/^\d{2}:\d{2}$/, '올바른 시간 형식이 아닙니다 (HH:MM)').nullable(),
  isTimeUnknown: z.boolean(),
  gender: z.enum(['male', 'female'], { errorMap: () => ({ message: '성별을 선택해주세요' }) }),
});

export type CreateAnalysisInput = z.infer<typeof createAnalysisSchema>;

// 분석 결과 저장 스키마
export const saveAnalysisSchema = z.object({
  name: z.string().min(1, '이름을 입력해주세요').max(100, '이름은 100자 이내로 입력해주세요'),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '올바른 날짜 형식이 아닙니다 (YYYY-MM-DD)'),
  birthTime: z.string().regex(/^\d{2}:\d{2}$/, '올바른 시간 형식이 아닙니다 (HH:MM)').nullable(),
  isTimeUnknown: z.boolean(),
  gender: z.enum(['male', 'female'], { errorMap: () => ({ message: '성별을 선택해주세요' }) }),
  result: z.string().min(1, '분석 결과가 필요합니다'),
});

export type SaveAnalysisInput = z.infer<typeof saveAnalysisSchema>;

export const analysisResponseSchema = z.object({
  analysisId: z.string().uuid(),
});

export type AnalysisResponse = z.infer<typeof analysisResponseSchema>;

export const analysisDetailResponseSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  birthDate: z.string(),
  birthTime: z.string().nullable(),
  isTimeUnknown: z.boolean(),
  gender: z.enum(['male', 'female']),
  result: z.string(),
  model: z.enum(['gemini-2.5-flash', 'gemini-2.5-pro']),
  createdAt: z.string(),
});

export type AnalysisDetailResponse = z.infer<typeof analysisDetailResponseSchema>;
