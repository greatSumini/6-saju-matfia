'use client';

import { useQuery } from '@tanstack/react-query';
import { useApiClient } from '@/lib/remote/api-client';
import type { SubscriptionStatusResponse } from '../lib/dto';

export function useSubscriptionStatus() {
  const apiClient = useApiClient();

  return useQuery<SubscriptionStatusResponse>({
    queryKey: ['subscription', 'status'],
    queryFn: async () => {
      const response = await apiClient.get('/api/subscription/status');
      return response.data;
    },
    staleTime: 30 * 1000, // 30초
    gcTime: 5 * 60 * 1000, // 5분
    refetchOnWindowFocus: true,
    refetchOnMount: true,
    retry: 1,
  });
}
