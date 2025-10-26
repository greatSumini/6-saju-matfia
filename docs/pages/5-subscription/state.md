# 구독 관리 페이지 상태관리 설계

**페이지**: `/subscription`
**작성일**: 2025-10-26
**버전**: 1.0

---

## 목차

1. [개요](#1-개요)
2. [서버 상태 관리 (React Query)](#2-서버-상태-관리-react-query)
3. [로컬 상태 관리 (useState)](#3-로컬-상태-관리-usestate)
4. [상태 흐름도](#4-상태-흐름도)
5. [에러 상태 처리](#5-에러-상태-처리)
6. [낙관적 업데이트 (Optimistic Updates)](#6-낙관적-업데이트-optimistic-updates)

---

## 1. 개요

### 1.1 상태 관리 원칙

1. **서버 상태**: React Query로 관리
   - 구독 정보 조회 (GET)
   - 구독 취소/재개 mutation (POST)

2. **로컬 상태**: useState로 관리
   - Dialog 표시 여부
   - 로딩 상태 (토스 SDK 초기화)
   - 토스 Payment 객체

3. **폼 상태**: 없음 (카드 정보는 토스페이먼츠 SDK 내부에서 관리)

### 1.2 상태 저장소

- **React Query Cache**: 구독 상태 (`['subscription', 'status']`)
- **Component State**: Dialog 표시, 로딩 상태
- **Session Storage**: customerKey (카드 등록 중)

---

## 2. 서버 상태 관리 (React Query)

### 2.1 구독 상태 조회 (Query)

**Query Key**: `['subscription', 'status']`

**훅 구현**:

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
    gcTime: 5 * 60 * 1000, // 5분 (구 cacheTime)
    refetchOnWindowFocus: true,
    refetchOnMount: true,
    retry: 1,
  });
}
```

**상태 속성**:

```typescript
{
  data: SubscriptionStatusResponse | undefined,
  isLoading: boolean,
  isError: boolean,
  error: Error | null,
  isFetching: boolean,
  refetch: () => void,
}
```

**사용 예시**:

```tsx
function SubscriptionInfoCard() {
  const { data, isLoading, isError, error } = useSubscriptionStatus();

  if (isLoading) {
    return <Skeleton />;
  }

  if (isError) {
    return <Alert variant="destructive">{error.message}</Alert>;
  }

  if (!data) {
    return null;
  }

  // 정상 렌더링
  return <Card>{/* ... */}</Card>;
}
```

### 2.2 구독 취소 (Mutation)

**훅 구현**:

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
    onSuccess: (data) => {
      // 구독 상태 쿼리 무효화
      queryClient.invalidateQueries({ queryKey: ['subscription', 'status'] });

      // 성공 알림
      alert(data.message);
    },
    onError: (error: any) => {
      // 에러 알림
      const message = error.response?.data?.message || '구독 취소에 실패했습니다.';
      alert(message);
    },
  });
}
```

**상태 속성**:

```typescript
{
  mutate: (variables?: void) => void,
  mutateAsync: (variables?: void) => Promise<Response>,
  isPending: boolean,
  isError: boolean,
  isSuccess: boolean,
  error: Error | null,
  data: Response | undefined,
  reset: () => void,
}
```

**사용 예시**:

```tsx
function CancelSubscriptionButton() {
  const { mutate, isPending } = useCancelSubscription();
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const handleConfirm = () => {
    mutate();
    setIsDialogOpen(false);
  };

  return (
    <>
      <Button onClick={() => setIsDialogOpen(true)} disabled={isPending}>
        구독 취소
      </Button>

      <CancelConfirmDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        onConfirm={handleConfirm}
        isPending={isPending}
      />
    </>
  );
}
```

### 2.3 구독 재개 (Mutation)

**훅 구현**:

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
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['subscription', 'status'] });
      alert(data.message);
    },
    onError: (error: any) => {
      const message = error.response?.data?.message || '구독 재개에 실패했습니다.';
      alert(message);
    },
  });
}
```

**사용 예시**:

```tsx
function ResumeSubscriptionButton() {
  const { mutate, isPending } = useResumeSubscription();
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const handleConfirm = () => {
    mutate();
    setIsDialogOpen(false);
  };

  return (
    <>
      <Button onClick={() => setIsDialogOpen(true)} disabled={isPending}>
        구독 재개
      </Button>

      <ResumeConfirmDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        onConfirm={handleConfirm}
        isPending={isPending}
      />
    </>
  );
}
```

---

## 3. 로컬 상태 관리 (useState)

### 3.1 Dialog 표시 상태

**상태 정의**:

```typescript
const [isUpgradeDialogOpen, setIsUpgradeDialogOpen] = useState(false);
const [isCancelDialogOpen, setIsCancelDialogOpen] = useState(false);
const [isResumeDialogOpen, setIsResumeDialogOpen] = useState(false);
```

**사용 위치**: 메인 페이지 (`/subscription/page.tsx`)

**상태 전환**:

```
초기 상태: false
   ↓
