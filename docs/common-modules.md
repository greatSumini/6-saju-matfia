# Saju맛피아 공통 모듈 작업 계획

**버전**: 1.0
**작성일**: 2025-10-26
**프로젝트**: 구독제 사주분석 웹서비스
**목적**: 페이지 단위 개발 이전에 완료해야 할 공통 인프라 구축

---

## 목차

1. [개요](#1-개요)
2. [Backend 공통 모듈](#2-backend-공통-모듈)
3. [Frontend 공통 모듈](#3-frontend-공통-모듈)
4. [외부 연동 모듈](#4-외부-연동-모듈)
5. [데이터베이스](#5-데이터베이스)
6. [환경 변수 설정](#6-환경-변수-설정)
7. [우선순위 및 작업 순서](#7-우선순위-및-작업-순서)
8. [검증 체크리스트](#8-검증-체크리스트)

---

## 1. 개요

### 1.1 문서 목적

이 문서는 Saju맛피아 프로젝트의 **페이지별 기능 개발 이전에 완료해야 할 공통 모듈 및 인프라**를 정의합니다. 모든 페이지 개발은 이 공통 모듈들이 완성된 후 **병렬로 진행 가능**하도록 설계되었습니다.

### 1.2 설계 원칙

1. **코드 conflict 최소화**: 각 페이지 개발자가 독립적으로 작업 가능하도록 공통 영역 사전 정의
2. **오버엔지니어링 금지**: 문서에 명시된 기능만 구현, 추측성 기능 추가 금지
3. **명확한 책임 분리**: Backend(Hono) / Frontend(React) / 외부 연동 계층 명확히 구분
4. **일관된 패턴**: 동일한 문제에 대해 프로젝트 전체에서 동일한 해결 방식 사용

### 1.3 현재 코드베이스 상태

**확인 완료**:
- ✅ Hono 앱 구조 (`src/backend/hono/`) 기본 세팅 완료
- ✅ Supabase 클라이언트 (`src/backend/supabase/`) 기본 세팅 완료
- ✅ 미들웨어 (`src/backend/middleware/`) 기본 구조 완료
- ✅ shadcn-ui 기본 컴포넌트 설치 완료
- ⚠️ Clerk 연동 미완료 (인증 필수)
- ⚠️ 토스페이먼츠 연동 미완료 (결제 필수)
- ⚠️ Gemini API 연동 미완료 (사주분석 필수)
- ⚠️ Supabase 마이그레이션 미완료 (DB 스키마 필수)

---

## 2. Backend 공통 모듈

### 2.1 Hono 앱 구조

#### 2.1.1 현재 상태 분석

**파일**: `src/backend/hono/app.ts`

**현재 구조**:
```typescript
app.use("*", errorBoundary());
app.use("*", withAppContext());
app.use("*", withSupabase());
registerExampleRoutes(app);
```

**변경 필요사항**: 없음 (패턴 준수 완료)

#### 2.1.2 새로운 feature 라우터 등록 패턴

**위치**: `src/backend/hono/app.ts`

**구현 방법**:
```typescript
import { registerSajuRoutes } from "@/features/saju/backend/route";
import { registerSubscriptionRoutes } from "@/features/subscription/backend/route";

// 기존 미들웨어 유지
app.use("*", errorBoundary());
app.use("*", withAppContext());
app.use("*", withSupabase());

// Feature 라우터 등록 (알파벳 순서)
registerSajuRoutes(app);
registerSubscriptionRoutes(app);
```

**책임**: 각 feature 개발자가 자신의 `feature/*/backend/route.ts` 작성 후 이 파일에 한 줄 추가

**Conflict 방지**: 라우터 등록만 추가하므로 merge conflict 최소화

---

### 2.2 Clerk 인증 미들웨어

#### 2.2.1 목적

Hono 앱에서 Clerk 인증 상태를 확인하고 `userId`를 컨텍스트에 주입합니다.

#### 2.2.2 파일 경로

- `src/backend/middleware/clerk.ts` (신규 생성)
- `src/backend/hono/context.ts` (타입 수정)

#### 2.2.3 핵심 기능

1. Clerk 세션 토큰 검증
2. `userId` 추출 및 컨텍스트 주입
3. 인증 필요 라우트에서 401 반환
4. 선택적 인증 지원 (공개 라우트)

#### 2.2.4 구현 스펙

**컨텍스트 타입 확장**:
```typescript
// src/backend/hono/context.ts
export type AppVariables = {
  supabase: SupabaseClient;
  logger: AppLogger;
  config: AppConfig;
  userId: string | null;  // 신규 추가
};
```

**미들웨어 구현**:
```typescript
// src/backend/middleware/clerk.ts
import { createMiddleware } from 'hono/factory';
import { getAuth } from '@clerk/nextjs/server';
import type { AppEnv } from '@/backend/hono/context';

export const withClerkAuth = () =>
  createMiddleware<AppEnv>(async (c, next) => {
    const { userId } = await getAuth(c.req.raw);
    c.set('userId', userId);
    await next();
  });

export const requireAuth = () =>
  createMiddleware<AppEnv>(async (c, next) => {
    const userId = c.get('userId');
    if (!userId) {
      return c.json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } }, 401);
    }
    await next();
  });
```

**사용 예시**:
```typescript
// src/features/saju/backend/route.ts
import { withClerkAuth, requireAuth } from '@/backend/middleware/clerk';

export const registerSajuRoutes = (app: Hono<AppEnv>) => {
  app.use('/api/saju/*', withClerkAuth(), requireAuth());

  app.post('/api/saju/new', async (c) => {
    const userId = c.get('userId'); // string 타입 보장됨
    // ...
  });
};
```

#### 2.2.5 의존성

- `@clerk/nextjs`: 이미 설치 필요 (외부 연동 섹션 참조)

#### 2.2.6 테스트 계획

1. 인증된 사용자 요청 → `userId` 주입 확인
2. 비인증 사용자 요청 → 401 응답 확인
3. 공개 라우트 → 인증 없이 접근 가능 확인

---

### 2.3 에러 코드 확장

#### 2.3.1 목적

프로젝트 전체에서 일관된 에러 응답 제공

#### 2.3.2 파일 경로

- `src/backend/http/error-codes.ts` (신규 생성)

#### 2.3.3 핵심 기능

공통 에러 코드 상수 정의

#### 2.3.4 구현 스펙

```typescript
// src/backend/http/error-codes.ts
export const ErrorCodes = {
  // 인증 관련
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',

  // 구독 관련
  NO_CREDITS: 'NO_CREDITS',
  SUBSCRIPTION_REQUIRED: 'SUBSCRIPTION_REQUIRED',
  BILLING_KEY_NOT_FOUND: 'BILLING_KEY_NOT_FOUND',
  PAYMENT_FAILED: 'PAYMENT_FAILED',

  // 사주 분석 관련
  ANALYSIS_NOT_FOUND: 'ANALYSIS_NOT_FOUND',
  ANALYSIS_FAILED: 'ANALYSIS_FAILED',
  GEMINI_API_ERROR: 'GEMINI_API_ERROR',

  // 일반
  NOT_FOUND: 'NOT_FOUND',
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;

export type ErrorCode = typeof ErrorCodes[keyof typeof ErrorCodes];
```

**사용 예시**:
```typescript
import { ErrorCodes } from '@/backend/http/error-codes';

if (testCount === 0) {
  return c.json({
    error: {
      code: ErrorCodes.NO_CREDITS,
      message: '잔여 검사 횟수가 부족합니다.'
    }
  }, 403);
}
```

#### 2.3.5 의존성

없음 (독립 모듈)

---

### 2.4 환경 변수 확장

#### 2.4.1 목적

새로운 외부 서비스 API 키를 환경 변수 스키마에 추가

#### 2.4.2 파일 경로

- `src/backend/config/index.ts` (수정)

#### 2.4.3 현재 상태 분석

**기존 스키마**:
```typescript
// Supabase 설정만 존재
supabase: {
  url: string;
  serviceRoleKey: string;
}
```

#### 2.4.4 구현 스펙

**확장된 스키마**:
```typescript
// src/backend/config/index.ts
import { z } from 'zod';

const configSchema = z.object({
  supabase: z.object({
    url: z.string().url(),
    serviceRoleKey: z.string().min(1),
  }),
  clerk: z.object({
    secretKey: z.string().min(1),
  }),
  tosspayments: z.object({
    secretKey: z.string().min(1),
  }),
  gemini: z.object({
    apiKey: z.string().min(1),
  }),
  cron: z.object({
    secret: z.string().min(1),
  }),
});

export type AppConfig = z.infer<typeof configSchema>;

export const loadConfig = (): AppConfig => {
  const result = configSchema.safeParse({
    supabase: {
      url: process.env.NEXT_PUBLIC_SUPABASE_URL,
      serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
    },
    clerk: {
      secretKey: process.env.CLERK_SECRET_KEY,
    },
    tosspayments: {
      secretKey: process.env.TOSS_SECRET_KEY,
    },
    gemini: {
      apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY,
    },
    cron: {
      secret: process.env.CRON_SECRET,
    },
  });

  if (!result.success) {
    throw new Error(`Config validation failed: ${result.error.message}`);
  }

  return result.data;
};
```

#### 2.4.5 의존성

- `zod`: 이미 설치됨

---

## 3. Frontend 공통 모듈

### 3.1 Clerk Provider 설정

#### 3.1.1 목적

Next.js App Router에서 Clerk 인증 제공

#### 3.1.2 파일 경로

- `src/app/layout.tsx` (수정)

#### 3.1.3 구현 스펙

```tsx
// src/app/layout.tsx
import { ClerkProvider } from '@clerk/nextjs';
import { koKR } from '@clerk/localizations';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider localization={koKR}>
      <html lang="ko">
        <body>{children}</body>
      </html>
    </ClerkProvider>
  );
}
```

#### 3.1.4 의존성

- `@clerk/nextjs`: 외부 연동 섹션에서 설치

---

### 3.2 인증 페이지 (Clerk SDK)

#### 3.2.1 목적

Clerk 기본 UI 제공 로그인/회원가입 페이지

#### 3.2.2 파일 경로

- `src/app/sign-in/[[...sign-in]]/page.tsx` (신규 생성)
- `src/app/sign-up/[[...sign-up]]/page.tsx` (신규 생성)

#### 3.2.3 구현 스펙

**로그인 페이지**:
```tsx
// src/app/sign-in/[[...sign-in]]/page.tsx
import { SignIn } from '@clerk/nextjs';

export default function SignInPage() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <SignIn routing="path" path="/sign-in" />
    </div>
  );
}
```

**회원가입 페이지**:
```tsx
// src/app/sign-up/[[...sign-up]]/page.tsx
import { SignUp } from '@clerk/nextjs';

export default function SignUpPage() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <SignUp routing="path" path="/sign-up" />
    </div>
  );
}
```

#### 3.2.4 추가 설정

**미들웨어 공개 라우트 설정**:
```typescript
// src/middleware.ts
import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';

const isPublicRoute = createRouteMatcher([
  '/',
  '/sign-in(.*)',
  '/sign-up(.*)',
  '/api/webhooks(.*)',
]);

export default clerkMiddleware(async (auth, request) => {
  if (!isPublicRoute(request)) {
    await auth.protect();
  }
});
```

---

### 3.3 공통 레이아웃 컴포넌트

#### 3.3.1 목적

인증된 사용자 전용 레이아웃 (Header + Sidebar)

#### 3.3.2 파일 경로

- `src/components/layout/authenticated-layout.tsx` (신규 생성)
- `src/components/layout/header.tsx` (신규 생성)
- `src/components/layout/sidebar.tsx` (신규 생성)

#### 3.3.3 구현 스펙

**인증된 레이아웃**:
```tsx
// src/components/layout/authenticated-layout.tsx
'use client';

import { Header } from './header';
import { Sidebar } from './sidebar';

export function AuthenticatedLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <div className="flex flex-1">
        <Sidebar />
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
```

**Header 컴포넌트**:
```tsx
// src/components/layout/header.tsx
'use client';

import { UserButton, useUser } from '@clerk/nextjs';
import Link from 'next/link';

export function Header() {
  const { user } = useUser();

  return (
    <header className="border-b bg-white">
      <div className="flex items-center justify-between px-6 py-4">
        <Link href="/dashboard" className="text-xl font-bold">
          Saju맛피아
        </Link>

        <nav className="flex items-center gap-6">
          <Link href="/dashboard">대시보드</Link>
          <Link href="/subscription">구독 관리</Link>
          <UserButton afterSignOutUrl="/" />
        </nav>
      </div>
    </header>
  );
}
```

**Sidebar 컴포넌트**:
```tsx
// src/components/layout/sidebar.tsx
'use client';

import { useUser } from '@clerk/nextjs';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { getSubscriptionStatus } from '@/features/subscription/lib/api';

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

      {/* 구독 상태 패널 */}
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
```

#### 3.3.4 적용 방법

```tsx
// src/app/(protected)/layout.tsx
import { AuthenticatedLayout } from '@/components/layout/authenticated-layout';

export default function ProtectedLayout({ children }: { children: React.ReactNode }) {
  return <AuthenticatedLayout>{children}</AuthenticatedLayout>;
}
```

#### 3.3.5 shadcn-ui 컴포넌트 추가 필요

현재 설치 완료:
- ✅ Button, Card, Input, Label, Form, Select, Checkbox 등

추가 필요:
```bash
npx shadcn@latest add dialog
npx shadcn@latest add alert
npx shadcn@latest add badge
npx shadcn@latest add skeleton
npx shadcn@latest add progress
```

---

### 3.4 API 클라이언트 확장

#### 3.4.1 목적

Clerk 토큰을 자동으로 포함하여 Backend API 호출

#### 3.4.2 파일 경로

- `src/lib/remote/api-client.ts` (수정)

#### 3.4.3 현재 상태 분석

**기존 구현**: axios 기반 클라이언트 존재

#### 3.4.4 구현 스펙

**Clerk 토큰 인터셉터 추가**:
```typescript
// src/lib/remote/api-client.ts
import axios from 'axios';
import { auth } from '@clerk/nextjs/server';

export const apiClient = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || '',
  headers: {
    'Content-Type': 'application/json',
  },
});

// 요청 인터셉터: Clerk 토큰 자동 추가
apiClient.interceptors.request.use(async (config) => {
  // 서버 사이드에서만 동작
  if (typeof window === 'undefined') {
    const { getToken } = await auth();
    const token = await getToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// 클라이언트 컴포넌트용 훅
export const useApiClient = () => {
  const { getToken } = useAuth(); // @clerk/nextjs

  const client = axios.create({
    baseURL: process.env.NEXT_PUBLIC_API_URL || '',
  });

  client.interceptors.request.use(async (config) => {
    const token = await getToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  });

  return client;
};
```

#### 3.4.5 사용 예시

```typescript
// Server Component
import { apiClient } from '@/lib/remote/api-client';

async function getData() {
  const response = await apiClient.get('/api/saju/analyses');
  return response.data;
}

// Client Component
'use client';
import { useApiClient } from '@/lib/remote/api-client';

function MyComponent() {
  const apiClient = useApiClient();

  const handleSubmit = async () => {
    const response = await apiClient.post('/api/saju/new', data);
  };
}
```

---

### 3.5 React Query 설정

#### 3.5.1 목적

서버 상태 관리 표준화

#### 3.5.2 파일 경로

- `src/app/providers.tsx` (수정)

#### 3.5.3 현재 상태 분석

**확인 필요**: `@tanstack/react-query` 설치 완료 (package.json 확인됨)

#### 3.5.4 구현 스펙

```tsx
// src/app/providers.tsx
'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60 * 1000, // 1분
        retry: 1,
      },
    },
  }));

  return (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  );
}
```

**Root Layout 적용**:
```tsx
// src/app/layout.tsx
import { Providers } from './providers';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
```

---

## 4. 외부 연동 모듈

### 4.1 Clerk 연동

#### 4.1.1 목적

사용자 인증 및 세션 관리

#### 4.1.2 패키지 설치

```bash
npm install @clerk/nextjs svix
```

#### 4.1.3 환경 변수

```bash
# .env.local
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_xxxxx
CLERK_SECRET_KEY=sk_test_xxxxx
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL=/dashboard
NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL=/dashboard
CLERK_WEBHOOK_SECRET=whsec_xxxxx
```

#### 4.1.4 Webhook 엔드포인트

**파일**: `src/app/api/webhooks/clerk/route.ts` (신규 생성)

```typescript
import { Webhook } from 'svix';
import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { WebhookEvent } from '@clerk/nextjs/server';
import { createClient } from '@supabase/supabase-js';

export async function POST(req: Request) {
  const WEBHOOK_SECRET = process.env.CLERK_WEBHOOK_SECRET;

  if (!WEBHOOK_SECRET) {
    throw new Error('CLERK_WEBHOOK_SECRET is not set');
  }

  const headerPayload = await headers();
  const svix_id = headerPayload.get('svix-id');
  const svix_timestamp = headerPayload.get('svix-timestamp');
  const svix_signature = headerPayload.get('svix-signature');

  if (!svix_id || !svix_timestamp || !svix_signature) {
    return NextResponse.json({ error: 'Missing svix headers' }, { status: 400 });
  }

  const payload = await req.json();
  const body = JSON.stringify(payload);

  const wh = new Webhook(WEBHOOK_SECRET);
  let evt: WebhookEvent;

  try {
    evt = wh.verify(body, {
      'svix-id': svix_id,
      'svix-timestamp': svix_timestamp,
      'svix-signature': svix_signature,
    }) as WebhookEvent;
  } catch (err) {
    console.error('Webhook verification failed:', err);
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  switch (evt.type) {
    case 'user.created':
      await supabase.from('users').insert({
        clerk_id: evt.data.id,
        email: evt.data.email_addresses[0]?.email_address,
        tier: 'free',
        test_count: 3,
      });
      break;

    case 'user.updated':
      await supabase.from('users').update({
        email: evt.data.email_addresses[0]?.email_address,
      }).eq('clerk_id', evt.data.id);
      break;

    case 'user.deleted':
      await supabase.from('users').delete().eq('clerk_id', evt.data.id);
      break;
  }

  return NextResponse.json({ message: 'Webhook received' }, { status: 200 });
}
```

#### 4.1.5 Clerk Dashboard 설정

1. [Clerk Dashboard](https://dashboard.clerk.com/) 접속
2. Webhooks 메뉴 → Add Endpoint
3. URL: `https://yourdomain.com/api/webhooks/clerk`
4. Events: `user.created`, `user.updated`, `user.deleted`
5. Save

#### 4.1.6 로컬 개발 테스트

```bash
# Svix CLI 설치
npm install -g svix-cli

# 로컬 터널 연결
svix listen http://localhost:3000/api/webhooks/clerk
```

---

### 4.2 토스페이먼츠 연동

#### 4.2.1 목적

정기 구독 결제 처리

#### 4.2.2 패키지 설치

```bash
npm install @tosspayments/tosspayments-sdk
```

#### 4.2.3 환경 변수

```bash
# .env.local
NEXT_PUBLIC_TOSS_CLIENT_KEY=test_gck_docs_Ovk5rk1EwkEbP0W43n07xlzm
TOSS_SECRET_KEY=test_gsk_docs_OaPz8L5KdmQXkzRz3y47BMw6
```

#### 4.2.4 SDK 래퍼 유틸리티

**파일**: `src/lib/tosspayments/client.ts` (신규 생성)

```typescript
import { loadTossPayments } from '@tosspayments/tosspayments-sdk';

export async function getTossPaymentsClient() {
  const clientKey = process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY!;
  const tossPayments = await loadTossPayments(clientKey);
  return tossPayments;
}
```

**파일**: `src/lib/tosspayments/server.ts` (신규 생성)

```typescript
export function encodeTossSecretKey(): string {
  const secretKey = process.env.TOSS_SECRET_KEY!;
  return Buffer.from(`${secretKey}:`).toString('base64');
}

export async function issueBillingKey(authKey: string, customerKey: string) {
  const encodedKey = encodeTossSecretKey();

  const response = await fetch(
    'https://api.tosspayments.com/v1/billing/authorizations/issue',
    {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${encodedKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ authKey, customerKey }),
    }
  );

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Billing key issuance failed');
  }

  return response.json();
}

export async function chargeAutoPayment(
  billingKey: string,
  customerKey: string,
  amount: number,
  orderId: string,
  orderName: string
) {
  const encodedKey = encodeTossSecretKey();

  const response = await fetch(
    `https://api.tosspayments.com/v1/billing/${billingKey}`,
    {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${encodedKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        customerKey,
        amount,
        orderId,
        orderName,
      }),
    }
  );

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Payment failed');
  }

  return response.json();
}
```

---

### 4.3 Gemini API 연동

#### 4.3.1 목적

사주 분석 텍스트 생성

#### 4.3.2 패키지 설치

```bash
npm install ai @ai-sdk/google
```

#### 4.3.3 환경 변수

```bash
# .env.local
GOOGLE_GENERATIVE_AI_API_KEY=your-api-key-here
```

#### 4.3.4 API 래퍼 유틸리티

**파일**: `src/lib/gemini/client.ts` (신규 생성)

```typescript
import { google } from '@ai-sdk/google';
import { streamText } from 'ai';

export async function generateSajuAnalysis(
  prompt: string,
  modelName: 'gemini-2.5-flash' | 'gemini-2.5-pro' = 'gemini-2.5-flash'
) {
  const systemPrompt = `
당신은 사주와 명리학에 정통한 최고의 전문가입니다.
사용자의 생년월일 정보를 바탕으로, 전통 명리학 이론에 근거하여 사주를 분석해야 합니다.

분석 원칙:
1. 항상 긍정적이고 희망적인 관점에서 서술합니다
2. 사용자가 자신의 삶을 더 나은 방향으로 이끌 수 있도록 조언합니다
3. 명확하고 이해하기 쉬운 문체로 작성합니다
4. 구체적인 근거와 함께 설명합니다

응답 구조:
- 전체 운세 개요
- 사주 팔자 분석
- 오행 균형 분석
- 성격 및 재능
- 연도별 운세
- 조언 및 권고사항
  `.trim();

  return streamText({
    model: google(modelName),
    system: systemPrompt,
    prompt: prompt,
    temperature: 0.7,
    maxTokens: 2000,
  });
}
```

---

## 5. 데이터베이스

### 5.1 Supabase 마이그레이션

#### 5.1.1 목적

프로젝트에 필요한 모든 테이블 생성

#### 5.1.2 파일 경로

- `supabase/migrations/0002_setup_extensions.sql` (신규 생성)
- `supabase/migrations/0003_create_users_table.sql` (신규 생성)
- `supabase/migrations/0004_create_subscriptions_table.sql` (신규 생성)
- `supabase/migrations/0005_create_analyses_table.sql` (신규 생성)
- `supabase/migrations/0006_setup_cron.sql` (신규 생성)

#### 5.1.3 실행 순서

1. Extensions 설치 (0002)
2. Users 테이블 생성 (0003)
3. Subscriptions 테이블 생성 (0004)
4. Analyses 테이블 생성 (0005)
5. Cron Job 설정 (0006)

#### 5.1.4 주요 테이블 스키마 요약

**users 테이블**:
- `clerk_id` (UNIQUE): Clerk 사용자 ID
- `tier`: 'free' | 'pro'
- `test_count`: 잔여 검사 횟수

**subscriptions 테이블**:
- `user_id` (UNIQUE): users 테이블 FK
- `billing_key`: 토스페이먼츠 빌링키
- `status`: 'active' | 'cancelled' | 'inactive' | 'payment_failed'
- `next_billing_date`: 다음 결제일

**analyses 테이블**:
- `user_id`: users 테이블 FK
- `name`, `birth_date`, `birth_time`, `gender`: 검사 정보
- `result`: AI 분석 결과 텍스트

#### 5.1.5 실행 방법

Supabase Dashboard → SQL Editor → 각 파일 내용 복사 후 실행

---

### 5.2 Cron Job 설정

#### 5.2.1 목적

정기 결제 자동 처리 (매일 오전 2시)

#### 5.2.2 파일 경로

- `supabase/migrations/0006_setup_cron.sql` (신규 생성)
- `src/app/api/subscription/process/route.ts` (신규 생성)

#### 5.2.3 환경 변수

```bash
# .env.local
CRON_SECRET=your-secure-random-string
```

#### 5.2.4 API Route 구현

```typescript
// src/app/api/subscription/process/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { chargeAutoPayment } from '@/lib/tosspayments/server';

export async function POST(request: NextRequest) {
  const cronSecret = request.headers.get('x-cron-secret');

  if (cronSecret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const today = new Date().toISOString().split('T')[0];

  const { data: subscriptions } = await supabase
    .from('subscriptions')
    .select('*')
    .eq('status', 'active')
    .lte('next_billing_date', today);

  const results = [];

  for (const subscription of subscriptions || []) {
    try {
      await chargeAutoPayment(
        subscription.billing_key,
        subscription.customer_key,
        9900,
        `ORDER_${Date.now()}_${subscription.id}`,
        'Saju맛피아 Pro 구독'
      );

      // 성공: 다음 결제일 연장, 테스트 횟수 리셋
      await supabase.from('subscriptions').update({
        last_billing_date: new Date().toISOString(),
        next_billing_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      }).eq('id', subscription.id);

      await supabase.from('users').update({
        test_count: 10,
      }).eq('id', subscription.user_id);

      results.push({ subscriptionId: subscription.id, success: true });
    } catch (error: any) {
      // 실패: 구독 해지
      await supabase.from('subscriptions').update({
        status: 'payment_failed',
      }).eq('id', subscription.id);

      await supabase.from('users').update({
        tier: 'free',
        test_count: 0,
      }).eq('id', subscription.user_id);

      results.push({ subscriptionId: subscription.id, success: false, error: error.message });
    }
  }

  return NextResponse.json({ success: true, processed: results.length, results });
}
```

---

## 6. 환경 변수 설정

### 6.1 전체 환경 변수 목록

```bash
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# Clerk
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_xxxxx
CLERK_SECRET_KEY=sk_test_xxxxx
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL=/dashboard
NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL=/dashboard
CLERK_WEBHOOK_SECRET=whsec_xxxxx

# TossPayments
NEXT_PUBLIC_TOSS_CLIENT_KEY=test_gck_docs_xxxxx
TOSS_SECRET_KEY=test_gsk_docs_xxxxx

# Gemini API
GOOGLE_GENERATIVE_AI_API_KEY=your-api-key

# Cron
CRON_SECRET=your-secure-random-string

# Application
NEXT_PUBLIC_BASE_URL=http://localhost:3000
```

### 6.2 .env.example 파일 생성

```bash
# .env.example (Git에 커밋 가능)
# Supabase
NEXT_PUBLIC_SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=

# Clerk
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL=/dashboard
NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL=/dashboard
CLERK_WEBHOOK_SECRET=

# TossPayments
NEXT_PUBLIC_TOSS_CLIENT_KEY=
TOSS_SECRET_KEY=

# Gemini API
GOOGLE_GENERATIVE_AI_API_KEY=

# Cron
CRON_SECRET=

# Application
NEXT_PUBLIC_BASE_URL=http://localhost:3000
```

---

## 7. 우선순위 및 작업 순서

### 7.1 Phase 1: 인증 인프라 (최우선)

**목표**: 모든 페이지 개발의 기반이 되는 인증 시스템 구축

**작업 목록**:
1. Clerk SDK 설치 및 설정
2. Clerk Provider 추가 (`src/app/layout.tsx`)
3. Clerk 미들웨어 설정 (`src/middleware.ts`)
4. 로그인/회원가입 페이지 생성
5. Clerk Webhook 구현 (`src/app/api/webhooks/clerk/route.ts`)
6. Backend Clerk 미들웨어 (`src/backend/middleware/clerk.ts`)
7. 컨텍스트 타입 확장 (`src/backend/hono/context.ts`)

**검증 방법**:
- [ ] 회원가입 → Webhook → Supabase 레코드 생성 확인
- [ ] 로그인 → 세션 유지 확인
- [ ] 보호된 API Route → 인증 필요 확인

**예상 소요 시간**: 4시간

---

### 7.2 Phase 2: 데이터베이스 마이그레이션

**목표**: 모든 테이블 및 인덱스 생성

**작업 목록**:
1. `0002_setup_extensions.sql` 작성 및 실행
2. `0003_create_users_table.sql` 작성 및 실행
3. `0004_create_subscriptions_table.sql` 작성 및 실행
4. `0005_create_analyses_table.sql` 작성 및 실행
5. `0006_setup_cron.sql` 작성 (실행은 배포 후)

**검증 방법**:
- [ ] Supabase Dashboard → Table Editor → 모든 테이블 존재 확인
- [ ] `pg_indexes` 뷰에서 인덱스 확인
- [ ] Trigger 동작 확인 (`updated_at` 자동 업데이트)

**예상 소요 시간**: 2시간

---

### 7.3 Phase 3: 공통 레이아웃 및 UI

**목표**: 모든 페이지에서 사용할 레이아웃 및 컴포넌트

**작업 목록**:
1. shadcn-ui 추가 컴포넌트 설치 (dialog, alert, badge, skeleton, progress)
2. `AuthenticatedLayout` 컴포넌트 작성
3. `Header` 컴포넌트 작성
4. `Sidebar` 컴포넌트 작성
5. `(protected)` 라우트 그룹 레이아웃 적용
6. React Query Provider 설정

**검증 방법**:
- [ ] `/dashboard` 접속 → Header + Sidebar 표시 확인
- [ ] Sidebar 구독 상태 표시 확인
- [ ] 로그아웃 버튼 동작 확인

**예상 소요 시간**: 3시간

---

### 7.4 Phase 4: 외부 API 연동 래퍼

**목표**: 토스페이먼츠, Gemini API 호출 유틸리티

**작업 목록**:
1. 토스페이먼츠 클라이언트/서버 유틸리티 작성
2. Gemini API 클라이언트 유틸리티 작성
3. API 클라이언트에 Clerk 토큰 인터셉터 추가
4. 환경 변수 스키마 확장 (`src/backend/config/index.ts`)
5. 에러 코드 상수 정의 (`src/backend/http/error-codes.ts`)

**검증 방법**:
- [ ] 토스페이먼츠 빌링키 발급 테스트 (테스트 키)
- [ ] Gemini API 텍스트 생성 테스트
- [ ] API 클라이언트에서 Clerk 토큰 포함 확인

**예상 소요 시간**: 3시간

---

### 7.5 Phase 5: Cron Job 설정

**목표**: 정기 결제 자동 처리

**작업 목록**:
1. Cron API Route 작성 (`src/app/api/subscription/process/route.ts`)
2. Supabase Cron 설정 (`0006_setup_cron.sql` 실행)
3. Cron Secret 설정

**검증 방법**:
- [ ] Supabase Dashboard → Database → Cron Jobs → 스케줄 등록 확인
- [ ] 수동 API 호출 → 결제 처리 로직 확인
- [ ] 실제 Cron 실행 후 로그 확인

**예상 소요 시간**: 2시간

---

### 7.6 총 예상 소요 시간

**14시간** (약 2 작업일)

---

## 8. 검증 체크리스트

### 8.1 인증 (Clerk)

- [ ] Clerk SDK 설치 완료
- [ ] `ClerkProvider` 설정 완료
- [ ] 로그인/회원가입 페이지 생성
- [ ] Clerk Webhook 동작 확인 (회원가입 → Supabase 레코드 생성)
- [ ] Backend Clerk 미들웨어 구현
- [ ] 인증 필요 라우트 보호 확인

### 8.2 데이터베이스

- [ ] `users` 테이블 생성 완료
- [ ] `subscriptions` 테이블 생성 완료
- [ ] `analyses` 테이블 생성 완료
- [ ] 인덱스 모두 생성 확인
- [ ] Trigger 동작 확인 (`updated_at`)
- [ ] RLS 비활성화 확인

### 8.3 공통 레이아웃

- [ ] `AuthenticatedLayout` 컴포넌트 작성
- [ ] `Header` 컴포넌트 작성 (UserButton 포함)
- [ ] `Sidebar` 컴포넌트 작성 (구독 상태 패널 포함)
- [ ] shadcn-ui 추가 컴포넌트 설치 (dialog, alert, badge, skeleton, progress)
- [ ] React Query Provider 설정

### 8.4 외부 연동

- [ ] 토스페이먼츠 SDK 설치
- [ ] 토스페이먼츠 유틸리티 작성 (클라이언트/서버)
- [ ] Gemini API SDK 설치 (`ai`, `@ai-sdk/google`)
- [ ] Gemini API 유틸리티 작성
- [ ] API 클라이언트 Clerk 토큰 인터셉터 추가
- [ ] 환경 변수 전체 설정 완료

### 8.5 Cron Job

- [ ] Cron API Route 작성
- [ ] Supabase Cron 설정 완료
- [ ] Cron Secret 설정
- [ ] 수동 호출 테스트 성공

### 8.6 통합 테스트

- [ ] 회원가입 → 로그인 → 대시보드 접속 플로우
- [ ] 인증 없이 보호된 페이지 접근 시도 → 로그인 페이지 리다이렉트
- [ ] 로그아웃 → 홈페이지 리다이렉트
- [ ] API Route에서 `userId` 접근 가능 확인
- [ ] Supabase에서 사용자 데이터 조회 확인

---

## 9. 페이지별 개발 시작 조건

위의 모든 Phase가 완료되면 다음 페이지들을 **병렬로 개발 가능**합니다:

1. **홈 (랜딩페이지)** (`src/app/page.tsx`)
2. **대시보드** (`src/app/(protected)/dashboard/page.tsx`)
3. **새 검사** (`src/app/(protected)/saju/new/page.tsx`)
4. **분석 상세보기** (`src/app/(protected)/saju/result/[id]/page.tsx`)
5. **구독 관리** (`src/app/(protected)/subscription/page.tsx`)
6. **카드 등록** (`src/app/(protected)/subscription/register/page.tsx`)

**각 페이지는**:
- `AuthenticatedLayout` 사용
- `useApiClient()` 또는 서버의 `apiClient` 사용
- React Query 훅 사용
- 공통 shadcn-ui 컴포넌트 사용

**따라서**:
- 파일 conflict 없음
- 독립적인 feature 디렉토리 작업
- 동시 병렬 개발 가능

---

## 10. 문서 마무리

### 10.1 중요 주의사항

1. **오버엔지니어링 금지**: 이 문서에 없는 기능은 추가하지 않습니다.
2. **문서 명시 내용만 구현**: 추측성 기능 추가 시 반드시 문서 업데이트 먼저.
3. **병렬 개발 보장**: 공통 모듈 완성 전까지 페이지 개발 금지.
4. **3회 이상 검증**: 코드 conflict 발생 가능성을 반복 검토.

### 10.2 다음 단계

이 문서의 모든 작업이 완료되면:
1. `/docs/usecases/*/spec.md` 참조하여 페이지별 개발 시작
2. 각 페이지는 독립적인 feature 디렉토리에서 작업
3. 공통 모듈 수정 필요 시 문서 업데이트 필수

---

**문서 작성**: Claude
**검토**: -
**승인**: -
**다음 업데이트**: 공통 모듈 구현 완료 후
