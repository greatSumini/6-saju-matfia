import { z } from 'zod';

export const GetAnalysesQuerySchema = z.object({
  search: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export type GetAnalysesQuery = z.infer<typeof GetAnalysesQuerySchema>;

export const AnalysisItemSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  birthDate: z.string(),
  birthTime: z.string().nullable(),
  gender: z.enum(['male', 'female']),
  createdAt: z.string(),
  model: z.enum(['gemini-2.5-flash', 'gemini-2.5-pro']),
});

export type AnalysisItem = z.infer<typeof AnalysisItemSchema>;

export const GetAnalysesResponseSchema = z.object({
  analyses: z.array(AnalysisItemSchema),
  total: z.number().int().min(0),
  hasMore: z.boolean(),
});

export type GetAnalysesResponse = z.infer<typeof GetAnalysesResponseSchema>;
