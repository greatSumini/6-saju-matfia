'use client';

import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@clerk/nextjs';
import type { GetAnalysesResponse } from '../lib/dto';

interface UseAnalysesOptions {
  search?: string;
  limit?: number;
  offset?: number;
}

export function useAnalyses(options: UseAnalysesOptions = {}) {
  const { getToken } = useAuth();

  return useQuery<GetAnalysesResponse>({
    queryKey: ['analyses', options],
    queryFn: async () => {
      const token = await getToken();
      const params = new URLSearchParams();

      if (options.search) params.set('search', options.search);
      if (options.limit) params.set('limit', String(options.limit));
      if (options.offset) params.set('offset', String(options.offset));

      const response = await fetch(`/api/dashboard/analyses?${params.toString()}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error('분석 목록 조회에 실패했습니다.');
      }

      return response.json();
    },
    staleTime: 60 * 1000,
  });
}
