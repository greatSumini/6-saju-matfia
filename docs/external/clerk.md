# Clerk 연동 가이드

## 서비스 개요

Clerk는 Next.js 애플리케이션을 위한 완전한 인증 및 사용자 관리 솔루션입니다. 소셜 로그인(Google, GitHub 등), 이메일/비밀번호 인증, 다단계 인증, 사용자 프로필 관리 등을 제공하며, Next.js 15 App Router와 완벽하게 통합됩니다.

### 주요 기능

- **소셜 로그인**: Google, GitHub, Apple 등 다양한 OAuth 제공자 지원
- **인증 방식**: 이메일/비밀번호, 전화번호, 매직 링크, 다단계 인증(MFA)
- **사용자 관리**: 프로필 편집, 세션 관리, 조직/팀 관리
- **보안**: 세션 토큰, CSRF 보호, Rate Limiting 내장
- **UI 컴포넌트**: 사전 제작된 로그인/회원가입/프로필 UI 제공
- **웹훅**: 실시간 사용자 이벤트 알림 (user.created, user.updated 등)
- **메타데이터**: 사용자별 커스텀 데이터 저장 (public/private/unsafe metadata)

### 지원 환경

- Next.js 15+ (App Router 완벽 지원)
- React 19+
- TypeScript 완전 지원
- Server Components & Client Components 모두 지원

---

## 필수 설정 단계

### 1. Clerk 계정 생성 및 애플리케이션 등록

