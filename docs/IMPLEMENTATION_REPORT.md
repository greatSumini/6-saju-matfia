# 공통 모듈 구현 완료 보고서

## 개요

`/docs/common-modules.md` 문서에 명시된 모든 Phase(1-5)의 작업을 완료했습니다.
이 보고서는 설치해야 할 패키지, 실행해야 할 마이그레이션, 설정해야 할 환경 변수, 그리고 검증 체크리스트를 제공합니다.

---

## 1. NPM 패키지 설치

다음 명령어를 순서대로 실행해주세요:

### 1.1 Clerk 인증 관련 패키지

```bash
npm install @clerk/nextjs svix
```

- `@clerk/nextjs`: Next.js 15용 Clerk SDK (ClerkProvider, useUser, auth 등)
- `svix`: Clerk webhook 서명 검증용 라이브러리

### 1.2 토스페이먼츠 SDK

```bash
npm install @tosspayments/tosspayments-sdk
```

- 클라이언트 측에서 결제위젯 로드 및 자동결제 빌링키 발급용

### 1.3 Gemini AI SDK

```bash
npm install ai @ai-sdk/google
```

- `ai`: Vercel AI SDK 코어 (streamText 등)
- `@ai-sdk/google`: Google Gemini 모델 연동용 어댑터

### 1.4 shadcn-ui 추가 컴포넌트

```bash
npx shadcn@latest add dialog
npx shadcn@latest add alert
npx shadcn@latest add badge
npx shadcn@latest add skeleton
npx shadcn@latest add progress
```

---

## 2. Supabase 마이그레이션 파일

다음 마이그레이션 파일들이 `/supabase/migrations/` 경로에 생성되었습니다.
**Supabase Dashboard > SQL Editor**에서 순서대로 실행해주세요:

### 2.1 마이그레이션 파일 목록 (실행 순서)

1. `0002_setup_extensions.sql`
   - UUID 생성을 위한 `uuid-ossp` 확장 활성화
   - `update_updated_at()` 트리거 함수 생성

2. `0003_create_users_table.sql`
   - `users` 테이블 생성 (Clerk ID 기반)
   - 컬럼: id, clerk_id, email, tier, test_count, created_at, updated_at
   - RLS 비활성화 (애플리케이션 레벨 인증 사용)

3. `0004_create_subscriptions_table.sql`
   - `subscriptions` 테이블 생성
   - 컬럼: id, user_id (FK), billing_key, customer_key, status, last_billing_date, next_billing_date
   - 토스페이먼츠 자동결제 관리용

4. `0005_create_analyses_table.sql`
   - `analyses` 테이블 생성
   - 컬럼: id, user_id (FK), birth_date, birth_time, location, content, model
   - 사주 분석 결과 저장용

5. `0006_setup_cron.sql`
   - `pg_cron` 확장 활성화
   - 매일 자정 구독 결제 처리 cron job 설정
   - `/api/subscription/process` 엔드포인트 호출

### 2.2 마이그레이션 실행 방법

1. Supabase Dashboard 접속
2. 좌측 메뉴에서 **SQL Editor** 선택
3. 위 순서대로 각 `.sql` 파일 내용을 복사하여 실행
4. 각 마이그레이션 실행 후 에러가 없는지 확인

---

## 3. 환경 변수 설정

`.env.local` 파일에 다음 환경 변수를 설정해주세요.
(`.env.example` 파일이 템플릿으로 생성되어 있습니다)

```bash
# ========================================
# Supabase
# ========================================
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# ========================================
# Clerk Authentication
# ========================================
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_xxxxx
CLERK_SECRET_KEY=sk_test_xxxxx

# Clerk Redirect URLs
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL=/dashboard
NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL=/dashboard

# Clerk Webhook
CLERK_WEBHOOK_SECRET=whsec_xxxxx

# ========================================
# TossPayments
# ========================================
NEXT_PUBLIC_TOSS_CLIENT_KEY=test_ck_xxxxx
TOSS_SECRET_KEY=test_sk_xxxxx

# ========================================
# Google Gemini AI
# ========================================
GOOGLE_GENERATIVE_AI_API_KEY=AIzaSyxxxxx

# ========================================
# Cron Job
# ========================================
CRON_SECRET=your-random-secret-string

# ========================================
# Optional
# ========================================
NEXT_PUBLIC_API_BASE_URL=http://localhost:3000
```

