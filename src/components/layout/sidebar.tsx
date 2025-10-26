'use client';

import { useUser } from '@clerk/nextjs';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';

async function getSubscriptionStatus() {
  const response = await fetch('/api/subscription/status');
  if (!response.ok) return null;
  return response.json();
}

export function Sidebar() {
  const { user } = useUser();
  const { data: subscription } = useQuery({
    queryKey: ['subscription'],
    queryFn: getSubscriptionStatus,
  });

  return (
    <aside className="w-64 border-r bg-gray-50 p-6">
      <nav className="space-y-2">
        <Link href="/dashboard" className="block px-4 py-2 rounded hover:bg-gray-100">
          대시보드
        </Link>
        <Link href="/saju/new" className="block px-4 py-2 rounded hover:bg-gray-100">
          새 검사
        </Link>
      </nav>

      <div className="mt-8 p-4 bg-white rounded border">
        <p className="text-sm text-gray-600">{user?.emailAddresses[0]?.emailAddress}</p>
        <p className="mt-2 font-medium">
          잔여 검사: {subscription?.testCount || 0}회
        </p>
        <p className="text-sm text-gray-600">
          {subscription?.tier === 'pro' ? 'Pro 플랜' : 'Free 플랜'}
        </p>
        {subscription?.nextBillingDate && (
          <p className="text-xs text-gray-500 mt-1">
            다음 결제: {new Date(subscription.nextBillingDate).toLocaleDateString()}
          </p>
        )}
      </div>
    </aside>
  );
}