1. [Clerk Dashboard](https://dashboard.clerk.com) 접속 후 회원가입
2. "Create application" 클릭
3. 애플리케이션 이름 입력 (예: "Saju맛피아")
4. 필요한 로그인 방법 선택 (예: Google, Email)
5. 생성 완료 후 API Keys 페이지로 이동

### 2. API 키 발급

Clerk Dashboard의 **API Keys** 페이지에서 다음 키를 확인:

- **Publishable Key**: 클라이언트 사이드에서 안전하게 노출 가능한 공개 키 (예: `pk_test_...`)
- **Secret Key**: 서버 사이드 전용 비밀 키 (예: `sk_test_...`)

> **중요**: Secret Key는 절대 클라이언트에 노출하지 마세요.

### 3. 환경 변수 설정

프로젝트 루트에 `.env.local` 파일 생성:

```bash
# Clerk API Keys
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
CLERK_SECRET_KEY=sk_test_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

# Clerk 리다이렉션 URL (선택사항)
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL=/dashboard
NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL=/dashboard
```

---

## 설치 및 초기화

### 1. 패키지 설치

```bash
npm install @clerk/nextjs
```

> **버전 호환성**: 2025년 10월 기준 @clerk/nextjs v6.31.9 이상 사용 권장

### 2. ClerkProvider 설정

`app/layout.tsx`에 `ClerkProvider`로 애플리케이션 전체를 감싸세요:

```tsx
// app/layout.tsx
import { ClerkProvider } from '@clerk/nextjs'
import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Saju맛피아',
  description: '구독제 사주분석 웹서비스',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <ClerkProvider>
      <html lang="ko">
        <body>{children}</body>
      </html>
    </ClerkProvider>
  )
}
```

### 3. Middleware 설정

프로젝트 루트(또는 `src/` 디렉토리)에 `middleware.ts` 파일 생성:

```typescript
// middleware.ts
import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server'

// 공개 라우트 정의 (인증 불필요)
const isPublicRoute = createRouteMatcher([
  '/',
  '/sign-in(.*)',
  '/sign-up(.*)',
  '/api/webhooks(.*)', // 웹훅 엔드포인트는 공개
])

export default clerkMiddleware(async (auth, request) => {
  // 공개 라우트가 아닌 경우 인증 필요
  if (!isPublicRoute(request)) {
    await auth.protect()
  }
})

export const config = {
  matcher: [
    // Next.js 내부 파일 및 정적 파일 제외
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    // API 라우트는 항상 실행
    '/(api|trpc)(.*)',
  ],
}
```

> **중요**: `clerkMiddleware()`는 기본적으로 모든 라우트를 공개로 설정합니다. 보호가 필요한 라우트는 명시적으로 `auth.protect()`를 호출해야 합니다.

---

## 인증 UI 페이지 생성

Clerk는 사전 제작된 UI 컴포넌트를 제공합니다.

### 로그인 페이지

```tsx
// app/sign-in/[[...sign-in]]/page.tsx
import { SignIn } from '@clerk/nextjs'

export default function SignInPage() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <SignIn
        appearance={{
          elements: {
            rootBox: 'mx-auto',
            card: 'shadow-lg',
          },
        }}
        routing="path"
        path="/sign-in"
        redirectUrl="/dashboard"
        signUpUrl="/sign-up"
      />
    </div>
  )
}
```

### 회원가입 페이지

```tsx
// app/sign-up/[[...sign-up]]/page.tsx
import { SignUp } from '@clerk/nextjs'

export default function SignUpPage() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <SignUp
        appearance={{
          elements: {
            formButtonPrimary: 'bg-blue-500 hover:bg-blue-600',
            footerActionLink: 'text-blue-500 hover:text-blue-600',
          },
        }}
        routing="path"
        path="/sign-up"
        redirectUrl="/dashboard"
        signInUrl="/sign-in"
      />
    </div>
  )
}
```

---

## Server Component에서 인증 사용

### 1. 사용자 정보 접근

```tsx
// app/dashboard/page.tsx
import { currentUser, auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'

export default async function DashboardPage() {
  // 인증 정보 가져오기 (userId, sessionId 등)
  const { userId } = await auth()

  if (!userId) {
    redirect('/sign-in')
  }

  // 전체 사용자 객체 가져오기
  const user = await currentUser()

  return (
    <div>
      <h1>대시보드</h1>
      <p>User ID: {user?.id}</p>
      <p>이메일: {user?.emailAddresses[0]?.emailAddress}</p>
      <p>이름: {user?.firstName} {user?.lastName}</p>
      <img src={user?.imageUrl} alt="프로필" />
    </div>
  )
}
```

### 2. API Route에서 인증 사용

```typescript
// app/api/user-data/route.ts
import { auth, currentUser } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'

export async function GET() {
  const { userId } = await auth()

  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const user = await currentUser()

  return NextResponse.json({
    userId: user?.id,
    email: user?.emailAddresses[0]?.emailAddress,
    createdAt: user?.createdAt,
  })
}
```

> **성능 고려사항**: `currentUser()`는 Clerk API를 호출하므로 rate limit에 영향을 줍니다. 프로덕션 환경에서는 10초당 100 요청으로 제한됩니다. 가능한 경우 클라이언트에서 `useUser()` 훅을 사용하세요.

---

## Client Component에서 인증 사용

```tsx
'use client'

import { useUser, useAuth, useClerk } from '@clerk/nextjs'
import { useState, useEffect } from 'react'

export default function ClientAuthExample() {
  const { isLoaded, isSignedIn, user } = useUser()
  const { getToken, userId, sessionId } = useAuth()
  const { signOut, openSignIn } = useClerk()
  const [token, setToken] = useState<string | null>(null)

  // 세션 토큰 가져오기 (API 호출 시 사용)
  useEffect(() => {
    async function fetchToken() {
      if (isSignedIn) {
        const token = await getToken()
        setToken(token)
      }
    }
    fetchToken()
  }, [isSignedIn, getToken])

  if (!isLoaded) {
    return <div>로딩 중...</div>
  }

  if (!isSignedIn) {
    return <button onClick={() => openSignIn()}>로그인</button>
  }

  return (
    <div>
      <p>환영합니다, {user.firstName}님!</p>
      <p>User ID: {userId}</p>
      <p>Session: {sessionId}</p>

      {/* 토큰을 사용한 API 호출 예제 */}
      <button
        onClick={async () => {
          const response = await fetch('/api/protected', {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          })
          const data = await response.json()
          console.log(data)
        }}
      >
        보호된 API 호출
      </button>

      <button onClick={() => signOut()}>로그아웃</button>
    </div>
  )
}
```

---

## UI 컴포넌트 사용

### 인증 상태별 조건부 렌더링

```tsx
'use client'

import {
  SignInButton,
  SignUpButton,
  SignedIn,
  SignedOut,
  UserButton,
} from '@clerk/nextjs'

export default function Header() {
  return (
    <header className="flex justify-between items-center p-4">
      <h1>Saju맛피아</h1>

      <div className="flex items-center gap-4">
        {/* 로그아웃 상태일 때 */}
        <SignedOut>
          <SignInButton mode="modal">
            <button className="px-4 py-2 bg-blue-500 text-white rounded">
              로그인
            </button>
          </SignInButton>
          <SignUpButton mode="redirect" redirectUrl="/dashboard">
            <button className="px-4 py-2 bg-green-500 text-white rounded">
              회원가입
            </button>
          </SignUpButton>
        </SignedOut>

        {/* 로그인 상태일 때 */}
        <SignedIn>
          <UserButton
            afterSignOutUrl="/"
            appearance={{
              elements: {
                avatarBox: 'w-10 h-10',
              },
            }}
          />
        </SignedIn>
      </div>
    </header>
  )
}
```

---

## Google OAuth 설정 (프로덕션)

### 개발 환경

개발 환경에서는 Clerk가 제공하는 공유 OAuth 자격증명을 사용하므로 별도 설정이 불필요합니다.

### 프로덕션 환경

1. **Clerk Dashboard 설정**

   - [SSO Connections](https://dashboard.clerk.com/) 페이지로 이동
   - "Add connection" → "For all users" 선택
   - Google 선택
   - "Use custom credentials" 토글 활성화
   - "Authorized Redirect URI" 복사 (예: `https://your-app.com/api/auth/callback`)

2. **Google Cloud Console 설정**

   - [Google Cloud Console](https://console.cloud.google.com/) 접속
   - 프로젝트 생성 또는 기존 프로젝트 선택
   - "APIs & Services" → "Create Credentials" → "OAuth client ID"
   - OAuth 동의 화면 구성 (필요시)
   - Application type: "Web application" 선택
   - "Authorized redirect URIs"에 Clerk에서 복사한 URI 추가
   - "Create" 클릭

3. **Clerk에 자격증명 입력**
   - Google Cloud Console에서 생성된 Client ID와 Client Secret 복사
   - Clerk Dashboard로 돌아가 각 필드에 붙여넣기
   - "Save" 클릭

> **중요**: 프로덕션 환경에서는 Google OAuth 앱의 publishing status를 "In production"으로 설정해야 합니다. 반드시 커스텀 도메인을 사용해야 하며, Vercel의 `*.vercel.app` 도메인은 프로덕션 환경에서 사용할 수 없습니다.

---

## 웹훅 설정

웹훅을 사용하면 사용자 생성, 업데이트, 삭제 등의 이벤트를 실시간으로 받을 수 있습니다.

### 1. 웹훅 엔드포인트 생성

```bash
npm install svix
```

```typescript
// app/api/webhooks/clerk/route.ts
import { Webhook } from 'svix'
import { headers } from 'next/headers'
import { WebhookEvent } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'

export async function POST(req: Request) {
  // Webhook secret을 환경 변수에서 가져오기
  const WEBHOOK_SECRET = process.env.CLERK_WEBHOOK_SECRET

  if (!WEBHOOK_SECRET) {
    throw new Error('CLERK_WEBHOOK_SECRET 환경 변수가 설정되지 않았습니다.')
  }

  // Svix 헤더 가져오기
  const headerPayload = await headers()
  const svix_id = headerPayload.get('svix-id')
  const svix_timestamp = headerPayload.get('svix-timestamp')
  const svix_signature = headerPayload.get('svix-signature')

  if (!svix_id || !svix_timestamp || !svix_signature) {
    return NextResponse.json(
      { error: 'Missing Svix headers' },
      { status: 400 }
    )
  }

  // 요청 본문 가져오기
  const payload = await req.json()
  const body = JSON.stringify(payload)

  // Webhook 검증
  const wh = new Webhook(WEBHOOK_SECRET)
  let evt: WebhookEvent

  try {
    evt = wh.verify(body, {
      'svix-id': svix_id,
      'svix-timestamp': svix_timestamp,
      'svix-signature': svix_signature,
    }) as WebhookEvent
  } catch (err) {
    console.error('Webhook 검증 실패:', err)
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
  }

  // 이벤트 타입별 처리
  const eventType = evt.type

  switch (eventType) {
    case 'user.created':
      const { id, email_addresses, first_name, last_name, image_url } = evt.data
      console.log('새 사용자 생성:', {
        userId: id,
        email: email_addresses[0]?.email_address,
        name: `${first_name} ${last_name}`,
      })

      // 데이터베이스에 사용자 정보 저장
      // await createUserInDatabase({
      //   clerkId: id,
      //   email: email_addresses[0]?.email_address,
      //   firstName: first_name,
      //   lastName: last_name,
      //   imageUrl: image_url,
      // })
      break

    case 'user.updated':
      console.log('사용자 정보 업데이트:', evt.data)
      // await updateUserInDatabase(evt.data)
      break

    case 'user.deleted':
      console.log('사용자 삭제:', evt.data.id)
      // await deleteUserFromDatabase(evt.data.id)
      break

    default:
      console.log(`처리되지 않은 이벤트 타입: ${eventType}`)
  }

  return NextResponse.json({ message: 'Webhook processed' }, { status: 200 })
}
```

### 2. Clerk Dashboard에서 웹훅 설정

1. [Clerk Dashboard](https://dashboard.clerk.com/) → **Webhooks** 페이지로 이동
2. "Add Endpoint" 클릭
3. **Endpoint URL** 입력:
   - 로컬 개발: `https://your-ngrok-url.ngrok.io/api/webhooks/clerk`
   - 프로덕션: `https://your-domain.com/api/webhooks/clerk`
4. **Subscribe to events** 선택 (예: `user.created`, `user.updated`, `user.deleted`)
5. "Create" 클릭
6. **Signing Secret** 복사

### 3. 환경 변수 추가

```bash
# .env.local
CLERK_WEBHOOK_SECRET=whsec_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

### 4. 로컬 개발 시 터널링

웹훅은 로컬 환경에서 직접 동작하지 않으므로 ngrok 사용:

```bash
ngrok http 3000
```

생성된 HTTPS URL을 Clerk Dashboard의 Webhook Endpoint URL에 입력합니다.

---

## 메타데이터 및 커스텀 클레임

### 메타데이터 타입

Clerk는 세 가지 메타데이터를 지원합니다:

- **Public Metadata**: 클라이언트/서버 모두 읽기 가능, 서버에서만 쓰기 가능
- **Private Metadata**: 서버에서만 읽기/쓰기 가능
- **Unsafe Metadata**: 클라이언트/서버 모두 읽기/쓰기 가능 (민감하지 않은 데이터만)

### 메타데이터 설정

```typescript
// app/api/set-metadata/route.ts
import { auth, clerkClient } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'

export async function POST() {
  const { userId } = await auth()

  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const client = await clerkClient()

  // Public Metadata 업데이트
  await client.users.updateUserMetadata(userId, {
    publicMetadata: {
      subscriptionPlan: 'pro',
      remainingTests: 10,
    },
  })

  return NextResponse.json({ success: true })
}
```

### 세션 토큰에 커스텀 클레임 추가

1. **Clerk Dashboard 설정**

   - "Sessions" → "Customize session token" 클릭
   - JSON 형식으로 클레임 추가:

   ```json
   {
     "metadata": "{{user.public_metadata}}"
   }
   ```

2. **TypeScript 타입 정의**

```typescript
// types/clerk.d.ts
export {}

declare global {
  interface CustomJwtSessionClaims {
    metadata?: {
      subscriptionPlan?: string
      remainingTests?: number
    }
  }
}
```

3. **Server Component에서 사용**

```typescript
// app/dashboard/page.tsx
import { auth } from '@clerk/nextjs/server'

export default async function DashboardPage() {
  const { sessionClaims } = await auth()
  const metadata = sessionClaims?.metadata

  return (
    <div>
      <h1>구독 플랜: {metadata?.subscriptionPlan}</h1>
      <p>남은 검사 횟수: {metadata?.remainingTests}</p>
    </div>
  )
}
```

> **주의**:
> - 세션 토큰은 약 60초마다 새로고침됩니다. 메타데이터 변경사항이 즉시 반영되지 않을 수 있습니다.
> - 세션 토큰 크기는 1.2KB로 제한됩니다. 이를 초과하면 쿠키가 설정되지 않아 앱이 정상 동작하지 않습니다.

---

## 역할 기반 접근 제어 (RBAC)

### 1. Middleware에서 역할 확인

```typescript
// middleware.ts
import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'

const isAdminRoute = createRouteMatcher(['/admin(.*)'])

export default clerkMiddleware(async (auth, request) => {
  const { userId, sessionClaims } = await auth()

  if (isAdminRoute(request)) {
    if (!userId) {
      const signInUrl = new URL('/sign-in', request.url)
      signInUrl.searchParams.set('redirect_url', request.url)
      return NextResponse.redirect(signInUrl)
    }

    // 역할 확인
    if (sessionClaims?.metadata?.role !== 'admin') {
      return NextResponse.redirect(new URL('/unauthorized', request.url))
    }
  }
})
```

### 2. Server Component에서 역할 확인

```typescript
// app/admin/page.tsx
import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'

export default async function AdminPage() {
  const { sessionClaims } = await auth()

  if (sessionClaims?.metadata?.role !== 'admin') {
    redirect('/unauthorized')
  }

  return <div>관리자 페이지</div>
}
```

---

## 주요 주의사항 및 베스트 프랙티스

### 보안

1. **Next.js 버전 관리**

   - Next.js 15.2.3 이상 사용 필수 (CVE-2025-29927 취약점 패치)
   - 다층 인증 구현 (Middleware + Server Component + Database Level)
   - 모든 데이터 접근 지점에서 인증 검증

2. **환경 변수 보안**

   - `CLERK_SECRET_KEY`는 절대 클라이언트에 노출하지 않기
   - `.env.local`을 `.gitignore`에 추가

3. **웹훅 보안**
   - Svix 서명 검증 필수
   - 웹훅 엔드포인트는 공개 라우트로 설정 (`isPublicRoute`에 포함)
   - Svix IP 화이트리스트 적용 고려

### 성능

1. **Rate Limiting**

   - 프로덕션: Frontend API는 10초당 1,000 요청
   - Backend API (currentUser 포함): 10초당 100 요청
   - `currentUser()`는 API 호출이므로 가능한 클라이언트의 `useUser()` 사용
   - 메타데이터는 1.2KB 이하로 유지

2. **세션 토큰**
   - JWT 토큰은 60초마다 자동 갱신
   - 토큰 만료 시간: 60초
   - 강제 새로고침: `session.reload()` 사용

### 개발

1. **웹훅 테스트**

   - 로컬 개발 시 ngrok, localhost.run 등 터널링 서비스 사용
   - Clerk Dashboard에서 웹훅 이벤트 재전송 가능

2. **타입 안전성**

   - `CustomJwtSessionClaims` 인터페이스로 커스텀 클레임 타입 정의
   - TypeScript strict mode 활성화 권장

3. **에러 처리**
   - `auth()` 호출 시 `clerkMiddleware()`가 설정되지 않으면 에러 발생
   - `ClerkProvider`로 앱을 감싸지 않으면 "ClerkInstanceContext not found" 에러

### 프로덕션 체크리스트

- [ ] Next.js 15.2.3 이상 사용
- [ ] `CLERK_SECRET_KEY` 환경 변수 설정
- [ ] Google OAuth 커스텀 자격증명 설정 (프로덕션 환경)
- [ ] 웹훅 서명 검증 구현
- [ ] 보호된 라우트에 `auth.protect()` 적용
- [ ] Rate Limiting 모니터링
- [ ] 세션 토큰 크기 확인 (1.2KB 이하)
- [ ] 에러 로깅 및 모니터링 설정

---

## Step-by-Step 구현 가이드

### 1단계: 프로젝트 초기 설정 (5분)

```bash
# 1. Clerk SDK 설치
npm install @clerk/nextjs

# 2. 환경 변수 파일 생성
cat > .env.local << EOF
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=your_publishable_key
CLERK_SECRET_KEY=your_secret_key
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL=/dashboard
NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL=/dashboard
EOF
```

### 2단계: ClerkProvider 설정 (5분)

```tsx
// app/layout.tsx
import { ClerkProvider } from '@clerk/nextjs'

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <ClerkProvider>
      <html lang="ko">
        <body>{children}</body>
      </html>
    </ClerkProvider>
  )
}
```

### 3단계: Middleware 설정 (10분)

```typescript
// middleware.ts
import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server'

const isPublicRoute = createRouteMatcher([
  '/',
  '/sign-in(.*)',
  '/sign-up(.*)',
  '/api/webhooks(.*)',
])

export default clerkMiddleware(async (auth, request) => {
  if (!isPublicRoute(request)) {
    await auth.protect()
  }
})

export const config = {
  matcher: [
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
  ],
}
```

### 4단계: 인증 UI 페이지 생성 (10분)

```bash
# 디렉토리 생성
mkdir -p app/sign-in/[[...sign-in]]
mkdir -p app/sign-up/[[...sign-up]]
```

```tsx
// app/sign-in/[[...sign-in]]/page.tsx
import { SignIn } from '@clerk/nextjs'

export default function SignInPage() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <SignIn routing="path" path="/sign-in" />
    </div>
  )
}
```

```tsx
// app/sign-up/[[...sign-up]]/page.tsx
import { SignUp } from '@clerk/nextjs'

