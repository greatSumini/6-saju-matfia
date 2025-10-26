import { z } from 'zod';

export const sajuAnalysisFormSchema = z.object({
  name: z.string()
    .min(1, '이름을 입력해주세요')
    .max(100, '이름은 100자 이내로 입력해주세요'),

  birthDate: z.string()
    .min(1, '생년월일을 선택해주세요')
    .refine((date) => {
      const selectedDate = new Date(date);
      const today = new Date();
      return selectedDate < today;
    }, '생년월일은 과거 날짜여야 합니다'),

  birthTime: z.string()
    .regex(/^\d{2}:\d{2}$/, '올바른 시간 형식이 아닙니다')
    .optional(),

  isTimeUnknown: z.boolean().default(false),

  gender: z.enum(['male', 'female'], {
    errorMap: () => ({ message: '성별을 선택해주세요' })
  }),
}).refine((data) => {
  if (!data.isTimeUnknown && !data.birthTime) {
    return false;
  }
  return true;
}, {
  message: '출생시간을 입력하거나 "모름"을 체크해주세요',
  path: ['birthTime'],
});

export type SajuAnalysisFormData = z.infer<typeof sajuAnalysisFormSchema>;

export {
  type CreateAnalysisInput,
  type AnalysisResponse,
  analysisDetailResponseSchema,
  type AnalysisDetailResponse,
} from '../backend/schema';
