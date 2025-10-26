'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useApiClient } from '@/lib/remote/api-client';
import type { CancelSubscriptionResponse } from '../lib/dto';

export function useCancelSubscription() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();

  return useMutation<CancelSubscriptionResponse>({
    mutationFn: async () => {
      const response = await apiClient.post('/api/subscription/cancel');
      return response.data;
    },
    onSuccess: (data) => {
      // 구독 상태 쿼리 무효화
      queryClient.invalidateQueries({ queryKey: ['subscription', 'status'] });
    },
    onError: (error: any) => {
      // 에러는 컴포넌트에서 처리
      console.error('구독 취소 실패:', error);
    },
  });
}
