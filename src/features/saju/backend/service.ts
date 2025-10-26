import type { SupabaseClient } from '@supabase/supabase-js';
import type { AppLogger } from '@/backend/hono/context';
import type { AnalysisDetailResponse } from './schema';

export class SajuService {
  constructor(
    private supabase: SupabaseClient,
    private logger: AppLogger
  ) {}

  async getUserWithLock(clerkId: string) {
    const { data, error } = await this.supabase
      .from('users')
      .select('id, clerk_id, tier, test_count')
      .eq('clerk_id', clerkId)
      .single();

    if (error || !data) {
      this.logger.error('User not found', { clerkId, error });
      throw new Error('User not found');
    }

    return data;
  }

  async saveAnalysisAndDecrementCredit(input: {
    userId: string;
    name: string;
    birthDate: string;
    birthTime: string | null;
    isTimeUnknown: boolean;
    gender: string;
    result: string;
    model: string;
  }) {
    const { data: analysis, error: insertError } = await this.supabase
      .from('analyses')
      .insert({
        user_id: input.userId,
        name: input.name,
        birth_date: input.birthDate,
        birth_time: input.birthTime,
        is_time_unknown: input.isTimeUnknown,
        gender: input.gender,
        result: input.result,
        model: input.model,
      })
      .select('id')
      .single();

    if (insertError || !analysis) {
      this.logger.error('Failed to save analysis', { insertError, userId: input.userId });
      throw new Error('Failed to save analysis');
    }

    const { data: currentUser, error: getUserError } = await this.supabase
      .from('users')
      .select('test_count')
      .eq('id', input.userId)
      .single();

    if (getUserError || !currentUser) {
      this.logger.error('Failed to get user for credit decrement', { getUserError });
      await this.supabase.from('analyses').delete().eq('id', analysis.id);
      throw new Error('Failed to get user');
    }

    const { error: updateError } = await this.supabase
      .from('users')
      .update({ test_count: currentUser.test_count - 1 })
      .eq('id', input.userId);

    if (updateError) {
      this.logger.error('Failed to decrement credits, rolling back', { updateError, analysisId: analysis.id });

      await this.supabase
        .from('analyses')
        .delete()
        .eq('id', analysis.id);

      throw new Error('Failed to decrement credits');
    }

    return analysis;
  }

  async getAnalysisById(
    analysisId: string,
    clerkId: string
  ): Promise<AnalysisDetailResponse | null> {
    const { data, error } = await this.supabase
      .from('analyses')
      .select(`
        id,
        name,
        birth_date,
        birth_time,
        is_time_unknown,
        gender,
        result,
        model,
        created_at,
        users!inner (
          clerk_id
        )
      `)
      .eq('id', analysisId)
      .single();

    if (error || !data) {
      this.logger.info('Analysis not found', { analysisId, error });
      return null;
    }

    const users = data.users as any;
    if (!users || users.clerk_id !== clerkId) {
      this.logger.warn('Unauthorized access attempt', { analysisId, clerkId });
      return null;
    }

    return {
      id: data.id,
      name: data.name,
      birthDate: data.birth_date,
      birthTime: data.birth_time,
      isTimeUnknown: data.is_time_unknown,
      gender: data.gender as 'male' | 'female',
      result: data.result,
      model: (data.model || 'gemini-2.5-flash') as 'gemini-2.5-flash' | 'gemini-2.5-pro',
      createdAt: data.created_at,
    };
  }
}
