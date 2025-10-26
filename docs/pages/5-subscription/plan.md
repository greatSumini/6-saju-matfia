# 구독 관리 페이지 구현 계획

**페이지**: `/subscription`
**작성일**: 2025-10-26
**버전**: 1.0

---

## 목차

1. [개요](#1-개요)
2. [파일 구조](#2-파일-구조)
3. [컴포넌트 계층 구조](#3-컴포넌트-계층-구조)
4. [Backend API 설계](#4-backend-api-설계)
5. [상태 관리 설계](#5-상태-관리-설계)
6. [UI 상태별 표시](#6-ui-상태별-표시)
7. [토스페이먼츠 SDK 연동](#7-토스페이먼츠-sdk-연동)
8. [구독 플로우 상세](#8-구독-플로우-상세)
9. [에러 처리](#9-에러-처리)
10. [구현 체크리스트](#10-구현-체크리스트)

---

## 1. 개요

### 1.1 페이지 목적

사용자가 현재 구독 상태를 확인하고, Pro 구독 시작/취소/재개 작업을 수행할 수 있는 관리 페이지입니다.

### 1.2 주요 기능

1. **현재 구독 정보 표시**: tier, 잔여 횟수, 다음 결제일, 카드 정보
2. **Pro 구독 시작**: 카드 등록 → 빌링키 발급 → 첫 결제
3. **구독 취소**: 다음 결제일까지 Pro 혜택 유지, 이후 자동 해지
4. **구독 재개**: 취소 예정 상태에서 구독 재활성화
5. **구독 해지 안내**: 결제 실패 또는 결제일 도달로 해지된 경우 재구독 유도

### 1.3 사용자 플로우

```
[구독 관리 페이지 진입]
    ↓
[현재 구독 상태 조회]
    ↓
상태별 분기:
├─ Free tier → "Pro로 업그레이드" 버튼
├─ Pro active → "구독 취소" 버튼
├─ Pro cancelled → "구독 재개" 버튼
└─ Pro inactive → "다시 구독하기" 버튼
```

### 1.4 관련 유스케이스

- **UC-003: Pro 구독 전환** (`/docs/usecases/3-subscription/spec.md`)
- **UC-005: 구독 관리** (`/docs/usecases/5-subscription-management/spec.md`)

---

## 2. 파일 구조

### 2.1 페이지 파일

```
src/app/(protected)/subscription/
├── page.tsx                      # 구독 관리 메인 페이지
├── register/
│   └── page.tsx                  # 카드 등록 페이지
├── success/
│   └── page.tsx                  # 카드 등록 성공 처리
└── fail/
    └── page.tsx                  # 카드 등록 실패 처리
```

### 2.2 컴포넌트 파일

```
src/features/subscription/
├── components/
│   ├── subscription-info-card.tsx      # 현재 구독 정보 카드
│   ├── subscription-action-buttons.tsx # 상태별 액션 버튼
│   ├── pricing-comparison.tsx          # Free vs Pro 비교 섹션
│   ├── cancel-confirm-dialog.tsx       # 구독 취소 확인 다이얼로그
│   ├── resume-confirm-dialog.tsx       # 구독 재개 확인 다이얼로그
│   └── upgrade-confirm-dialog.tsx      # Pro 업그레이드 확인 다이얼로그
├── hooks/
│   ├── use-subscription-status.ts      # 구독 상태 조회 훅
│   ├── use-cancel-subscription.ts      # 구독 취소 훅
│   ├── use-resume-subscription.ts      # 구독 재개 훅
│   └── use-toss-payments.ts            # 토스페이먼츠 SDK 훅
├── lib/
│   └── dto.ts                          # 요청/응답 타입 재노출
└── constants/
    └── subscription.ts                 # 구독 관련 상수
```

### 2.3 Backend 파일

```
src/features/subscription/backend/
├── route.ts                     # Hono 라우터 정의
├── service.ts                   # Supabase 비즈니스 로직
├── schema.ts                    # zod 스키마 정의
└── error.ts                     # 에러 코드 정의
```

---

## 3. 컴포넌트 계층 구조

### 3.1 페이지 컴포넌트

```tsx
// src/app/(protected)/subscription/page.tsx
'use client';

export default function SubscriptionPage() {
  return (
    <AuthenticatedLayout>
      <div className="container mx-auto py-8">
        <h1 className="text-3xl font-bold mb-6">구독 관리</h1>

        <SubscriptionInfoCard />
        <PricingComparison className="mt-8" />

        {/* Dialogs */}
        <UpgradeConfirmDialog />
        <CancelConfirmDialog />
        <ResumeConfirmDialog />
      </div>
    </AuthenticatedLayout>
  );
}
```

### 3.2 컴포넌트 구조도

```
SubscriptionPage
├── SubscriptionInfoCard
│   ├── 현재 구독 정보 표시
│   └── SubscriptionActionButtons
│       ├── Free: "Pro로 업그레이드"
│       ├── Pro Active: "구독 취소"
│       ├── Pro Cancelled: "구독 재개"
│       └── Pro Inactive: "다시 구독하기"
├── PricingComparison
│   ├── Free 플랜 카드
│   └── Pro 플랜 카드
└── Dialogs
    ├── UpgradeConfirmDialog (확인 다이얼로그)
    ├── CancelConfirmDialog
    └── ResumeConfirmDialog
```

### 3.3 주요 컴포넌트 Props

#### SubscriptionInfoCard

```tsx
// props 없음 (내부에서 useSubscriptionStatus 훅 사용)
interface SubscriptionInfoCardProps {}
```

#### SubscriptionActionButtons

```tsx
interface SubscriptionActionButtonsProps {
  tier: 'free' | 'pro';
  status?: 'active' | 'cancelled' | 'inactive' | 'payment_failed';
  onUpgrade: () => void;
  onCancel: () => void;
  onResume: () => void;
}
```

---

## 4. Backend API 설계

### 4.1 구독 상태 조회 API

**엔드포인트**: `GET /api/subscription/status`

**인증**: Clerk JWT (필수)

**응답 스키마**:

```typescript
// src/features/subscription/backend/schema.ts
import { z } from 'zod';

export const subscriptionStatusResponseSchema = z.object({
  tier: z.enum(['free', 'pro']),
  testCount: z.number(),
  maxTestCount: z.number(),
  subscription: z.object({
    status: z.enum(['active', 'cancelled', 'inactive', 'payment_failed']),
    billingKey: z.string(),
    nextBillingDate: z.string(),
    lastBillingDate: z.string().nullable(),
    cardNumber: z.string().nullable(),
    cardCompany: z.string().nullable(),
  }).nullable(),
});

export type SubscriptionStatusResponse = z.infer<typeof subscriptionStatusResponseSchema>;
```

**Hono 라우터**:

```typescript
// src/features/subscription/backend/route.ts
import { Hono } from 'hono';
import { withClerkAuth, requireAuth } from '@/backend/middleware/clerk';
import { getSubscriptionStatus } from './service';
import { respond } from '@/backend/http/response';

export const registerSubscriptionRoutes = (app: Hono<AppEnv>) => {
  app.use('/api/subscription/*', withClerkAuth(), requireAuth());

  app.get('/api/subscription/status', async (c) => {
    const userId = c.get('userId')!;
    const supabase = c.get('supabase');

    const result = await getSubscriptionStatus(supabase, userId);
    return respond(c, result);
  });

  // 다른 라우트들...
};
```

**서비스 로직**:

```typescript
// src/features/subscription/backend/service.ts
import { SupabaseClient } from '@supabase/supabase-js';
import { success, failure } from '@/backend/http/response';
import { ErrorCodes } from './error';

export async function getSubscriptionStatus(
  supabase: SupabaseClient,
  clerkId: string
) {
  // 1. 사용자 조회
  const { data: user, error: userError } = await supabase
    .from('users')
    .select('id, tier, test_count')
    .eq('clerk_id', clerkId)
    .single();

  if (userError || !user) {
    return failure(ErrorCodes.USER_NOT_FOUND, '사용자를 찾을 수 없습니다.', 404);
  }

  // 2. 구독 정보 조회 (Pro인 경우)
  let subscription = null;
  if (user.tier === 'pro') {
    const { data: subData } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('user_id', user.id)
      .single();

    if (subData) {
      subscription = {
        status: subData.status,
        billingKey: subData.billing_key,
        nextBillingDate: subData.next_billing_date,
        lastBillingDate: subData.last_billing_date,
        cardNumber: subData.card_number,
        cardCompany: subData.card_company,
      };
    }
  }

  return success({
    tier: user.tier,
    testCount: user.test_count,
    maxTestCount: user.tier === 'free' ? 3 : 10,
    subscription,
  });
}
```

### 4.2 구독 취소 API

**엔드포인트**: `POST /api/subscription/cancel`

**인증**: Clerk JWT (필수)

**요청 본문**: 없음

**응답 스키마**:

```typescript
export const cancelSubscriptionResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
  nextBillingDate: z.string(),
});
```

**서비스 로직**:

```typescript
export async function cancelSubscription(
  supabase: SupabaseClient,
  clerkId: string
) {
  // 1. 사용자 조회
  const { data: user, error: userError } = await supabase
    .from('users')
    .select('id')
    .eq('clerk_id', clerkId)
    .single();

  if (userError || !user) {
    return failure(ErrorCodes.USER_NOT_FOUND, '사용자를 찾을 수 없습니다.', 404);
  }

  // 2. 활성 구독 조회
  const { data: subscription, error: subError } = await supabase
    .from('subscriptions')
    .select('*')
    .eq('user_id', user.id)
    .eq('status', 'active')
    .single();

  if (subError || !subscription) {
    return failure(ErrorCodes.NO_ACTIVE_SUBSCRIPTION, '활성 구독이 없습니다.', 404);
  }

  // 3. 구독 상태를 'cancelled'로 변경
  const { error: updateError } = await supabase
    .from('subscriptions')
    .update({ status: 'cancelled', updated_at: new Date().toISOString() })
    .eq('id', subscription.id);

  if (updateError) {
    return failure(ErrorCodes.UPDATE_FAILED, '구독 취소에 실패했습니다.', 500);
  }

  const nextBillingDate = new Date(subscription.next_billing_date).toLocaleDateString('ko-KR');

  return success({
    success: true,
    message: `구독이 취소되었습니다. ${nextBillingDate}까지 이용 가능합니다.`,
    nextBillingDate: subscription.next_billing_date,
  });
}
```

### 4.3 구독 재개 API

**엔드포인트**: `POST /api/subscription/resume`

**인증**: Clerk JWT (필수)

**요청 본문**: 없음

**응답 스키마**:

```typescript
export const resumeSubscriptionResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
});
```

**서비스 로직**:

```typescript
export async function resumeSubscription(
  supabase: SupabaseClient,
  clerkId: string
) {
  // 1. 사용자 조회
  const { data: user, error: userError } = await supabase
    .from('users')
    .select('id')
    .eq('clerk_id', clerkId)
    .single();

  if (userError || !user) {
    return failure(ErrorCodes.USER_NOT_FOUND, '사용자를 찾을 수 없습니다.', 404);
  }

  // 2. 취소 예정 구독 조회
  const { data: subscription, error: subError } = await supabase
    .from('subscriptions')
    .select('*')
    .eq('user_id', user.id)
    .eq('status', 'cancelled')
    .single();

  if (subError || !subscription) {
    return failure(ErrorCodes.NO_CANCELLED_SUBSCRIPTION, '취소 예정 구독이 없습니다.', 404);
  }

  // 3. 다음 결제일 검증
  const nextBillingDate = new Date(subscription.next_billing_date);
  if (nextBillingDate < new Date()) {
    return failure(
      ErrorCodes.SUBSCRIPTION_EXPIRED,
      '구독 기간이 만료되었습니다. 카드를 다시 등록해주세요.',
      400
    );
  }

  // 4. 구독 상태를 'active'로 변경
  const { error: updateError } = await supabase
    .from('subscriptions')
    .update({ status: 'active', updated_at: new Date().toISOString() })
    .eq('id', subscription.id);

  if (updateError) {
    return failure(ErrorCodes.UPDATE_FAILED, '구독 재개에 실패했습니다.', 500);
  }

  return success({
    success: true,
    message: '구독이 재개되었습니다.',
  });
}
```

### 4.4 에러 코드 정의

```typescript
// src/features/subscription/backend/error.ts
export const ErrorCodes = {
  USER_NOT_FOUND: 'USER_NOT_FOUND',
  NO_ACTIVE_SUBSCRIPTION: 'NO_ACTIVE_SUBSCRIPTION',
  NO_CANCELLED_SUBSCRIPTION: 'NO_CANCELLED_SUBSCRIPTION',
  SUBSCRIPTION_EXPIRED: 'SUBSCRIPTION_EXPIRED',
  UPDATE_FAILED: 'UPDATE_FAILED',
  BILLING_KEY_ISSUE_FAILED: 'BILLING_KEY_ISSUE_FAILED',
  PAYMENT_FAILED: 'PAYMENT_FAILED',
} as const;
```

---

## 5. 상태 관리 설계

### 5.1 React Query 훅

#### useSubscriptionStatus

```typescript
// src/features/subscription/hooks/use-subscription-status.ts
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
    refetchOnWindowFocus: true,
  });
}
```

#### useCancelSubscription

```typescript
// src/features/subscription/hooks/use-cancel-subscription.ts
'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useApiClient } from '@/lib/remote/api-client';

export function useCancelSubscription() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const response = await apiClient.post('/api/subscription/cancel');
      return response.data;
    },
    onSuccess: () => {
      // 구독 상태 쿼리 무효화
      queryClient.invalidateQueries({ queryKey: ['subscription', 'status'] });
    },
  });
}
```

#### useResumeSubscription

```typescript
// src/features/subscription/hooks/use-resume-subscription.ts
'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useApiClient } from '@/lib/remote/api-client';

export function useResumeSubscription() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const response = await apiClient.post('/api/subscription/resume');
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['subscription', 'status'] });
    },
  });
}
```

### 5.2 로컬 상태 (Dialog)

```typescript
// Zustand 또는 useState로 Dialog 표시 상태 관리
const [isUpgradeDialogOpen, setIsUpgradeDialogOpen] = useState(false);
const [isCancelDialogOpen, setIsCancelDialogOpen] = useState(false);
const [isResumeDialogOpen, setIsResumeDialogOpen] = useState(false);
```

---

## 6. UI 상태별 표시

### 6.1 Free Tier (무료 사용자)

**표시 내용**:
- 요금제: Free
- 잔여 검사 횟수: X/3회
- 월 이용 횟수: 3회 (최초 제공, 리필 없음)
- 사용 중인 AI 모델: Gemini 2.5 Flash

**액션 버튼**:
- **"Pro로 업그레이드"** (Primary 버튼)
  - 클릭 시 확인 Dialog 표시
  - 확인 후 `/subscription/register` 페이지로 이동

### 6.2 Pro Active (활성 구독)

**표시 내용**:
- 요금제: Pro
- 잔여 검사 횟수: X/10회
- 다음 결제일: YYYY-MM-DD
- 사용 중인 AI 모델: Gemini 2.5 Pro
- 등록된 카드: 카드사명 (****1234)
- 상태 뱃지: "활성" (녹색)

**액션 버튼**:
- **"구독 취소"** (Secondary 버튼)
  - 클릭 시 확인 Dialog 표시
  - 확인 후 `POST /api/subscription/cancel` 호출
  - 성공 시 Alert "구독이 취소되었습니다. {날짜}까지 이용 가능합니다."

### 6.3 Pro Cancelled (취소 예정)

**표시 내용**:
- 요금제: Pro (취소 예정)
- 잔여 검사 횟수: X/10회
- 이용 가능 기간: YYYY-MM-DD까지
- 사용 중인 AI 모델: Gemini 2.5 Pro
- 등록된 카드: 카드사명 (****1234)
- 상태 뱃지: "취소 예정" (노란색)

**액션 버튼**:
- **"구독 재개"** (Primary 버튼)
  - 클릭 시 확인 Dialog 표시
  - 확인 후 `POST /api/subscription/resume` 호출
  - 성공 시 Alert "구독이 재개되었습니다."

### 6.4 Pro Inactive (해지됨)

**표시 내용**:
- 요금제: Free (Pro 해지됨)
- 잔여 검사 횟수: 0/0회
- 사용 중인 AI 모델: Gemini 2.5 Flash
- 상태 뱃지: "해지됨" (회색)

**액션 버튼**:
- **"다시 구독하기"** (Primary 버튼)
  - 클릭 시 `/subscription/register` 페이지로 이동

**안내 메시지**:
- Alert 또는 배너: "결제 실패로 구독이 해지되었습니다. 다시 구독하시려면 카드를 등록해주세요."

### 6.5 UI 컴포넌트 예시

```tsx
// src/features/subscription/components/subscription-info-card.tsx
'use client';

import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useSubscriptionStatus } from '../hooks/use-subscription-status';
import { SubscriptionActionButtons } from './subscription-action-buttons';

export function SubscriptionInfoCard() {
  const { data: subscription, isLoading } = useSubscriptionStatus();

  if (isLoading) {
    return <Card className="animate-pulse h-64" />;
  }

  if (!subscription) {
    return <div>구독 정보를 불러올 수 없습니다.</div>;
  }

  const { tier, testCount, maxTestCount, subscription: subData } = subscription;

  // 상태 뱃지 결정
  let statusBadge = null;
  if (tier === 'pro' && subData) {
    const statusMap = {
      active: { label: '활성', variant: 'success' },
      cancelled: { label: '취소 예정', variant: 'warning' },
      inactive: { label: '해지됨', variant: 'secondary' },
      payment_failed: { label: '결제 실패', variant: 'destructive' },
    };
    const status = statusMap[subData.status];
    statusBadge = <Badge variant={status.variant}>{status.label}</Badge>;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          현재 구독 정보
          {statusBadge}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div>
            <p className="text-sm text-gray-600">요금제</p>
            <p className="text-lg font-semibold">
              {tier === 'free' ? 'Free' : 'Pro'}
            </p>
          </div>

          <div>
            <p className="text-sm text-gray-600">잔여 검사 횟수</p>
            <p className="text-lg font-semibold">
              {testCount}/{maxTestCount}회 남음
            </p>
          </div>

          <div>
            <p className="text-sm text-gray-600">사용 중인 AI 모델</p>
            <p className="text-lg">
              {tier === 'free' ? 'Gemini 2.5 Flash' : 'Gemini 2.5 Pro'}
            </p>
          </div>

          {tier === 'pro' && subData && (
            <>
              <div>
                <p className="text-sm text-gray-600">
                  {subData.status === 'cancelled' ? '이용 가능 기간' : '다음 결제일'}
                </p>
                <p className="text-lg">
                  {new Date(subData.nextBillingDate).toLocaleDateString('ko-KR')}
                </p>
              </div>

              {subData.cardNumber && (
                <div>
                  <p className="text-sm text-gray-600">등록된 카드</p>
                  <p className="text-lg">
                    {subData.cardCompany} ({subData.cardNumber})
                  </p>
                </div>
              )}
            </>
          )}

          <SubscriptionActionButtons
            tier={tier}
            status={subData?.status}
            onUpgrade={() => {/* Dialog 표시 */}}
            onCancel={() => {/* Dialog 표시 */}}
            onResume={() => {/* Dialog 표시 */}}
          />
        </div>
      </CardContent>
    </Card>
  );
}
```

---

## 7. 토스페이먼츠 SDK 연동

### 7.1 카드 등록 페이지

**파일**: `src/app/(protected)/subscription/register/page.tsx`

```tsx
'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { loadTossPayments } from '@tosspayments/tosspayments-sdk';
import { v4 as uuidv4 } from 'uuid';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { useUser } from '@clerk/nextjs';

export default function RegisterCardPage() {
  const router = useRouter();
  const { user } = useUser();
  const [payment, setPayment] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const clientKey = process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY!;
  const customerKey = uuidv4();

  useEffect(() => {
    async function initPayment() {
      try {
        const tossPayments = await loadTossPayments(clientKey);
        const payment = tossPayments.payment({ customerKey });
        setPayment(payment);

        // customerKey를 세션 스토리지에 저장 (success 페이지에서 사용)
        sessionStorage.setItem('customerKey', customerKey);
      } catch (error) {
        console.error('토스페이먼츠 SDK 초기화 실패:', error);
      }
    }
    initPayment();
  }, [clientKey, customerKey]);

  async function handleCardRegister() {
    if (!payment) return;

    setLoading(true);
    try {
      await payment.requestBillingAuth({
        method: 'CARD',
        successUrl: `${window.location.origin}/subscription/success`,
        failUrl: `${window.location.origin}/subscription/fail`,
        customerEmail: user?.emailAddresses[0]?.emailAddress || '',
        customerName: user?.fullName || '사용자',
      });
    } catch (error: any) {
      if (error.code === 'USER_CANCEL') {
        console.log('사용자가 결제창을 닫았습니다.');
      } else {
        console.error('카드 등록 실패:', error);
        alert('카드 등록에 실패했습니다. 다시 시도해주세요.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="container mx-auto py-8 max-w-md">
      <Card>
        <CardHeader>
          <CardTitle>결제 카드 등록</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-gray-600 mb-6">
            구독 결제에 사용할 카드를 등록해주세요. 카드 정보는 안전하게 보호됩니다.
          </p>
          <div className="space-y-4">
            <Button
              onClick={handleCardRegister}
              disabled={!payment || loading}
              className="w-full"
            >
              {loading ? '처리 중...' : '카드 등록하기'}
            </Button>
            <Button
              variant="outline"
              onClick={() => router.push('/subscription')}
              className="w-full"
            >
              취소
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
```

### 7.2 카드 등록 성공 페이지

**파일**: `src/app/(protected)/subscription/success/page.tsx`

```tsx
'use client';

import { useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useApiClient } from '@/lib/remote/api-client';

export default function SuccessPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const apiClient = useApiClient();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function issueBillingKey() {
      const authKey = searchParams.get('authKey');
      const customerKey = searchParams.get('customerKey');

      if (!authKey || !customerKey) {
        setError('필수 파라미터가 누락되었습니다.');
        return;
      }

      try {
        const response = await apiClient.post('/api/subscription/confirm', {
          authKey,
          customerKey,
        });

        if (response.data.success) {
          alert('Pro 구독이 활성화되었습니다! 이제 월 10회 사주 분석을 이용하실 수 있습니다.');
          router.push('/subscription');
        }
      } catch (error: any) {
        console.error('빌링키 발급 실패:', error);
        setError(error.response?.data?.message || '카드 등록 처리 중 오류가 발생했습니다.');
        setTimeout(() => {
          router.push('/subscription/fail');
        }, 2000);
      }
    }

    issueBillingKey();
  }, [searchParams, router, apiClient]);

  if (error) {
    return (
      <div className="container mx-auto py-8 text-center">
        <p className="text-red-500">{error}</p>
        <p className="text-gray-600 mt-2">잠시 후 실패 페이지로 이동합니다...</p>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8 text-center">
      <div className="animate-spin h-8 w-8 border-4 border-blue-500 border-t-transparent rounded-full mx-auto mb-4" />
      <h1 className="text-2xl font-bold">카드 등록 처리 중...</h1>
      <p className="text-gray-600 mt-2">잠시만 기다려주세요.</p>
    </div>
  );
}
```

### 7.3 카드 등록 실패 페이지

**파일**: `src/app/(protected)/subscription/fail/page.tsx`

```tsx
'use client';

import { useSearchParams, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { AlertCircle } from 'lucide-react';

export default function FailPage() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const code = searchParams.get('code');
  const message = searchParams.get('message') || '카드 등록에 실패했습니다.';

  return (
    <div className="container mx-auto py-8 max-w-md">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-red-500">
            <AlertCircle className="h-6 w-6" />
            카드 등록 실패
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-gray-600 mb-4">{message}</p>
          {code && (
            <p className="text-sm text-gray-500 mb-6">에러 코드: {code}</p>
          )}
          <div className="space-y-4">
            <Button
              onClick={() => router.push('/subscription/register')}
              className="w-full"
            >
              다시 시도하기
            </Button>
            <Button
              variant="outline"
              onClick={() => router.push('/dashboard')}
              className="w-full"
            >
              나중에 하기
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
```

---

## 8. 구독 플로우 상세

### 8.1 Pro 구독 시작 플로우

```
1. 사용자: "Pro로 업그레이드" 클릭
   ↓
2. 확인 Dialog 표시 ("월 9,900원, 첫 결제 즉시")
   ↓
3. 확인 클릭 → /subscription/register 이동
   ↓
4. 토스 SDK 초기화 (customerKey 생성)
   ↓
5. "카드 등록하기" 클릭 → requestBillingAuth() 호출
   ↓
6. 토스 결제창 표시 → 카드 정보 입력 + 본인인증
   ↓
7. 성공 시 /subscription/success로 리다이렉트 (authKey, customerKey)
   ↓
8. POST /api/subscription/confirm 호출
   ↓
9. 백엔드: 빌링키 발급 + 첫 결제 + DB 업데이트
   ↓
10. 성공 Alert → /subscription 이동
   ↓
11. Pro 구독 정보 표시
```

### 8.2 구독 취소 플로우

```
1. "구독 취소" 클릭
   ↓
2. 확인 Dialog ("다음 결제일까지 이용 가능")
   ↓
3. 확인 클릭 → POST /api/subscription/cancel 호출
   ↓
4. 백엔드: subscriptions.status = 'cancelled'
   ↓
5. 성공 응답 → Alert "구독이 취소되었습니다. {날짜}까지 이용 가능합니다."
   ↓
6. 페이지 새로고침
   ↓
7. "취소 예정" 상태 표시, "구독 재개" 버튼 표시
```

### 8.3 구독 재개 플로우

```
1. "구독 재개" 클릭
   ↓
2. 확인 Dialog ("다음 결제일부터 정상 결제")
   ↓
3. 확인 클릭 → POST /api/subscription/resume 호출
   ↓
4. 백엔드: next_billing_date 검증 + subscriptions.status = 'active'
   ↓
5. 성공 응답 → Alert "구독이 재개되었습니다."
   ↓
6. 페이지 새로고침
   ↓
7. "활성" 상태 표시, "구독 취소" 버튼 표시
```

---

## 9. 에러 처리

### 9.1 클라이언트 에러

#### 네트워크 에러

```tsx
// React Query 에러 처리 예시
const { data, error, isError } = useSubscriptionStatus();

if (isError) {
  return (
    <Alert variant="destructive">
      <AlertCircle className="h-4 w-4" />
      <AlertTitle>에러</AlertTitle>
      <AlertDescription>
        구독 정보를 불러오는 중 오류가 발생했습니다.
        {error.message}
      </AlertDescription>
    </Alert>
  );
}
```

#### 토스페이먼츠 SDK 에러

```tsx
try {
  await payment.requestBillingAuth({...});
} catch (error: any) {
  switch (error.code) {
    case 'USER_CANCEL':
      // 사용자 취소, 아무 작업 안함
      break;
    case 'INVALID_CUSTOMER_KEY':
      alert('고객 키 형식 오류입니다. 다시 시도해주세요.');
      break;
    default:
      alert('카드 등록에 실패했습니다. 다시 시도해주세요.');
  }
}
```

### 9.2 서버 에러

#### 빌링키 발급 실패

```typescript
// src/features/subscription/backend/service.ts
try {
  const response = await fetch('https://api.tosspayments.com/v1/billing/authorizations/issue', {
    method: 'POST',
    headers: {
      'Authorization': `Basic ${encodedKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ authKey, customerKey }),
  });

  if (!response.ok) {
    const error = await response.json();

    switch (error.code) {
      case 'UNAUTHORIZED_KEY':
        return failure(ErrorCodes.BILLING_KEY_ISSUE_FAILED, 'API 키가 유효하지 않습니다.', 500);
      case 'INVALID_BILLING_AUTH':
        return failure(ErrorCodes.BILLING_KEY_ISSUE_FAILED, '빌링 인증 정보가 유효하지 않습니다.', 400);
      default:
        return failure(ErrorCodes.BILLING_KEY_ISSUE_FAILED, error.message, 500);
    }
  }

  const billingData = await response.json();
  // 계속 진행...
} catch (error: any) {
  return failure(ErrorCodes.BILLING_KEY_ISSUE_FAILED, '빌링키 발급 중 오류가 발생했습니다.', 500);
}
```

#### 첫 결제 실패

```typescript
try {
  const paymentResponse = await fetch(`https://api.tosspayments.com/v1/billing/${billingKey}`, {
    method: 'POST',
    headers: {
      'Authorization': `Basic ${encodedKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      customerKey,
      amount: 9900,
      orderId: `ORDER_${Date.now()}_${uuidv4().slice(0, 8)}`,
      orderName: 'Saju맛피아 Pro 구독',
    }),
  });

  if (!paymentResponse.ok) {
    const error = await paymentResponse.json();

    // 빌링키 삭제 (롤백)
    await deleteBillingKey(billingKey);

    // 구독 레코드 삭제
    await supabase.from('subscriptions').delete().eq('billing_key', billingKey);

    switch (error.code) {
      case 'REJECT_CARD_PAYMENT':
        return failure(ErrorCodes.PAYMENT_FAILED, '카드 승인이 거부되었습니다. 카드 한도 또는 잔액을 확인해주세요.', 400);
      case 'INVALID_CARD_EXPIRATION':
        return failure(ErrorCodes.PAYMENT_FAILED, '카드 유효기간이 만료되었습니다.', 400);
      default:
        return failure(ErrorCodes.PAYMENT_FAILED, error.message, 400);
    }
  }
} catch (error: any) {
  // 롤백 처리
  return failure(ErrorCodes.PAYMENT_FAILED, '결제 처리 중 오류가 발생했습니다.', 500);
}
```

### 9.3 에러 메시지 매핑

```typescript
// src/features/subscription/lib/error-messages.ts
export const errorMessages: Record<string, string> = {
  USER_NOT_FOUND: '사용자를 찾을 수 없습니다.',
  NO_ACTIVE_SUBSCRIPTION: '활성 구독이 없습니다.',
  NO_CANCELLED_SUBSCRIPTION: '취소 예정 구독이 없습니다.',
  SUBSCRIPTION_EXPIRED: '구독 기간이 만료되었습니다. 카드를 다시 등록해주세요.',
  UPDATE_FAILED: '처리 중 오류가 발생했습니다. 다시 시도해주세요.',
  BILLING_KEY_ISSUE_FAILED: '카드 등록에 실패했습니다. 다시 시도해주세요.',
  PAYMENT_FAILED: '결제에 실패했습니다. 카드 정보를 확인해주세요.',
};
```

---

## 10. 구현 체크리스트

### 10.1 Backend API

- [ ] `GET /api/subscription/status` 구현
  - [ ] Clerk 인증 미들웨어 적용
  - [ ] 사용자 조회 로직
  - [ ] 구독 정보 조회 (LEFT JOIN)
  - [ ] 응답 스키마 검증 (zod)
- [ ] `POST /api/subscription/cancel` 구현
  - [ ] 활성 구독 조회
  - [ ] status = 'cancelled' 업데이트
  - [ ] 에러 처리
- [ ] `POST /api/subscription/resume` 구현
  - [ ] 취소 예정 구독 조회
  - [ ] next_billing_date 검증
  - [ ] status = 'active' 업데이트
- [ ] `POST /api/subscription/confirm` 구현 (카드 등록 성공 처리)
  - [ ] 토스페이먼츠 빌링키 발급 API 호출
  - [ ] Supabase subscriptions INSERT
  - [ ] 토스페이먼츠 자동결제 승인 API 호출 (첫 결제)
  - [ ] users.tier = 'pro', test_count = 10 업데이트
  - [ ] 트랜잭션 롤백 처리
- [ ] 에러 코드 정의 (`error.ts`)
- [ ] zod 스키마 정의 (`schema.ts`)

### 10.2 Frontend 페이지

- [ ] `/subscription` 메인 페이지
  - [ ] useSubscriptionStatus 훅 사용
  - [ ] SubscriptionInfoCard 컴포넌트
  - [ ] PricingComparison 컴포넌트
  - [ ] Dialog 컴포넌트들
- [ ] `/subscription/register` 카드 등록 페이지
  - [ ] 토스페이먼츠 SDK 초기화
  - [ ] requestBillingAuth() 호출
  - [ ] customerKey 생성 및 저장
- [ ] `/subscription/success` 성공 처리 페이지
  - [ ] URL 파라미터 추출 (authKey, customerKey)
  - [ ] `/api/subscription/confirm` 호출
  - [ ] 로딩 스피너 표시
  - [ ] 성공 시 Alert 및 리다이렉트
- [ ] `/subscription/fail` 실패 처리 페이지
  - [ ] 에러 메시지 표시
  - [ ] 재시도 버튼

### 10.3 Frontend 컴포넌트

- [ ] `SubscriptionInfoCard`
  - [ ] tier별 정보 표시
  - [ ] 상태 뱃지 표시
  - [ ] 카드 정보 마스킹 표시
- [ ] `SubscriptionActionButtons`
  - [ ] Free: "Pro로 업그레이드" 버튼
  - [ ] Pro Active: "구독 취소" 버튼
  - [ ] Pro Cancelled: "구독 재개" 버튼
  - [ ] Pro Inactive: "다시 구독하기" 버튼
- [ ] `PricingComparison`
  - [ ] Free vs Pro 비교 테이블
- [ ] `UpgradeConfirmDialog`
  - [ ] 확인 메시지 ("월 9,900원, 첫 결제 즉시")
  - [ ] 확인/취소 버튼
- [ ] `CancelConfirmDialog`
  - [ ] 확인 메시지 ("다음 결제일까지 이용 가능")
  - [ ] 확인/취소 버튼
- [ ] `ResumeConfirmDialog`
  - [ ] 확인 메시지 ("다음 결제일부터 정상 결제")
  - [ ] 확인/취소 버튼

### 10.4 React Query 훅

- [ ] `useSubscriptionStatus`
  - [ ] queryKey: ['subscription', 'status']
  - [ ] staleTime: 30초
  - [ ] refetchOnWindowFocus: true
- [ ] `useCancelSubscription`
  - [ ] mutationFn: POST /api/subscription/cancel
  - [ ] onSuccess: invalidateQueries
- [ ] `useResumeSubscription`
  - [ ] mutationFn: POST /api/subscription/resume
  - [ ] onSuccess: invalidateQueries

### 10.5 shadcn-ui 컴포넌트

- [ ] `npx shadcn@latest add dialog`
- [ ] `npx shadcn@latest add alert`
- [ ] `npx shadcn@latest add badge`
- [ ] Card, Button, Input 등 (이미 설치됨)

### 10.6 토스페이먼츠 SDK

- [ ] 패키지 설치: `npm install @tosspayments/tosspayments-sdk`
- [ ] 환경 변수 설정:
  - [ ] `NEXT_PUBLIC_TOSS_CLIENT_KEY`
  - [ ] `TOSS_SECRET_KEY`
- [ ] SDK 래퍼 유틸리티 (`src/lib/tosspayments/`)
  - [ ] `client.ts`: getTossPaymentsClient()
  - [ ] `server.ts`: encodeTossSecretKey(), issueBillingKey(), chargeAutoPayment()

### 10.7 테스트

- [ ] 단위 테스트
  - [ ] Backend 서비스 로직
  - [ ] 에러 처리 시나리오
- [ ] 통합 테스트
  - [ ] Pro 구독 시작 플로우 (E2E)
  - [ ] 구독 취소 플로우
  - [ ] 구독 재개 플로우
- [ ] 엣지 케이스
  - [ ] 이미 Pro 구독자가 구독 시도
  - [ ] Free 사용자가 재개 시도
  - [ ] 결제일 지난 상태에서 재개 시도
  - [ ] 카드사 승인 거부
  - [ ] 첫 결제 실패

### 10.8 문서화

- [ ] API 엔드포인트 문서
- [ ] 컴포넌트 Props 타입 문서
- [ ] 에러 코드 정의 문서
- [ ] 구독 플로우 다이어그램

---

## 부록

### A. 상수 정의

```typescript
// src/features/subscription/constants/subscription.ts
export const SUBSCRIPTION_TIERS = {
  FREE: 'free',
  PRO: 'pro',
} as const;

export const SUBSCRIPTION_STATUS = {
  ACTIVE: 'active',
  CANCELLED: 'cancelled',
  INACTIVE: 'inactive',
  PAYMENT_FAILED: 'payment_failed',
} as const;

export const PRICING = {
  PRO_MONTHLY: 9900,
  FREE_MAX_COUNT: 3,
  PRO_MAX_COUNT: 10,
} as const;

export const AI_MODELS = {
  FREE: 'Gemini 2.5 Flash',
  PRO: 'Gemini 2.5 Pro',
} as const;
```

### B. 타입 정의

```typescript
// src/features/subscription/lib/dto.ts
export { subscriptionStatusResponseSchema } from '../backend/schema';
export type { SubscriptionStatusResponse } from '../backend/schema';

export type SubscriptionTier = 'free' | 'pro';
export type SubscriptionStatus = 'active' | 'cancelled' | 'inactive' | 'payment_failed';

export interface SubscriptionData {
  status: SubscriptionStatus;
  billingKey: string;
  nextBillingDate: string;
  lastBillingDate: string | null;
  cardNumber: string | null;
  cardCompany: string | null;
}
```

### C. 참고 자료

- [토스페이먼츠 연동 가이드](/docs/external/tosspayments.md)
- [PRD: 3.2.4 구독 관리](/docs/prd.md#324-구독-관리-subscription)
- [Userflow: 4.2 무료 → Pro 전환](/docs/userflow.md#42-무료-사용자--pro-전환-여정)
- [Userflow: 4.5 구독 취소](/docs/userflow.md#45-pro-구독-취소-여정)
- [Database: subscriptions 테이블](/docs/database.md#44-subscriptions-테이블)
- [공통 모듈: 3.1 Clerk Provider](/docs/common-modules.md#31-clerk-provider-설정)

---

**작성**: Claude
**검토**: -
**승인**: -
**다음 업데이트**: 구현 완료 후
