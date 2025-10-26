'use client';

import { Button } from '@/components/ui/button';
import type { SubscriptionTier, SubscriptionStatus } from '../lib/dto';

interface SubscriptionActionButtonsProps {
  tier: SubscriptionTier;
  status?: SubscriptionStatus;
  onUpgrade: () => void;
  onCancel: () => void;
  onResume: () => void;
  isLoading?: boolean;
}

export function SubscriptionActionButtons({
  tier,
  status,
  onUpgrade,
  onCancel,
  onResume,
  isLoading = false,
}: SubscriptionActionButtonsProps) {
  // Free tier: 업그레이드 버튼
  if (tier === 'free') {
    return (
      <Button onClick={onUpgrade} disabled={isLoading} className="w-full">
        Pro로 업그레이드
      </Button>
    );
  }

  // Pro tier: 상태에 따라 다른 버튼 표시
  if (tier === 'pro') {
    if (status === 'active') {
      return (
        <Button variant="outline" onClick={onCancel} disabled={isLoading} className="w-full">
          구독 취소
        </Button>
      );
    }

    if (status === 'cancelled') {
      return (
        <Button onClick={onResume} disabled={isLoading} className="w-full">
          구독 재개
        </Button>
      );
    }

    if (status === 'inactive' || status === 'payment_failed') {
      return (
        <Button onClick={onUpgrade} disabled={isLoading} className="w-full">
          다시 구독하기
        </Button>
      );
    }
  }

  return null;
}
