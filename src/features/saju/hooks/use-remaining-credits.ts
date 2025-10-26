'use client';

import { useQuery } from '@tanstack/react-query';
import { useApiClient } from '@/lib/remote/api-client';

interface SubscriptionStatus {
  tier: 'free' | 'pro';
  testCount: number;
  maxTestCount: number;
}

export function useRemainingCredits() {
  const apiClient = useApiClient();

  return useQuery<SubscriptionStatus>({
    queryKey: ['subscription', 'status'],
    queryFn: async () => {
      const response = await apiClient.get('/api/subscription/status');
      return response.data;
    },
    staleTime: 30 * 1000,
    refetchOnWindowFocus: true,
  });
}
