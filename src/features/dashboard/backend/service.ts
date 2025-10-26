import type { SupabaseClient } from '@supabase/supabase-js';
import type { HandlerResult } from '@/backend/http/response';
import { success, failure } from '@/backend/http/response';
import { ErrorCodes } from '@/backend/http/error-codes';
import type { GetAnalysesQuery, GetAnalysesResponse } from './schema';

export async function getAnalysesByClerkId(
  supabase: SupabaseClient,
  clerkId: string,
  query: GetAnalysesQuery,
): Promise<HandlerResult<GetAnalysesResponse, string>> {
  try {
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id, tier')
      .eq('clerk_id', clerkId)
      .single();

    if (userError || !user) {
      return failure(404, ErrorCodes.NOT_FOUND, '사용자를 찾을 수 없습니다.');
    }

    const userId = user.id;
    const model: 'gemini-2.5-flash' | 'gemini-2.5-pro' = user.tier === 'pro' ? 'gemini-2.5-pro' : 'gemini-2.5-flash';

    const countQuery = supabase
      .from('analyses')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId);

    if (query.search) {
      countQuery.ilike('name', `%${query.search}%`);
    }

    const { count, error: countError } = await countQuery;

    if (countError) {
      return failure(500, ErrorCodes.INTERNAL_ERROR, '분석 개수 조회 중 오류가 발생했습니다.');
    }

    const total = count || 0;

    const analysesQuery = supabase
      .from('analyses')
      .select('id, name, birth_date, birth_time, gender, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .range(query.offset, query.offset + query.limit - 1);

    if (query.search) {
      analysesQuery.ilike('name', `%${query.search}%`);
    }

    const { data: analyses, error: analysesError } = await analysesQuery;

    if (analysesError) {
      return failure(500, ErrorCodes.INTERNAL_ERROR, '분석 목록 조회 중 오류가 발생했습니다.');
    }

    const analysesWithModel = (analyses || []).map(analysis => ({
      id: analysis.id,
      name: analysis.name,
      birthDate: analysis.birth_date,
      birthTime: analysis.birth_time,
      gender: analysis.gender,
      createdAt: analysis.created_at,
      model,
    }));

    return success({
      analyses: analysesWithModel,
      total,
      hasMore: query.offset + query.limit < total,
    });
  } catch (error) {
    return failure(500, ErrorCodes.INTERNAL_ERROR, '예상치 못한 오류가 발생했습니다.');
  }
}
