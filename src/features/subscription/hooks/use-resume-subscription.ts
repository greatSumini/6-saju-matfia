'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useApiClient } from '@/lib/remote/api-client';
import type { ResumeSubscriptionResponse } from '../lib/dto';

export function useResumeSubscription() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();

  return useMutation<ResumeSubscriptionResponse>({
    mutationFn: async () => {
      const response = await apiClient.post('/api/subscription/resume');
      return response.data;
    },
    onSuccess: (data) => {
      // 구독 상태 쿼리 무효화
      queryClient.invalidateQueries({ queryKey: ['subscription', 'status'] });
    },
    onError: (error: any) => {
      console.error('구독 재개 실패:', error);
    },
  });
}