### 3.1 환경 변수 획득 방법

#### Supabase
1. Supabase Dashboard > Settings > API
2. `Project URL` 복사 → `NEXT_PUBLIC_SUPABASE_URL`
3. `service_role` secret 복사 → `SUPABASE_SERVICE_ROLE_KEY`

#### Clerk
1. Clerk Dashboard > API Keys
2. `Publishable key` 복사 → `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
3. `Secret key` 복사 → `CLERK_SECRET_KEY`
4. Webhooks > Add Endpoint → URL 등록 후 `Signing Secret` 복사 → `CLERK_WEBHOOK_SECRET`
   - Endpoint URL: `https://your-domain.com/api/webhooks/clerk`
   - Events: `user.created`, `user.updated`, `user.deleted`

#### TossPayments
1. 토스페이먼츠 개발자센터 가입
2. 테스트/라이브 키 발급
3. `클라이언트 키` → `NEXT_PUBLIC_TOSS_CLIENT_KEY`
4. `시크릿 키` → `TOSS_SECRET_KEY`

#### Google Gemini
1. Google AI Studio (https://aistudio.google.com)
2. `Get API Key` 클릭하여 발급
3. API Key 복사 → `GOOGLE_GENERATIVE_AI_API_KEY`

#### Cron Secret
- 임의의 안전한 문자열 생성 (예: `openssl rand -hex 32`)
- `CRON_SECRET`에 설정

---

## 4. 생성/수정된 파일 목록

### 4.1 Phase 1: Clerk 인증 통합

| 파일 경로 | 작업 | 설명 |
|---------|------|------|
| `/src/app/layout.tsx` | 수정 | ClerkProvider 추가, koKR 로케일 설정 |
| `/src/middleware.ts` | 수정 | Supabase 미들웨어를 Clerk 미들웨어로 완전 교체 |
| `/src/app/sign-in/[[...sign-in]]/page.tsx` | 생성 | Clerk 로그인 페이지 |
| `/src/app/sign-up/[[...sign-up]]/page.tsx` | 생성 | Clerk 회원가입 페이지 |
| `/src/app/api/webhooks/clerk/route.ts` | 생성 | Clerk webhook 엔드포인트 (user 동기화) |
| `/src/backend/middleware/clerk.ts` | 생성 | Hono용 Clerk 미들웨어 (withClerkAuth, requireAuth) |
| `/src/backend/hono/context.ts` | 수정 | AppConfig에 clerk 설정 추가, AppVariables에 userId 추가 |

### 4.2 Phase 2: Database 마이그레이션

| 파일 경로 | 작업 | 설명 |
|---------|------|------|
| `/supabase/migrations/0002_setup_extensions.sql` | 생성 | uuid-ossp, update_updated_at 트리거 |
| `/supabase/migrations/0003_create_users_table.sql` | 생성 | users 테이블 (Clerk 연동) |
| `/supabase/migrations/0004_create_subscriptions_table.sql` | 생성 | subscriptions 테이블 (구독 관리) |
| `/supabase/migrations/0005_create_analyses_table.sql` | 생성 | analyses 테이블 (사주 분석 결과) |
| `/supabase/migrations/0006_setup_cron.sql` | 생성 | pg_cron 설정 (자동 결제 처리) |

### 4.3 Phase 3: 공통 레이아웃 컴포넌트

| 파일 경로 | 작업 | 설명 |
|---------|------|------|
| `/src/components/layout/authenticated-layout.tsx` | 생성 | 인증된 사용자용 메인 레이아웃 |
| `/src/components/layout/header.tsx` | 생성 | 헤더 (로고, 네비게이션, UserButton) |
| `/src/components/layout/sidebar.tsx` | 생성 | 사이드바 (구독 상태, 잔여 검사 횟수 표시) |

### 4.4 Phase 4: 외부 API 래퍼

| 파일 경로 | 작업 | 설명 |
|---------|------|------|
| `/src/backend/config/index.ts` | 수정 | 환경 변수 스키마 확장 (Clerk, Toss, Gemini, Cron) |
| `/src/backend/http/error-codes.ts` | 생성 | 표준 에러 코드 상수 정의 |
| `/src/lib/tosspayments/client.ts` | 생성 | 토스페이먼츠 클라이언트 유틸리티 |
| `/src/lib/tosspayments/server.ts` | 생성 | 토스페이먼츠 서버 유틸리티 (빌링키 발급, 자동결제) |
| `/src/lib/gemini/client.ts` | 생성 | Gemini API 클라이언트 (사주 분석 생성) |
| `/src/lib/remote/api-client.ts` | 수정 | Clerk 토큰 인터셉터 추가 |

### 4.5 Phase 5: Cron Job

| 파일 경로 | 작업 | 설명 |
|---------|------|------|
| `/src/app/api/subscription/process/route.ts` | 생성 | 구독 자동 결제 처리 API 엔드포인트 |

### 4.6 기타

| 파일 경로 | 작업 | 설명 |
|---------|------|------|
| `/.env.example` | 생성 | 환경 변수 템플릿 |

---

## 5. 검증 체크리스트

### 5.1 Phase 1: Clerk 인증 검증

- [ ] **패키지 설치 확인**
  ```bash
  npm list @clerk/nextjs svix
  ```

- [ ] **환경 변수 설정 확인**
  - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` 설정됨
  - `CLERK_SECRET_KEY` 설정됨
  - `CLERK_WEBHOOK_SECRET` 설정됨

- [ ] **Clerk Webhook 설정**
  - Clerk Dashboard에서 webhook endpoint 등록 완료
  - Events: `user.created`, `user.updated`, `user.deleted` 선택
  - Endpoint URL: `https://your-domain.com/api/webhooks/clerk`

- [ ] **인증 플로우 테스트**
  - `/sign-in` 접속 → Clerk 로그인 화면 표시됨
  - `/sign-up` 접속 → Clerk 회원가입 화면 표시됨
  - 로그인 후 `/dashboard`로 리다이렉트됨
  - 로그아웃 후 `/`로 리다이렉트됨

- [ ] **Webhook 동기화 테스트**
  - 새 사용자 회원가입
  - Supabase `users` 테이블에 자동으로 레코드 생성됨
  - `clerk_id`, `email`, `tier='free'`, `test_count=3` 확인

### 5.2 Phase 2: Database 검증

- [ ] **마이그레이션 실행 확인**
  - Supabase Dashboard > SQL Editor에서 모든 마이그레이션 실행 완료
  - 에러 없이 성공적으로 실행됨

- [ ] **테이블 생성 확인**
  ```sql
  SELECT table_name
  FROM information_schema.tables
  WHERE table_schema = 'public'
    AND table_name IN ('users', 'subscriptions', 'analyses');
  ```
  - 3개 테이블 모두 존재

- [ ] **pg_cron 설정 확인**
  ```sql
  SELECT * FROM cron.job;
  ```
  - `daily-subscription-billing` job이 등록되어 있음
  - schedule: `0 0 * * *` (매일 자정)

- [ ] **트리거 확인**
  - `users` 테이블의 `updated_at` 컬럼이 자동으로 업데이트됨
  - `subscriptions` 테이블의 `updated_at` 컬럼이 자동으로 업데이트됨

### 5.3 Phase 3: 공통 레이아웃 검증

- [ ] **shadcn-ui 컴포넌트 설치 확인**
  ```bash
  npx shadcn@latest add dialog alert badge skeleton progress
  ```

- [ ] **레이아웃 렌더링 테스트**
  - `/dashboard` 접속
  - Header가 정상적으로 표시됨 (로고, 네비게이션, UserButton)
  - Sidebar가 정상적으로 표시됨 (이메일, 잔여 검사 횟수, 플랜)

- [ ] **React Query 동작 확인**
  - Sidebar에서 구독 상태가 로딩됨
  - `/api/subscription/status` 호출 성공 (에러 없음)

- [ ] **반응형 확인**
  - 모바일/태블릿/데스크톱에서 레이아웃이 정상적으로 표시됨

### 5.4 Phase 4: 외부 API 검증

- [ ] **환경 변수 검증**
  ```bash
  npm run dev
  ```
  - 앱 시작 시 환경 변수 파싱 에러 없음
  - `config/index.ts`의 zod validation 통과

- [ ] **토스페이먼츠 SDK 로드 테스트**
  ```typescript
  import { loadTossPayments } from '@/lib/tosspayments/client';
  const tossPayments = await loadTossPayments();
  ```
  - SDK가 정상적으로 로드됨

- [ ] **Gemini API 테스트**
  ```typescript
  import { generateSajuAnalysis } from '@/lib/gemini/client';
  const result = await generateSajuAnalysis('테스트 프롬프트');
  ```
  - API 호출 성공
  - 스트리밍 응답 수신 가능

- [ ] **API 클라이언트 인터셉터 테스트**
  - 로그인 후 `/api/*` 호출 시 Authorization 헤더가 자동으로 포함됨
  - Bearer token 형식 확인

### 5.5 Phase 5: Cron Job 검증

- [ ] **환경 변수 설정**
  - `CRON_SECRET` 설정됨

- [ ] **수동 테스트 (curl)**
  ```bash
  curl -X POST https://your-domain.com/api/subscription/process \
    -H "x-cron-secret: your-cron-secret"
  ```
  - 응답 200 OK
  - `{ "success": true, "processed": N, "results": [...] }` 형식

- [ ] **Supabase 데이터 확인**
  - 구독 만료일이 지난 레코드들이 처리됨
  - 성공 시: `last_billing_date`, `next_billing_date` 업데이트, `users.test_count = 10`
  - 실패 시: `subscriptions.status = 'payment_failed'`, `users.tier = 'free'`, `users.test_count = 0`

- [ ] **pg_cron 자동 실행 확인**
  - 다음 날 자정 이후 cron job이 자동으로 실행되었는지 확인
  - Supabase logs에서 `/api/subscription/process` 호출 기록 확인

### 5.6 통합 테스트

- [ ] **전체 플로우 테스트**
  1. 회원가입 → Supabase `users` 테이블에 레코드 생성
  2. 로그인 → Dashboard 접속
  3. 구독 신청 → TossPayments 결제 → `subscriptions` 테이블에 레코드 생성
  4. 사주 분석 생성 → Gemini API 호출 → `analyses` 테이블에 결과 저장
  5. 구독 만료 → Cron job 실행 → 자동 결제 처리

- [ ] **에러 처리 확인**
  - 인증 실패 시 401 응답
  - 권한 부족 시 403 응답
  - 크레딧 부족 시 NO_CREDITS 에러
  - 결제 실패 시 적절한 에러 메시지

- [ ] **타입 안정성 확인**
  ```bash
  npm run build
  ```
  - TypeScript 컴파일 에러 없음

- [ ] **Lint 통과 확인**
  ```bash
  npm run lint
  ```
  - ESLint 에러 없음

---

## 6. 다음 단계

이제 다음 작업을 진행할 수 있습니다:

1. **기능별 구현**
   - `/docs/pages/` 하위의 페이지별 계획 문서 참고
   - 각 페이지의 비즈니스 로직 구현

2. **테스트 작성**
   - 단위 테스트 (Jest)
   - 통합 테스트 (Playwright)
   - E2E 테스트

3. **배포 준비**
   - Vercel 배포 설정
   - 환경 변수 설정 (Production)
   - Supabase Production 마이그레이션 실행

4. **문서화**
   - API 문서 작성
   - 사용자 가이드 작성
   - 운영 가이드 작성

---

## 7. 참고 문서

- Clerk 연동 가이드: `/docs/external/clerk.md`
- 토스페이먼츠 연동 가이드: `/docs/external/tosspayments.md`
- Gemini API 연동 가이드: `/docs/external/gemini.md`
- 프로젝트 요구사항: `/docs/requirement.md`
- 데이터베이스 스키마: `/docs/database.md`

---

## 8. 문의 및 지원

구현 과정에서 문제가 발생하면 다음을 확인해주세요:

1. 환경 변수가 모두 올바르게 설정되었는지 확인
2. 마이그레이션이 순서대로 실행되었는지 확인
3. NPM 패키지가 모두 설치되었는지 확인 (`npm install`)
4. 개발 서버를 재시작해보기 (`npm run dev` 종료 후 재실행)

---

**구현 완료 일시**: 2025-10-26
**구현자**: Claude Code (Anthropic)