export default function SignUpPage() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <SignUp routing="path" path="/sign-up" />
    </div>
  )
}
```

### 5단계: 보호된 대시보드 페이지 생성 (10분)

```tsx
// app/dashboard/page.tsx
import { currentUser } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'

export default async function DashboardPage() {
  const user = await currentUser()

  if (!user) {
    redirect('/sign-in')
  }

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold">대시보드</h1>
      <p>환영합니다, {user.firstName}님!</p>
      <p>이메일: {user.emailAddresses[0]?.emailAddress}</p>
    </div>
  )
}
```

### 6단계: Google OAuth 설정 (15분)

1. Clerk Dashboard → SSO Connections → Google 선택
2. "Use custom credentials" 활성화 (프로덕션만)
3. Google Cloud Console에서 OAuth Client ID 생성
4. Authorized Redirect URI 추가
5. Client ID/Secret을 Clerk에 입력

### 7단계: 웹훅 설정 (20분)

```bash
# Svix 패키지 설치
npm install svix
```

```typescript
// app/api/webhooks/clerk/route.ts
import { Webhook } from 'svix'
import { headers } from 'next/headers'
import { NextResponse } from 'next/server'

export async function POST(req: Request) {
  const WEBHOOK_SECRET = process.env.CLERK_WEBHOOK_SECRET
  const headerPayload = await headers()
  const payload = await req.json()
  const body = JSON.stringify(payload)

  const wh = new Webhook(WEBHOOK_SECRET!)
  const evt = wh.verify(body, {
    'svix-id': headerPayload.get('svix-id')!,
    'svix-timestamp': headerPayload.get('svix-timestamp')!,
    'svix-signature': headerPayload.get('svix-signature')!,
  })

  console.log('Webhook event:', evt)
  return NextResponse.json({ message: 'OK' })
}
```

### 8단계: 테스트 (10분)

1. 개발 서버 실행: `npm run dev`
2. 회원가입 테스트: `http://localhost:3000/sign-up`
3. 로그인 테스트: `http://localhost:3000/sign-in`
4. 보호된 페이지 접근: `http://localhost:3000/dashboard`
5. 로그아웃 후 대시보드 접근 시 리다이렉트 확인

