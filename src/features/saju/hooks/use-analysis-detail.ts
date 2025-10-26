'use client';

import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@clerk/nextjs';
import { apiClient } from '@/lib/remote/api-client';
import type { AnalysisDetailResponse } from '../lib/dto';

export function useAnalysisDetail(analysisId: string) {
  const { getToken } = useAuth();

  return useQuery<AnalysisDetailResponse>({
    queryKey: ['analysis', analysisId],
    queryFn: async () => {
      const token = await getToken();
      const response = await apiClient.get(`/api/saju/analyses/${analysisId}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      return response.data;
    },
    enabled: !!analysisId,
    staleTime: 5 * 60 * 1000, // 5분
    retry: 1,
  });
}