버튼 클릭 → true (Dialog 열림)
   ↓
확인/취소 클릭 → false (Dialog 닫힘)
```

**컴포넌트 구조**:

```tsx
export default function SubscriptionPage() {
  const [isUpgradeDialogOpen, setIsUpgradeDialogOpen] = useState(false);
  const [isCancelDialogOpen, setIsCancelDialogOpen] = useState(false);
  const [isResumeDialogOpen, setIsResumeDialogOpen] = useState(false);

  return (
    <div>
      <SubscriptionInfoCard
        onUpgrade={() => setIsUpgradeDialogOpen(true)}
        onCancel={() => setIsCancelDialogOpen(true)}
        onResume={() => setIsResumeDialogOpen(true)}
      />

      <UpgradeConfirmDialog
        open={isUpgradeDialogOpen}
        onOpenChange={setIsUpgradeDialogOpen}
      />

      <CancelConfirmDialog
        open={isCancelDialogOpen}
        onOpenChange={setIsCancelDialogOpen}
      />

      <ResumeConfirmDialog
        open={isResumeDialogOpen}
        onOpenChange={setIsResumeDialogOpen}
      />
    </div>
  );
}
```

### 3.2 토스 SDK 초기화 상태

**상태 정의**:

```typescript
// src/app/(protected)/subscription/register/page.tsx
const [payment, setPayment] = useState<any>(null);
const [loading, setLoading] = useState(false);
```

**상태 전환**:

```
초기 상태: payment = null, loading = false
   ↓
useEffect 실행 → SDK 초기화 시작
   ↓
초기화 완료 → payment = TossPayments 객체
   ↓
"카드 등록하기" 클릭 → loading = true
   ↓
requestBillingAuth() 호출
   ↓
성공/실패 → loading = false
```

**구현 예시**:

```tsx
export default function RegisterCardPage() {
  const [payment, setPayment] = useState<any>(null);
  const [loading, setLoading] = useState(false);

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
  }, []);

  async function handleCardRegister() {
    if (!payment) return;

    setLoading(true);
    try {
      await payment.requestBillingAuth({...});
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button onClick={handleCardRegister} disabled={!payment || loading}>
      {loading ? '처리 중...' : '카드 등록하기'}
    </Button>
  );
}
```

### 3.3 Session Storage (customerKey)

**저장 시점**: SDK 초기화 후

```typescript
useEffect(() => {
  const customerKey = uuidv4();
  sessionStorage.setItem('customerKey', customerKey);
  // SDK 초기화...
}, []);
```

**사용 시점**: 성공 페이지에서 조회 (백업용)

```typescript
// src/app/(protected)/subscription/success/page.tsx
const customerKeyFromUrl = searchParams.get('customerKey');
const customerKeyFromSession = sessionStorage.getItem('customerKey');
const customerKey = customerKeyFromUrl || customerKeyFromSession;
```

**삭제 시점**: 카드 등록 성공 후

```typescript
sessionStorage.removeItem('customerKey');
```

---

## 4. 상태 흐름도

### 4.1 Pro 구독 시작 플로우

```
[페이지 진입]
   ↓
useSubscriptionStatus() → API 호출 → data 반환
   ↓
{tier: 'free', testCount: X, subscription: null}
   ↓
[사용자: "Pro로 업그레이드" 클릭]
   ↓
setIsUpgradeDialogOpen(true)
   ↓
<UpgradeConfirmDialog open={true} />
   ↓
[사용자: 확인 클릭]
   ↓
router.push('/subscription/register')
   ↓
[카드 등록 페이지]
   ↓
useEffect(() => initPayment()) → setPayment(객체)
   ↓
[사용자: "카드 등록하기" 클릭]
   ↓
setLoading(true) → requestBillingAuth()
   ↓
[토스 결제창 표시]
   ↓
[성공 시]
   ↓
redirect to /subscription/success
   ↓
POST /api/subscription/confirm
   ↓
성공 응답 → alert() → router.push('/subscription')
   ↓
useSubscriptionStatus() 재조회 (invalidateQueries)
   ↓
{tier: 'pro', testCount: 10, subscription: {...}}
```

### 4.2 구독 취소 플로우

```
[페이지 진입]
   ↓
useSubscriptionStatus() → {tier: 'pro', subscription: {status: 'active'}}
   ↓
[사용자: "구독 취소" 클릭]
   ↓
setIsCancelDialogOpen(true)
   ↓
<CancelConfirmDialog open={true} />
   ↓
[사용자: 확인 클릭]
   ↓
useCancelSubscription().mutate()
   ↓
isPending = true → 버튼 비활성화
   ↓
POST /api/subscription/cancel
   ↓
성공 응답 → onSuccess()
   ↓
queryClient.invalidateQueries(['subscription', 'status'])
   ↓
useSubscriptionStatus() 재조회
   ↓
{tier: 'pro', subscription: {status: 'cancelled'}}
   ↓