---

## 관련 공식 문서 링크

- [Clerk 공식 문서](https://clerk.com/docs)
- [Next.js Quickstart (App Router)](https://clerk.com/docs/quickstarts/nextjs)
- [Clerk SDK 레퍼런스](https://clerk.com/docs/reference/nextjs/overview)
- [웹훅 가이드](https://clerk.com/docs/webhooks/overview)
- [Google OAuth 설정](https://clerk.com/docs/authentication/social-connections/google)
- [메타데이터 가이드](https://clerk.com/docs/users/metadata)
- [세션 토큰 커스터마이징](https://clerk.com/docs/backend-requests/custom-session-token)
- [Clerk GitHub 예제](https://github.com/clerk/clerk-nextjs-app-quickstart)
- [Svix Webhook 문서](https://docs.svix.com/)
- [Clerk Dashboard](https://dashboard.clerk.com/)

---

## 문제 해결

### 1. "auth() was called but clerkMiddleware() not detected"

**원인**: `middleware.ts`가 누락되었거나 경로가 잘못됨

**해결**: 프로젝트 루트에 `middleware.ts` 파일이 있는지 확인

### 2. "ClerkInstanceContext not found"

**원인**: `ClerkProvider`로 앱을 감싸지 않음

**해결**: `app/layout.tsx`에서 `ClerkProvider` 확인

### 3. currentUser()가 undefined 반환

**원인**: 세션이 만료되었거나 인증되지 않은 상태

**해결**: `auth()`로 먼저 `userId` 확인 후 `currentUser()` 호출

### 4. 웹훅이 로컬에서 동작하지 않음

**원인**: 로컬 서버는 외부에서 접근 불가

**해결**: ngrok 등 터널링 서비스 사용

### 5. Rate Limit 에러 (422)

**원인**: 10초당 100 요청 초과 (Backend API)

**해결**: `currentUser()` 호출 최소화, 클라이언트의 `useUser()` 사용

---

## 프로젝트 적용 예시 (Saju맛피아)

### 요구사항에 따른 구현

```typescript
// app/(authenticated)/layout.tsx
import { currentUser } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import Header from '@/components/layout/header'
import Sidebar from '@/components/layout/sidebar'

export default async function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const user = await currentUser()

  if (!user) {
    redirect('/sign-in')
  }

  return (
    <div className="flex h-screen">
      <Sidebar />
      <div className="flex-1 flex flex-col">
        <Header user={user} />
        <main className="flex-1 overflow-auto p-8">{children}</main>
      </div>
    </div>
  )
}
```

```tsx
// components/layout/header.tsx
'use client'

import { UserButton } from '@clerk/nextjs'
import Link from 'next/link'

export default function Header({ user }: { user: any }) {
  return (
    <header className="flex justify-between items-center p-4 border-b">
      <Link href="/dashboard">
        <h1 className="text-xl font-bold">Saju맛피아</h1>
      </Link>
      <nav className="flex items-center gap-4">
        <Link href="/dashboard">대시보드</Link>
        <Link href="/subscription">구독관리</Link>
        <UserButton afterSignOutUrl="/" />
      </nav>
    </header>
  )
}
```

이제 Clerk 연동을 위한 모든 준비가 완료되었습니다! 🎉