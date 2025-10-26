# 카드 등록 페이지 구현 계획

**버전**: 1.0
**작성일**: 2025-10-26
**페이지**: 카드 등록 (`/subscription/register`), 성공 (`/subscription/success`), 실패 (`/subscription/fail`)
**관련 문서**:
- PRD: `/docs/prd.md` (3.2.5, 3.2.6, 3.2.7)
- Userflow: `/docs/userflow.md` (4. 무료 → Pro 전환 플로우)
- Usecase: `/docs/usecases/3-subscription/spec.md`
- Database: `/docs/database.md` (subscriptions 테이블)
- External: `/docs/external/tosspayments.md`

---

## 목차

1. [페이지 개요](#1-페이지-개요)
2. [파일 구조](#2-파일-구조)
3. [컴포넌트 계층 구조](#3-컴포넌트-계층-구조)
4. [Backend API 설계](#4-backend-api-설계)
5. [토스페이먼츠 SDK 플로우](#5-토스페이먼츠-sdk-플로우)
6. [성공/실패 처리](#6-성공실패-처리)
7. [리다이렉트 로직](#7-리다이렉트-로직)
8. [에러 처리](#8-에러-처리)
9. [구현 체크리스트](#9-구현-체크리스트)

---

## 1. 페이지 개요

### 1.1 목적

무료 사용자가 Pro 구독을 시작하기 위해 결제 카드를 등록하고 빌링키를 발급받는 플로우를 구현합니다.

### 1.2 페이지 종류

| 페이지 | 경로 | 목적 |
|--------|------|------|
| 카드 등록 | `/subscription/register` | 토스페이먼츠 SDK를 통한 카드 등록 |
| 성공 처리 | `/subscription/success` | 빌링키 발급 및 첫 결제 처리 |
| 실패 처리 | `/subscription/fail` | 에러 메시지 표시 및 재시도 |

### 1.3 주요 플로우

```
[구독 관리] → [카드 등록] → [토스 결제창] → [본인인증]
    ↓
[성공 리다이렉트] → [빌링키 발급] → [첫 결제] → [Pro 활성화]
    ↓
[구독 관리 페이지] (Pro 10회)
```

---

## 2. 파일 구조

### 2.1 Frontend 파일

```
src/app/(protected)/subscription/
├── register/
│   └── page.tsx                    # 카드 등록 페이지 (Client Component)
├── success/
│   └── page.tsx                    # 성공 처리 페이지 (Client Component)
└── fail/
    └── page.tsx                    # 실패 처리 페이지 (Client Component)
```

### 2.2 Backend 파일

```
src/features/subscription/backend/
├── route.ts                        # Hono 라우터 (빌링키 발급 + 첫 결제)
├── service.ts                      # 비즈니스 로직 (DB 업데이트)
├── schema.ts                       # Zod 스키마 (요청/응답)
└── error.ts                        # 에러 코드 정의
```

### 2.3 공통 모듈 (이미 존재)

```
src/lib/tosspayments/
├── client.ts                       # 토스페이먼츠 클라이언트 SDK 래퍼
└── server.ts                       # 토스페이먼츠 서버 API 래퍼
    - issueBillingKey()
    - chargeAutoPayment()
    - encodeTossSecretKey()
```

---

## 3. 컴포넌트 계층 구조

### 3.1 카드 등록 페이지 (`/subscription/register`)

```
RegisterCardPage (Client Component)
├── Header (공통 레이아웃)
├── Sidebar (공통 레이아웃)
└── Main Content
    ├── Card (shadcn-ui)
    │   ├── CardHeader
    │   │   ├── CardTitle: "결제 카드 등록"
    │   │   └── CardDescription: "구독 결제에 사용할 카드를 등록해주세요..."
    │   └── CardContent
    │       ├── Alert (정보 안내)
    │       │   - "첫 결제는 카드 등록 즉시 9,900원이 청구됩니다."
    │       │   - "이후 매월 자동 결제됩니다."
    │       └── Actions
    │           ├── Button: "카드 등록하기" (primary, loading state)
    │           └── Button: "취소" (secondary, /subscription으로 이동)
```

**State 관리**:
```typescript
const [payment, setPayment] = useState<any>(null);
const [loading, setLoading] = useState(false);
const [customerKey] = useState(() => uuidv4());
```

**Effect**:
```typescript
useEffect(() => {
  async function initPayment() {
    const tossPayments = await loadTossPayments(clientKey);
    const payment = tossPayments.payment({ customerKey });
    setPayment(payment);
  }
  initPayment();
}, []);
```

---

### 3.2 성공 페이지 (`/subscription/success`)

```
SuccessPage (Client Component)
├── Header (공통 레이아웃)
├── Sidebar (공통 레이아웃)
└── Main Content
    └── Card
        ├── CardHeader
        │   └── CardTitle: "카드 등록 처리 중..."
        └── CardContent
            ├── Skeleton (로딩 UI)
            └── Progress (선택사항)
```

**State 관리**:
```typescript
const searchParams = useSearchParams();
const router = useRouter();
const [status, setStatus] = useState<'processing' | 'success' | 'error'>('processing');
const [errorMessage, setErrorMessage] = useState('');
```

**Effect**:
```typescript
useEffect(() => {
  async function confirmBilling() {
    const authKey = searchParams.get('authKey');
    const customerKey = searchParams.get('customerKey');

    if (!authKey || !customerKey) {
      router.push('/subscription/fail?reason=missing_params');
      return;
    }

    try {
      const response = await fetch('/api/subscription/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ authKey, customerKey }),
      });

      if (!response.ok) throw new Error('빌링키 발급 실패');

      setStatus('success');
      setTimeout(() => router.push('/subscription'), 2000);
    } catch (error) {
      setStatus('error');
      setErrorMessage(error.message);
      setTimeout(() => router.push('/subscription/fail'), 1000);
    }
  }
  confirmBilling();
}, [searchParams, router]);
```

---

### 3.3 실패 페이지 (`/subscription/fail`)

```
FailPage (Client Component)
├── Header (공통 레이아웃)
├── Sidebar (공통 레이아웃)
└── Main Content
    └── Card
        ├── CardHeader
        │   ├── AlertCircle Icon (lucide-react)
        │   └── CardTitle: "카드 등록 실패"
        └── CardContent
            ├── Alert (destructive)
            │   └── 에러 메시지 표시
            └── Actions
                ├── Button: "다시 시도하기" (→ /subscription/register)
                └── Button: "나중에 하기" (→ /dashboard)
```

**State 관리**:
```typescript
const searchParams = useSearchParams();
const [errorReason, setErrorReason] = useState('');
const [errorCode, setErrorCode] = useState('');
```

**Effect**:
```typescript
useEffect(() => {
  const code = searchParams.get('code') || '';
  const message = searchParams.get('message') || '';
  const reason = searchParams.get('reason') || '';

  setErrorCode(code);
  setErrorReason(getErrorMessage(code, message, reason));
}, [searchParams]);

function getErrorMessage(code: string, message: string, reason: string): string {
  if (reason === 'missing_params') {
    return '카드 등록 정보가 올바르지 않습니다. 다시 시도해주세요.';
  }

  switch (code) {
    case 'REJECT_CARD_PAYMENT':
      return '카드 승인이 거부되었습니다. 카드 한도 또는 잔액을 확인해주세요.';
    case 'INVALID_CARD_EXPIRATION':
      return '카드 유효기간이 만료되었습니다. 다른 카드를 사용해주세요.';
    case 'INVALID_BILLING_AUTH':
      return '빌링 인증에 실패했습니다. 카드 정보를 확인해주세요.';
    default:
      return message || '카드 등록 중 오류가 발생했습니다. 다시 시도해주세요.';
  }
}
```

---

## 4. Backend API 설계

### 4.1 빌링키 발급 + 첫 결제 API

**Endpoint**: `POST /api/subscription/confirm`

**파일 위치**: `src/features/subscription/backend/route.ts`

**Request Schema** (`schema.ts`):
```typescript
export const ConfirmBillingSchema = z.object({
  authKey: z.string().min(1),
  customerKey: z.string().uuid(),
});

export type ConfirmBillingRequest = z.infer<typeof ConfirmBillingSchema>;
```

**Response Schema** (`schema.ts`):
```typescript
export const ConfirmBillingResponseSchema = z.object({
  success: z.boolean(),
  billingKey: z.string(),
  cardNumber: z.string().optional(),
  cardCompany: z.string().optional(),
  message: z.string(),
});

export type ConfirmBillingResponse = z.infer<typeof ConfirmBillingResponseSchema>;
```

**Route 구현** (`route.ts`):
```typescript
import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import type { AppEnv } from '@/backend/hono/context';
import { withClerkAuth, requireAuth } from '@/backend/middleware/clerk';
import { ConfirmBillingSchema } from './schema';
import { confirmBillingService } from './service';
import { respond, success, failure } from '@/backend/http/response';

export const registerSubscriptionRoutes = (app: Hono<AppEnv>) => {
  app.use('/api/subscription/*', withClerkAuth(), requireAuth());

  app.post(
    '/api/subscription/confirm',
    zValidator('json', ConfirmBillingSchema),
    async (c) => {
      const userId = c.get('userId')!;
      const { authKey, customerKey } = c.req.valid('json');
      const supabase = c.get('supabase');
      const logger = c.get('logger');

      try {
        const result = await confirmBillingService(
          supabase,
          logger,
          userId,
          authKey,
          customerKey
        );

        return c.json(success(result), 200);
      } catch (error: any) {
        logger.error('빌링키 발급 실패:', error);
        return c.json(failure(error.code || 'BILLING_FAILED', error.message), 500);
      }
    }
  );
};
```

---

### 4.2 Service 로직 (`service.ts`)

```typescript
import type { SupabaseClient } from '@supabase/supabase-js';
import type { AppLogger } from '@/backend/hono/context';
import { issueBillingKey, chargeAutoPayment } from '@/lib/tosspayments/server';
import { v4 as uuidv4 } from 'uuid';

export async function confirmBillingService(
  supabase: SupabaseClient,
  logger: AppLogger,
  userId: string,
  authKey: string,
  customerKey: string
) {
  // 1. 사용자 조회
  const { data: user, error: userError } = await supabase
    .from('users')
    .select('id, clerk_id, email, tier')
    .eq('clerk_id', userId)
    .single();

  if (userError || !user) {
    throw { code: 'USER_NOT_FOUND', message: '사용자를 찾을 수 없습니다.' };
  }

  if (user.tier === 'pro') {
    throw { code: 'ALREADY_PRO', message: '이미 Pro 구독 중입니다.' };
  }

  // 2. 빌링키 발급
  logger.info(`빌링키 발급 시작: userId=${userId}, customerKey=${customerKey}`);

  const billingData = await issueBillingKey(authKey, customerKey);

  const { billingKey, cardCompany, cardNumber } = billingData;

  // 3. Supabase에 구독 레코드 INSERT
  const nextBillingDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  const { error: subscriptionError } = await supabase
    .from('subscriptions')
    .insert({
      user_id: user.id,
      billing_key: billingKey,
      customer_key: customerKey,
      card_number: cardNumber,
      card_company: cardCompany,
      status: 'pending', // 첫 결제 전 상태
      next_billing_date: nextBillingDate.toISOString(),
    });

  if (subscriptionError) {
    logger.error('구독 레코드 저장 실패:', subscriptionError);
    throw { code: 'DB_ERROR', message: '구독 정보 저장에 실패했습니다.' };
  }

  // 4. 첫 결제 수행
  const orderId = `ORDER_${Date.now()}_${uuidv4().slice(0, 8)}`;
  const orderName = 'Saju맛피아 Pro 구독';
  const amount = 9900;

  logger.info(`첫 결제 시작: orderId=${orderId}, amount=${amount}`);

  try {
    const paymentResult = await chargeAutoPayment(
      billingKey,
      customerKey,
      amount,
      orderId,
      orderName
    );

    logger.info(`첫 결제 성공: paymentKey=${paymentResult.paymentKey}`);
  } catch (paymentError: any) {
    // 결제 실패 시 구독 레코드 삭제
    logger.error('첫 결제 실패, 구독 레코드 삭제:', paymentError);

    await supabase
      .from('subscriptions')
      .delete()
      .eq('billing_key', billingKey);

    throw { code: 'PAYMENT_FAILED', message: paymentError.message };
  }

  // 5. 트랜잭션: Pro 활성화 + 검사 횟수 부여
  const { error: updateError } = await supabase.rpc('activate_pro_subscription', {
    p_user_id: user.id,
    p_billing_key: billingKey,
  });

  if (updateError) {
    logger.error('Pro 활성화 실패:', updateError);
    throw { code: 'ACTIVATION_FAILED', message: 'Pro 활성화에 실패했습니다.' };
  }

  logger.info(`Pro 활성화 완료: userId=${userId}`);

  return {
    success: true,
    billingKey,
    cardNumber,
    cardCompany,
    message: 'Pro 구독이 성공적으로 활성화되었습니다.',
  };
}
```

---

### 4.3 Database Function (Supabase)

**파일**: `supabase/migrations/0007_activate_pro_subscription.sql`

```sql
-- Pro 구독 활성화 함수 (트랜잭션 보장)
CREATE OR REPLACE FUNCTION activate_pro_subscription(
  p_user_id UUID,
  p_billing_key TEXT
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- 1. 구독 상태를 active로 변경
  UPDATE subscriptions
  SET status = 'active',
      last_billing_date = NOW(),
      updated_at = NOW()
  WHERE billing_key = p_billing_key;

  -- 2. 사용자 tier를 pro로 변경, 검사 횟수 10회 부여
  UPDATE users
  SET tier = 'pro',
      test_count = 10,
      updated_at = NOW()
  WHERE id = p_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'User not found';
  END IF;
END;
$$;

COMMENT ON FUNCTION activate_pro_subscription IS 'Pro 구독 활성화 (트랜잭션)';
```

---

## 5. 토스페이먼츠 SDK 플로우

### 5.1 카드 등록 페이지 구현

**파일**: `src/app/(protected)/subscription/register/page.tsx`

```typescript
'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { loadTossPayments } from '@tosspayments/tosspayments-sdk';
import { v4 as uuidv4 } from 'uuid';
import { useUser } from '@clerk/nextjs';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { InfoIcon } from 'lucide-react';

export default function RegisterCardPage() {
  const router = useRouter();
  const { user } = useUser();
  const [payment, setPayment] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [customerKey] = useState(() => uuidv4());

  const clientKey = process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY!;

  useEffect(() => {
    async function initPayment() {
      try {
        const tossPayments = await loadTossPayments(clientKey);
        const payment = tossPayments.payment({ customerKey });
        setPayment(payment);
      } catch (error) {
        console.error('SDK 초기화 실패:', error);
      }
    }
    initPayment();
  }, [clientKey, customerKey]);

  async function requestBillingAuth() {
    if (!payment || !user) return;

    setLoading(true);
    try {
      // customerKey를 세션 스토리지에 임시 저장
      sessionStorage.setItem('customerKey', customerKey);

      await payment.requestBillingAuth({
        method: 'CARD',
        successUrl: `${window.location.origin}/subscription/success`,
        failUrl: `${window.location.origin}/subscription/fail`,
        customerEmail: user.emailAddresses[0]?.emailAddress || '',
        customerName: user.fullName || user.firstName || '사용자',
      });
    } catch (error: any) {
      if (error.code === 'USER_CANCEL') {
        console.log('사용자가 결제창을 닫았습니다.');
      } else {
        console.error('카드 등록 실패:', error);
        router.push(`/subscription/fail?code=${error.code}&message=${error.message}`);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="container max-w-2xl mx-auto py-8">
      <Card>
        <CardHeader>
          <CardTitle>결제 카드 등록</CardTitle>
          <CardDescription>
            구독 결제에 사용할 카드를 등록해주세요. 카드 정보는 안전하게 보호됩니다.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert>
            <InfoIcon className="h-4 w-4" />
            <AlertDescription>
              <ul className="list-disc list-inside space-y-1 text-sm">
                <li>첫 결제는 카드 등록 즉시 <strong>9,900원</strong>이 청구됩니다.</li>
                <li>이후 매월 자동으로 결제됩니다.</li>
                <li>언제든지 구독을 취소할 수 있습니다.</li>
              </ul>
            </AlertDescription>
          </Alert>

          <div className="flex gap-4">
            <Button
              onClick={requestBillingAuth}
              disabled={!payment || loading}
              className="flex-1"
            >
              {loading ? '처리 중...' : '카드 등록하기'}
            </Button>
            <Button
              variant="outline"
              onClick={() => router.push('/subscription')}
              disabled={loading}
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

---

## 6. 성공/실패 처리

### 6.1 성공 페이지 구현

**파일**: `src/app/(protected)/subscription/success/page.tsx`

```typescript
'use client';

import { useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { CheckCircle2 } from 'lucide-react';

export default function SuccessPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [status, setStatus] = useState<'processing' | 'success' | 'error'>('processing');

  useEffect(() => {
    async function confirmBilling() {
      const authKey = searchParams.get('authKey');
      const customerKey = searchParams.get('customerKey');

      if (!authKey || !customerKey) {
        console.error('필수 파라미터 누락');
        router.push('/subscription/fail?reason=missing_params');
        return;
      }

      try {
        const response = await fetch('/api/subscription/confirm', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            authKey,
            customerKey,
          }),
        });

        if (!response.ok) {
          const error = await response.json();
          throw new Error(error.message || '빌링키 발급 실패');
        }

        const data = await response.json();

        setStatus('success');
        console.log('Pro 구독 활성화 완료:', data);

        // 2초 후 구독 관리 페이지로 이동
        setTimeout(() => {
          router.push('/subscription');
        }, 2000);
      } catch (error: any) {
        console.error('빌링키 발급 실패:', error);
        setStatus('error');
        setTimeout(() => {
          router.push(`/subscription/fail?message=${encodeURIComponent(error.message)}`);
        }, 1000);
      }
    }

    confirmBilling();
  }, [searchParams, router]);

  return (
    <div className="container max-w-2xl mx-auto py-8">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {status === 'processing' && '카드 등록 처리 중...'}
            {status === 'success' && (
              <>
                <CheckCircle2 className="h-6 w-6 text-green-500" />
                Pro 구독 활성화 완료!
              </>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {status === 'processing' && (
            <div className="space-y-4">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-3/4" />
              <p className="text-sm text-muted-foreground">
                빌링키를 발급하고 첫 결제를 진행하고 있습니다. 잠시만 기다려주세요...
              </p>
            </div>
          )}
          {status === 'success' && (
            <p className="text-sm text-muted-foreground">
              이제 월 10회 사주 분석을 이용하실 수 있습니다. 구독 관리 페이지로 이동합니다...
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
```

---

### 6.2 실패 페이지 구현

**파일**: `src/app/(protected)/subscription/fail/page.tsx`

```typescript
'use client';

import { useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { AlertCircle } from 'lucide-react';

export default function FailPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    const code = searchParams.get('code') || '';
    const message = searchParams.get('message') || '';
    const reason = searchParams.get('reason') || '';

    setErrorMessage(getErrorMessage(code, message, reason));
  }, [searchParams]);

  function getErrorMessage(code: string, message: string, reason: string): string {
    if (reason === 'missing_params') {
      return '카드 등록 정보가 올바르지 않습니다. 다시 시도해주세요.';
    }

    switch (code) {
      case 'REJECT_CARD_PAYMENT':
        return '카드 승인이 거부되었습니다. 카드 한도 또는 잔액을 확인해주세요.';
      case 'INVALID_CARD_EXPIRATION':
        return '카드 유효기간이 만료되었습니다. 다른 카드를 사용해주세요.';
      case 'INVALID_BILLING_AUTH':
        return '빌링 인증에 실패했습니다. 카드 정보를 확인해주세요.';
      case 'ALREADY_PRO':
        return '이미 Pro 구독 중입니다.';
      case 'USER_NOT_FOUND':
        return '사용자 정보를 찾을 수 없습니다. 다시 로그인해주세요.';
      case 'PAYMENT_FAILED':
        return '결제 처리에 실패했습니다. 잠시 후 다시 시도해주세요.';
      default:
        return message || '카드 등록 중 오류가 발생했습니다. 다시 시도해주세요.';
    }
  }

  return (
    <div className="container max-w-2xl mx-auto py-8">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-destructive">
            <AlertCircle className="h-6 w-6" />
            카드 등록 실패
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert variant="destructive">
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>

          <div className="flex gap-4">
            <Button
              onClick={() => router.push('/subscription/register')}
              className="flex-1"
            >
              다시 시도하기
            </Button>
            <Button
              variant="outline"
              onClick={() => router.push('/dashboard')}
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

## 7. 리다이렉트 로직

### 7.1 플로우 요약

```
[카드 등록 페이지] → [토스 결제창] → [본인인증]
    ↓ 성공
[/subscription/success?authKey=xxx&customerKey=yyy]
    ↓ 백엔드 처리
[빌링키 발급 + 첫 결제 + Pro 활성화]
    ↓ 완료
[/subscription] (2초 후 자동 리다이렉트)

    ↓ 실패
[/subscription/fail?code=xxx&message=yyy]
    ↓ 사용자 선택
[다시 시도: /subscription/register]
[나중에: /dashboard]
```

### 7.2 리다이렉트 조건

| 시점 | 조건 | 이동 경로 |
|------|------|-----------|
| 토스 결제창 성공 | 본인인증 완료 | `/subscription/success?authKey={key}&customerKey={key}` |
| 토스 결제창 실패 | 사용자 취소 또는 카드사 거부 | `/subscription/fail?code={code}&message={msg}` |
| 성공 페이지 처리 완료 | 빌링키 발급 + 첫 결제 성공 | `/subscription` (2초 후) |
| 성공 페이지 처리 실패 | 빌링키 발급 또는 첫 결제 실패 | `/subscription/fail?message={msg}` (1초 후) |
| 실패 페이지 | "다시 시도하기" 클릭 | `/subscription/register` |
| 실패 페이지 | "나중에 하기" 클릭 | `/dashboard` |

---

## 8. 에러 처리

### 8.1 에러 코드 정의 (`error.ts`)

```typescript
export const SubscriptionErrorCodes = {
  // 사용자 관련
  USER_NOT_FOUND: 'USER_NOT_FOUND',
  ALREADY_PRO: 'ALREADY_PRO',

  // 빌링키 관련
  BILLING_FAILED: 'BILLING_FAILED',
  INVALID_BILLING_AUTH: 'INVALID_BILLING_AUTH',
  UNAUTHORIZED_KEY: 'UNAUTHORIZED_KEY',

  // 결제 관련
  PAYMENT_FAILED: 'PAYMENT_FAILED',
  REJECT_CARD_PAYMENT: 'REJECT_CARD_PAYMENT',
  INVALID_CARD_EXPIRATION: 'INVALID_CARD_EXPIRATION',

  // DB 관련
  DB_ERROR: 'DB_ERROR',
  ACTIVATION_FAILED: 'ACTIVATION_FAILED',
} as const;

export type SubscriptionErrorCode = typeof SubscriptionErrorCodes[keyof typeof SubscriptionErrorCodes];
```

### 8.2 에러 핸들링 전략

| 단계 | 에러 발생 | 처리 방법 |
|------|----------|-----------|
| SDK 초기화 | `loadTossPayments()` 실패 | 콘솔 에러 로그, "다시 시도" 버튼 표시 |
| 결제창 호출 | `requestBillingAuth()` 실패 | `failUrl`로 리다이렉트 (code, message 전달) |
| 빌링키 발급 | `issueBillingKey()` 실패 | 에러 로그, `/subscription/fail`로 리다이렉트 |
| 첫 결제 | `chargeAutoPayment()` 실패 | 구독 레코드 삭제, 에러 응답 |
| Pro 활성화 | DB 업데이트 실패 | 트랜잭션 롤백, 에러 응답 |

### 8.3 클라이언트 에러 처리

```typescript
// 카드 등록 페이지
try {
  await payment.requestBillingAuth({...});
} catch (error: any) {
  if (error.code === 'USER_CANCEL') {
    // 사용자가 결제창을 닫음 (정상)
    console.log('사용자가 결제창을 닫았습니다.');
  } else {
    // 기타 에러
    console.error('카드 등록 실패:', error);
    router.push(`/subscription/fail?code=${error.code}&message=${error.message}`);
  }
}
```

### 8.4 서버 에러 처리

```typescript
// service.ts
try {
  const billingData = await issueBillingKey(authKey, customerKey);
} catch (error: any) {
  logger.error('빌링키 발급 실패:', error);

  // 토스페이먼츠 API 에러 코드 분석
  if (error.code === 'UNAUTHORIZED_KEY') {
    throw { code: 'BILLING_FAILED', message: 'API 키가 유효하지 않습니다.' };
  } else if (error.code === 'INVALID_BILLING_AUTH') {
    throw { code: 'INVALID_BILLING_AUTH', message: '빌링 인증에 실패했습니다.' };
  } else {
    throw { code: 'BILLING_FAILED', message: error.message };
  }
}
```

---

## 9. 구현 체크리스트

### 9.1 Frontend

#### 카드 등록 페이지 (`/subscription/register`)
- [ ] `'use client'` 지시어 추가
- [ ] `loadTossPayments()` SDK 초기화
- [ ] `customerKey` UUID 생성
- [ ] `requestBillingAuth()` 호출 구현
- [ ] 로딩 상태 관리 (`loading` state)
- [ ] 에러 처리 (USER_CANCEL 분기)
- [ ] sessionStorage에 customerKey 저장
- [ ] shadcn-ui Card, Button, Alert 사용
- [ ] "취소" 버튼 → `/subscription` 이동

#### 성공 페이지 (`/subscription/success`)
- [ ] `useSearchParams()`로 authKey, customerKey 추출
- [ ] `fetch('/api/subscription/confirm')` 호출
- [ ] 로딩 UI (Skeleton) 표시
- [ ] 성공 시 2초 후 `/subscription` 리다이렉트
- [ ] 실패 시 `/subscription/fail` 리다이렉트
- [ ] 파라미터 누락 시 에러 처리

#### 실패 페이지 (`/subscription/fail`)
- [ ] `useSearchParams()`로 에러 정보 추출
- [ ] `getErrorMessage()` 함수로 사용자 친화적 메시지 변환
- [ ] shadcn-ui Alert (destructive variant) 사용
- [ ] "다시 시도하기" 버튼 구현
- [ ] "나중에 하기" 버튼 구현

---

### 9.2 Backend

#### Route (`route.ts`)
- [ ] Hono 라우터에 `/api/subscription/confirm` 등록
- [ ] `withClerkAuth()`, `requireAuth()` 미들웨어 적용
- [ ] `zValidator` 사용하여 요청 검증
- [ ] `confirmBillingService()` 호출
- [ ] `success()`, `failure()` 헬퍼 사용
- [ ] 에러 로그 기록

#### Service (`service.ts`)
- [ ] 사용자 조회 (Clerk ID → Supabase user)
- [ ] 이미 Pro인지 확인 (ALREADY_PRO 에러)
- [ ] `issueBillingKey()` 호출
- [ ] 구독 레코드 INSERT (status='pending')
- [ ] `chargeAutoPayment()` 호출 (첫 결제)
- [ ] 결제 실패 시 구독 레코드 삭제
- [ ] `activate_pro_subscription()` RPC 호출
- [ ] 트랜잭션 보장 (DB Function 사용)
- [ ] 에러 코드 반환 (`throw { code, message }`)

#### Schema (`schema.ts`)
- [ ] `ConfirmBillingSchema` 정의 (authKey, customerKey)
- [ ] `ConfirmBillingResponseSchema` 정의
- [ ] TypeScript 타입 export

#### Error (`error.ts`)
- [ ] 구독 관련 에러 코드 정의
- [ ] 에러 코드 상수 export

---

### 9.3 Database

#### Migration (`0007_activate_pro_subscription.sql`)
- [ ] `activate_pro_subscription()` 함수 생성
- [ ] 트랜잭션 보장 (BEGIN/COMMIT 불필요, plpgsql 자동 제공)
- [ ] `subscriptions` 테이블 status='active' 업데이트
- [ ] `users` 테이블 tier='pro', test_count=10 업데이트
- [ ] RAISE EXCEPTION 처리
- [ ] SECURITY DEFINER 설정
- [ ] COMMENT 추가

---

### 9.4 통합 테스트

#### Success Case
- [ ] 구독 관리 페이지에서 "Pro로 업그레이드" 클릭
- [ ] 카드 등록 페이지 진입 확인
- [ ] "카드 등록하기" 버튼 클릭
- [ ] 토스페이먼츠 결제창 팝업 확인
- [ ] 테스트 카드 정보 입력 (본인인증 000000)
- [ ] `/subscription/success` 리다이렉트 확인
- [ ] 로딩 스피너 표시 확인
- [ ] `/subscription` 리다이렉트 확인 (2초 후)
- [ ] Pro 구독 정보 표시 확인 (10/10회)
- [ ] Supabase subscriptions 테이블 확인 (status='active')
- [ ] Supabase users 테이블 확인 (tier='pro', test_count=10)

#### Failure Cases
- [ ] 카드 등록 취소 (USER_CANCEL) → 카드 등록 페이지 유지
- [ ] 파라미터 누락 → `/subscription/fail?reason=missing_params`
- [ ] 빌링키 발급 실패 → `/subscription/fail?message=...`
- [ ] 첫 결제 실패 (한도초과) → 구독 레코드 삭제 확인
- [ ] 이미 Pro 구독자 → ALREADY_PRO 에러
- [ ] 네트워크 에러 → 재시도 안내

---

### 9.5 환경 변수

```bash
# .env.local 확인
NEXT_PUBLIC_TOSS_CLIENT_KEY=test_gck_docs_xxxxx
TOSS_SECRET_KEY=test_gsk_docs_xxxxx
NEXT_PUBLIC_BASE_URL=http://localhost:3000
```

---

### 9.6 의존성

- [ ] `@tosspayments/tosspayments-sdk` 설치 확인
- [ ] `uuid` 패키지 설치 확인
- [ ] shadcn-ui 컴포넌트 설치 확인 (card, button, alert, skeleton)
- [ ] `@clerk/nextjs` 설치 확인

---

## 10. 참고 사항

### 10.1 기존 코드베이스 활용

- `src/lib/tosspayments/server.ts`: `issueBillingKey()`, `chargeAutoPayment()` 이미 구현됨
- `src/lib/tosspayments/client.ts`: `getTossPaymentsClient()` 이미 구현됨 (사용 안 함, SDK 직접 로드)
- `src/backend/middleware/clerk.ts`: `withClerkAuth()`, `requireAuth()` 이미 구현됨
- `src/app/api/subscription/process/route.ts`: Cron 결제 처리 이미 구현됨

### 10.2 구현 순서 권장

1. Database Migration 먼저 실행 (`activate_pro_subscription` 함수)
2. Backend Service 구현 (`service.ts`)
3. Backend Route 구현 (`route.ts`)
4. Frontend 카드 등록 페이지 구현
5. Frontend 성공/실패 페이지 구현
6. 통합 테스트

### 10.3 주의사항

- **customerKey는 UUID 사용 필수** (이메일, 전화번호 사용 금지)
- **시크릿 키는 서버에서만 사용** (클라이언트 노출 절대 금지)
- **authKey는 10분 이내 사용** (만료 시 재발급 필요)
- **첫 결제 실패 시 구독 레코드 삭제** (일관성 유지)
- **트랜잭션 보장** (DB Function 사용)
- **에러 로그 기록** (디버깅 및 모니터링)

---

**문서 작성**: Claude
**검토**: -
**승인**: -
**다음 업데이트**: 구현 완료 후
