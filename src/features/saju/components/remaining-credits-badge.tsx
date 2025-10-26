'use client';

import { Badge } from '@/components/ui/badge';

interface RemainingCreditsBadgeProps {
  count: number;
  maxCount: number;
  tier: 'free' | 'pro';
}

export function RemainingCreditsBadge({ count, maxCount, tier }: RemainingCreditsBadgeProps) {
  const variant = count === 0 ? 'destructive' : count <= 2 ? 'secondary' : 'default';

  return (
    <div className="inline-flex items-center gap-2">
      <Badge variant={variant}>
        잔여 검사: {count}/{maxCount}회
      </Badge>
      <Badge variant="outline">
        {tier === 'pro' ? 'Pro 플랜' : 'Free 플랜'}
      </Badge>
    </div>
  );
}
