'use client';

import { SubscriptionInfoCard } from '@/features/subscription/components/subscription-info-card';
import { PricingComparison } from '@/features/subscription/components/pricing-comparison';

export default function SubscriptionPage() {
  return (
    <div className="container mx-auto py-8 max-w-5xl">
      <h1 className="text-3xl font-bold mb-6">구독 관리</h1>

      <div className="space-y-8">
        <SubscriptionInfoCard />

        <div>
          <h2 className="text-2xl font-semibold mb-4">요금제 비교</h2>
          <PricingComparison />
        </div>
      </div>
    </div>
  );
}