UI 업데이트: "취소 예정" 뱃지, "구독 재개" 버튼 표시
```

### 4.3 구독 재개 플로우

```
[페이지 진입]
   ↓
useSubscriptionStatus() → {tier: 'pro', subscription: {status: 'cancelled'}}
   ↓
[사용자: "구독 재개" 클릭]
   ↓
setIsResumeDialogOpen(true)
   ↓
<ResumeConfirmDialog open={true} />
   ↓
[사용자: 확인 클릭]
   ↓
useResumeSubscription().mutate()
   ↓
isPending = true → 버튼 비활성화
   ↓
POST /api/subscription/resume
   ↓
성공 응답 → onSuccess()
   ↓
queryClient.invalidateQueries(['subscription', 'status'])
   ↓
useSubscriptionStatus() 재조회
   ↓
{tier: 'pro', subscription: {status: 'active'}}
   ↓
UI 업데이트: "활성" 뱃지, "구독 취소" 버튼 표시
```

---

## 5. 에러 상태 처리

### 5.1 React Query 에러 처리

#### Query 에러

```tsx
function SubscriptionInfoCard() {
  const { data, isLoading, isError, error } = useSubscriptionStatus();

  if (isError) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>에러</AlertTitle>
        <AlertDescription>
          {error.message || '구독 정보를 불러오는 중 오류가 발생했습니다.'}
        </AlertDescription>
      </Alert>
    );
  }

  // 정상 렌더링...
}
```

#### Mutation 에러

```typescript
export function useCancelSubscription() {
  return useMutation({
    mutationFn: async () => {
      const response = await apiClient.post('/api/subscription/cancel');
      return response.data;
    },
    onError: (error: any) => {
      // 서버 에러 메시지 우선 표시
      const message = error.response?.data?.message || '구독 취소에 실패했습니다.';
      alert(message);
    },
  });
}
```

### 5.2 토스 SDK 에러 처리

```typescript
async function handleCardRegister() {
  setLoading(true);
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
  } finally {
    setLoading(false);
  }
}
```

### 5.3 네트워크 에러 처리

```typescript
// API 클라이언트 인터셉터에서 처리
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (!error.response) {
      // 네트워크 에러
      alert('네트워크 연결을 확인해주세요.');
    }
    return Promise.reject(error);
  }
);
```

---

## 6. 낙관적 업데이트 (Optimistic Updates)

### 6.1 구독 취소 시 낙관적 업데이트

```typescript
export function useCancelSubscription() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const response = await apiClient.post('/api/subscription/cancel');
      return response.data;
    },
    onMutate: async () => {
      // 진행 중인 쿼리 취소
      await queryClient.cancelQueries({ queryKey: ['subscription', 'status'] });

      // 이전 데이터 스냅샷
      const previousData = queryClient.getQueryData(['subscription', 'status']);

      // 낙관적 업데이트
      queryClient.setQueryData(['subscription', 'status'], (old: any) => ({
        ...old,
        subscription: {
          ...old.subscription,
          status: 'cancelled',
        },
      }));

      // 롤백용 데이터 반환
      return { previousData };
    },
    onError: (error, variables, context) => {
      // 에러 시 롤백
      if (context?.previousData) {
        queryClient.setQueryData(['subscription', 'status'], context.previousData);
      }
      alert('구독 취소에 실패했습니다.');
    },
    onSettled: () => {
      // 성공/실패 관계없이 최종적으로 재조회
      queryClient.invalidateQueries({ queryKey: ['subscription', 'status'] });
    },
  });
}
```

**장점**:
- UI 즉각 반영 (사용자 경험 향상)
- 에러 시 자동 롤백

**단점**:
- 구현 복잡도 증가
- 서버 응답과 불일치 가능성

**권장 사용**:
- 응답 시간이 긴 작업
- 실패 확률이 낮은 작업

---

## 부록

### A. 타입 정의

```typescript
// src/features/subscription/lib/dto.ts
import type { subscriptionStatusResponseSchema } from '../backend/schema';
import { z } from 'zod';

export type SubscriptionStatusResponse = z.infer<typeof subscriptionStatusResponseSchema>;

export interface SubscriptionData {
  status: 'active' | 'cancelled' | 'inactive' | 'payment_failed';
  billingKey: string;
  nextBillingDate: string;
  lastBillingDate: string | null;
  cardNumber: string | null;
  cardCompany: string | null;
}
```

### B. Query Keys 관리

```typescript
// src/features/subscription/lib/query-keys.ts
export const subscriptionKeys = {
  all: ['subscription'] as const,
  status: () => [...subscriptionKeys.all, 'status'] as const,
};

// 사용 예시
queryClient.invalidateQueries({ queryKey: subscriptionKeys.status() });
```

### C. 상태 디버깅

```typescript
// React Query Devtools 활성화 (개발 환경)
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <ReactQueryDevtools initialIsOpen={false} />
    </QueryClientProvider>
  );
}
```

---

**작성**: Claude
**검토**: -
**승인**: -
**다음 업데이트**: 구현 완료 후
