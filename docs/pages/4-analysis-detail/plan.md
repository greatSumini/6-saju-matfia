# 분석 상세보기 페이지 구현 계획

**버전**: 1.0
**작성일**: 2025-10-26
**페이지**: `/saju/result/[id]` (분석 상세보기)
**담당 기능**: 완료된 사주 분석 결과 상세 조회

---

## 목차

1. [페이지 개요](#1-페이지-개요)
2. [파일 구조](#2-파일-구조)
3. [컴포넌트 계층 구조](#3-컴포넌트-계층-구조)
4. [Backend API 설계](#4-backend-api-설계)
5. [데이터 표시 및 포맷팅](#5-데이터-표시-및-포맷팅)
6. [마크다운 렌더링](#6-마크다운-렌더링)
7. [에러 처리](#7-에러-처리)
8. [구현 체크리스트](#8-구현-체크리스트)

---

## 1. 페이지 개요

### 1.1 목적

완료된 사주 분석 결과를 상세하게 확인하는 페이지입니다. 사용자가 입력한 검사 정보와 AI가 생성한 분석 텍스트를 표시합니다.

### 1.2 주요 기능

- 분석 ID로 특정 분석 결과 조회
- 입력 정보 요약 패널 표시 (이름, 생년월일, 출생시간, 성별)
- AI 생성 분석 결과 표시 (마크다운 포맷)
- 검사 일시 및 사용된 AI 모델 정보 표시
- 권한 확인 (본인의 분석만 조회 가능)
- 404/403 에러 처리

### 1.3 접근 권한

- **인증 필수**: 로그인된 사용자만 접근 가능
- **소유권 확인**: 분석을 생성한 사용자만 조회 가능
- **공개 불가**: URL을 알아도 타인의 분석 접근 불가

---

## 2. 파일 구조

### 2.1 Frontend (Page)

```
src/app/(protected)/saju/result/[id]/
├── page.tsx                    # Server Component (메인 페이지)
└── loading.tsx                 # 로딩 상태 UI (선택사항)
```

### 2.2 Frontend (Components)

```
src/features/saju/components/
├── analysis-info-card.tsx      # 입력 정보 요약 카드
├── analysis-result-section.tsx # AI 분석 결과 섹션
└── markdown-viewer.tsx         # 마크다운 렌더링 컴포넌트
```

### 2.3 Backend (API)

```
src/features/saju/backend/
├── route.ts                    # Hono 라우터 정의
├── service.ts                  # Supabase 조회 로직
├── schema.ts                   # 요청/응답 스키마
└── error.ts                    # 에러 코드 정의
```

### 2.4 Library (Client DTO)

```
src/features/saju/lib/
├── dto.ts                      # Backend 스키마 재노출
└── types.ts                    # 클라이언트 타입 정의
```

---

## 3. 컴포넌트 계층 구조

### 3.1 페이지 컴포넌트 트리

```
page.tsx (Server Component)
├── AuthenticatedLayout
│   ├── Header
│   └── Sidebar
├── PageHeader
│   ├── PageTitle: "{이름}님의 사주 분석 결과"
│   └── PageDescription: "생년월일: {날짜}"
├── AnalysisInfoCard (Client Component)
│   ├── 이름, 생년월일, 출생시간, 성별
│   ├── 검사 일시 (포맷: "2025년 10월 26일 오후 3시 30분")
│   └── 모델 뱃지 (Badge: "Gemini 2.5 Flash" / "Gemini 2.5 Pro")
├── AnalysisResultSection (Client Component)
│   └── MarkdownViewer (result 텍스트 렌더링)
└── ActionButtons
    └── Button: "목록으로 돌아가기" → /dashboard
```

### 3.2 컴포넌트 책임

#### 3.2.1 `page.tsx` (Server Component)

**책임**:
- URL 파라미터에서 `id` 추출
- Backend API 호출하여 분석 데이터 조회
- 권한 확인 (userId 매칭)
- 404/403 에러 처리
- 데이터 전달 및 레이아웃 구성

**구현**:
```tsx
// src/app/(protected)/saju/result/[id]/page.tsx
import { notFound } from 'next/navigation';
import { auth } from '@clerk/nextjs/server';
import { getAnalysisById } from '@/features/saju/backend/service';
import { AnalysisInfoCard } from '@/features/saju/components/analysis-info-card';
import { AnalysisResultSection } from '@/features/saju/components/analysis-result-section';

export default async function AnalysisDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { userId } = await auth();

  if (!userId) {
    throw new Error('Unauthorized');
  }

  const analysis = await getAnalysisById(id, userId);

  if (!analysis) {
    notFound();
  }

  return (
    <div className="container mx-auto max-w-4xl py-8 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">{analysis.name}님의 사주 분석 결과</h1>
        <p className="text-muted-foreground mt-2">
          생년월일: {new Date(analysis.birthDate).toLocaleDateString('ko-KR')}
        </p>
      </div>

      <AnalysisInfoCard analysis={analysis} />
      <AnalysisResultSection result={analysis.result} />

      <div className="flex justify-center">
        <Button asChild variant="outline">
          <Link href="/dashboard">목록으로 돌아가기</Link>
        </Button>
      </div>
    </div>
  );
}
```

#### 3.2.2 `AnalysisInfoCard` (Client Component)

**책임**:
- 입력 정보 요약 표시
- 검사 일시 포맷팅 (date-fns 사용)
- 모델 뱃지 표시

**Props**:
```typescript
type AnalysisInfoCardProps = {
  analysis: {
    name: string;
    birthDate: string;
    birthTime: string | null;
    isTimeUnknown: boolean;
    gender: 'male' | 'female';
    createdAt: string;
    model: 'gemini-2.5-flash' | 'gemini-2.5-pro';
  };
};
```

**구현**:
```tsx
'use client';

import { format } from 'date-fns';
import { ko } from 'date-fns/locale';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export function AnalysisInfoCard({ analysis }: AnalysisInfoCardProps) {
  const formattedDate = format(new Date(analysis.createdAt), 'PPP p', { locale: ko });
  const modelName = analysis.model === 'gemini-2.5-flash'
    ? 'Gemini 2.5 Flash'
    : 'Gemini 2.5 Pro';

  return (
    <Card>
      <CardHeader>
        <CardTitle>검사 정보</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-2">
        <div>
          <p className="text-sm text-muted-foreground">이름</p>
          <p className="font-medium">{analysis.name}</p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">성별</p>
          <p className="font-medium">{analysis.gender === 'male' ? '남성' : '여성'}</p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">생년월일</p>
          <p className="font-medium">
            {new Date(analysis.birthDate).toLocaleDateString('ko-KR')}
          </p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">출생시간</p>
          <p className="font-medium">
            {analysis.isTimeUnknown
              ? '모름'
              : analysis.birthTime || '-'}
          </p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">검사 일시</p>
          <p className="font-medium">{formattedDate}</p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">사용 모델</p>
          <Badge variant="secondary">{modelName}</Badge>
        </div>
      </CardContent>
    </Card>
  );
}
```

#### 3.2.3 `AnalysisResultSection` (Client Component)

**책임**:
- AI 생성 분석 결과 표시
- 마크다운 렌더링

**Props**:
```typescript
type AnalysisResultSectionProps = {
  result: string;
};
```

**구현**:
```tsx
'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MarkdownViewer } from './markdown-viewer';

export function AnalysisResultSection({ result }: AnalysisResultSectionProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>분석 결과</CardTitle>
      </CardHeader>
      <CardContent>
        <MarkdownViewer content={result} />
      </CardContent>
    </Card>
  );
}
```

#### 3.2.4 `MarkdownViewer` (Client Component)

**책임**:
- 마크다운 텍스트를 HTML로 렌더링
- XSS 방지 (sanitize)
- 스타일링 적용

**Props**:
```typescript
type MarkdownViewerProps = {
  content: string;
};
```

**구현** (react-markdown 사용):
```tsx
'use client';

import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

export function MarkdownViewer({ content }: MarkdownViewerProps) {
  return (
    <div className="prose prose-neutral dark:prose-invert max-w-none">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>
        {content}
      </ReactMarkdown>
    </div>
  );
}
```

---

## 4. Backend API 설계

### 4.1 API 엔드포인트

#### 4.1.1 분석 조회

**Endpoint**: `GET /api/saju/analyses/:id`

**설명**: 특정 분석 ID로 분석 결과 조회 (권한 확인 포함)

**요청 헤더**:
```
Authorization: Bearer {Clerk JWT Token}
```

**응답 성공** (200 OK):
```json
{
  "id": "uuid-analysis-id",
  "name": "홍길동",
  "birthDate": "1990-01-01",
  "birthTime": "12:00",
  "isTimeUnknown": false,
  "gender": "male",
  "result": "# 전체 운세 개요\n\n당신의 사주는...",
  "model": "gemini-2.5-flash",
  "createdAt": "2025-10-26T15:30:00.000Z"
}
```

**응답 실패**:
- `404 Not Found`: 분석 ID가 존재하지 않음
  ```json
  {
    "error": {
      "code": "ANALYSIS_NOT_FOUND",
      "message": "분석을 찾을 수 없습니다."
    }
  }
  ```
- `403 Forbidden`: 본인의 분석이 아님
  ```json
  {
    "error": {
      "code": "FORBIDDEN",
      "message": "접근 권한이 없습니다."
    }
  }
  ```
- `401 Unauthorized`: 인증되지 않은 사용자
  ```json
  {
    "error": {
      "code": "UNAUTHORIZED",
      "message": "인증이 필요합니다."
    }
  }
  ```

### 4.2 Backend 구현

#### 4.2.1 스키마 정의 (`src/features/saju/backend/schema.ts`)

```typescript
import { z } from 'zod';

export const analysisDetailResponseSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  birthDate: z.string(), // ISO 8601 date string
  birthTime: z.string().nullable(),
  isTimeUnknown: z.boolean(),
  gender: z.enum(['male', 'female']),
  result: z.string(),
  model: z.enum(['gemini-2.5-flash', 'gemini-2.5-pro']),
  createdAt: z.string(), // ISO 8601 datetime string
});

export type AnalysisDetailResponse = z.infer<typeof analysisDetailResponseSchema>;
```

#### 4.2.2 에러 코드 정의 (`src/features/saju/backend/error.ts`)

```typescript
export const SajuErrorCodes = {
  ANALYSIS_NOT_FOUND: 'ANALYSIS_NOT_FOUND',
  FORBIDDEN: 'FORBIDDEN',
  UNAUTHORIZED: 'UNAUTHORIZED',
} as const;

export type SajuErrorCode = typeof SajuErrorCodes[keyof typeof SajuErrorCodes];
```

#### 4.2.3 서비스 로직 (`src/features/saju/backend/service.ts`)

```typescript
import type { SupabaseClient } from '@supabase/supabase-js';
import type { AnalysisDetailResponse } from './schema';

export async function getAnalysisById(
  supabase: SupabaseClient,
  analysisId: string,
  userId: string,
): Promise<AnalysisDetailResponse | null> {
  // 1. 분석 데이터 조회 (JOIN으로 user 확인)
  const { data, error } = await supabase
    .from('analyses')
    .select(`
      id,
      name,
      birth_date,
      birth_time,
      is_time_unknown,
      gender,
      result,
      created_at,
      users!inner (
        clerk_id
      )
    `)
    .eq('id', analysisId)
    .single();

  if (error || !data) {
    return null;
  }

  // 2. 권한 확인 (본인의 분석인지)
  if (data.users.clerk_id !== userId) {
    return null;
  }

  // 3. 응답 데이터 포맷팅
  return {
    id: data.id,
    name: data.name,
    birthDate: data.birth_date,
    birthTime: data.birth_time,
    isTimeUnknown: data.is_time_unknown,
    gender: data.gender,
    result: data.result,
    model: 'gemini-2.5-flash', // TODO: DB에서 조회 (현재 스키마에 없음)
    createdAt: data.created_at,
  };
}
```

**주의**: 현재 `analyses` 테이블에 `model` 컬럼이 없습니다. 다음 마이그레이션에 추가 필요합니다:

```sql
-- supabase/migrations/0007_add_model_to_analyses.sql
ALTER TABLE analyses ADD COLUMN model TEXT NOT NULL DEFAULT 'gemini-2.5-flash';
COMMENT ON COLUMN analyses.model IS '사용된 AI 모델';
```

#### 4.2.4 라우터 정의 (`src/features/saju/backend/route.ts`)

```typescript
import type { Hono } from 'hono';
import type { AppEnv } from '@/backend/hono/context';
import { withClerkAuth, requireAuth } from '@/backend/middleware/clerk';
import { getSupabase, getUserId } from '@/backend/hono/context';
import { success, failure, respond } from '@/backend/http/response';
import { getAnalysisById } from './service';
import { SajuErrorCodes } from './error';

export const registerSajuRoutes = (app: Hono<AppEnv>) => {
  // 인증 미들웨어 적용
  app.use('/api/saju/*', withClerkAuth(), requireAuth());

  // 분석 상세 조회
  app.get('/api/saju/analyses/:id', async (c) => {
    const analysisId = c.req.param('id');
    const userId = getUserId(c);
    const supabase = getSupabase(c);

    if (!userId) {
      return respond(c, failure(401, SajuErrorCodes.UNAUTHORIZED, '인증이 필요합니다.'));
    }

    const analysis = await getAnalysisById(supabase, analysisId, userId);

    if (!analysis) {
      // 404 또는 403 (구분하지 않음 - 보안상 동일하게 처리)
      return respond(
        c,
        failure(404, SajuErrorCodes.ANALYSIS_NOT_FOUND, '분석을 찾을 수 없습니다.'),
      );
    }

    return respond(c, success(analysis));
  });
};
```

**참고**: 404와 403을 구분하지 않는 이유는 보안상 타인의 분석 ID 존재 여부를 노출하지 않기 위함입니다.

---

## 5. 데이터 표시 및 포맷팅

### 5.1 날짜/시간 포맷팅

**라이브러리**: `date-fns` (이미 프로젝트에 포함)

**포맷 규칙**:
- 검사 일시: `"2025년 10월 26일 오후 3시 30분"` (PPP p 포맷)
- 생년월일: `"1990년 1월 1일"` (toLocaleDateString)

**구현**:
```typescript
import { format } from 'date-fns';
import { ko } from 'date-fns/locale';

const formattedDateTime = format(new Date(createdAt), 'PPP p', { locale: ko });
// "2025년 10월 26일 오후 3:30"

const formattedDate = new Date(birthDate).toLocaleDateString('ko-KR');
// "1990. 1. 1."
```

### 5.2 성별 표시

**매핑**:
- `"male"` → `"남성"`
- `"female"` → `"여성"`

**구현**:
```typescript
const genderLabel = gender === 'male' ? '남성' : '여성';
```

### 5.3 모델 뱃지

**매핑**:
- `"gemini-2.5-flash"` → `"Gemini 2.5 Flash"` (Secondary 뱃지)
- `"gemini-2.5-pro"` → `"Gemini 2.5 Pro"` (Primary 뱃지)

**구현**:
```tsx
<Badge variant={model === 'gemini-2.5-pro' ? 'default' : 'secondary'}>
  {model === 'gemini-2.5-flash' ? 'Gemini 2.5 Flash' : 'Gemini 2.5 Pro'}
</Badge>
```

### 5.4 출생시간 표시

**규칙**:
- `isTimeUnknown === true` → `"모름"`
- `birthTime === null` → `"-"`
- `birthTime !== null` → 시간 표시 (예: `"12:00"`)

**구현**:
```typescript
const timeDisplay = isTimeUnknown
  ? '모름'
  : birthTime || '-';
```

---

## 6. 마크다운 렌더링

### 6.1 라이브러리 선택

**선택**: `react-markdown` + `remark-gfm`

**이유**:
- React 친화적
- GitHub Flavored Markdown (GFM) 지원
- XSS 자동 방지
- 커스터마이징 가능

**설치**:
```bash
npm install react-markdown remark-gfm
```

### 6.2 스타일링

**Tailwind Typography Plugin 사용**:

**설치**:
```bash
npm install -D @tailwindcss/typography
```

**tailwind.config.js 수정**:
```javascript
module.exports = {
  plugins: [
    require('@tailwindcss/typography'),
  ],
};
```

**적용**:
```tsx
<div className="prose prose-neutral dark:prose-invert max-w-none">
  <ReactMarkdown remarkPlugins={[remarkGfm]}>
    {content}
  </ReactMarkdown>
</div>
```

**스타일 특징**:
- `prose`: 기본 타이포그래피 스타일
- `prose-neutral`: 중립적인 색상 (회색 계열)
- `dark:prose-invert`: 다크 모드 대응
- `max-w-none`: 최대 너비 제한 없음 (카드 너비에 맞춤)

### 6.3 XSS 방지

**react-markdown은 기본적으로 HTML을 이스케이프 처리**하므로 별도 sanitize 불필요합니다.

단, 만약 `rehype-raw` 플러그인을 사용하여 HTML을 허용할 경우 `rehype-sanitize`를 함께 사용해야 합니다. (본 프로젝트에서는 불필요)

---

## 7. 에러 처리

### 7.1 404 에러 (분석 없음)

**시나리오**:
- 존재하지 않는 분석 ID로 접근
- 타인의 분석 ID로 접근 (권한 없음)

**처리 방법**:
```tsx
// page.tsx
import { notFound } from 'next/navigation';

export default async function AnalysisDetailPage({ params }) {
  const { id } = await params;
  const analysis = await getAnalysisById(id, userId);

  if (!analysis) {
    notFound(); // Next.js 기본 404 페이지 표시
  }

  // ...
}
```

**커스텀 404 페이지** (선택사항):
```tsx
// src/app/(protected)/saju/result/[id]/not-found.tsx
export default function AnalysisNotFound() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[400px] space-y-4">
      <h1 className="text-2xl font-bold">분석을 찾을 수 없습니다</h1>
      <p className="text-muted-foreground">
        존재하지 않거나 접근 권한이 없는 분석입니다.
      </p>
      <Button asChild>
        <Link href="/dashboard">목록으로 돌아가기</Link>
      </Button>
    </div>
  );
}
```

### 7.2 403 에러 (권한 없음)

**현재 설계**: 404와 동일하게 처리 (보안상 ID 존재 여부 노출 방지)

**대안**: 명확히 구분하려면 별도 처리 가능
```typescript
// service.ts
export async function getAnalysisById(
  supabase: SupabaseClient,
  analysisId: string,
  userId: string,
): Promise<{ data: AnalysisDetailResponse | null; error: 'NOT_FOUND' | 'FORBIDDEN' | null }> {
  const { data, error } = await supabase
    .from('analyses')
    .select('...')
    .eq('id', analysisId)
    .single();

  if (error || !data) {
    return { data: null, error: 'NOT_FOUND' };
  }

  if (data.users.clerk_id !== userId) {
    return { data: null, error: 'FORBIDDEN' };
  }

  return { data: formattedData, error: null };
}
```

**판단**: MVP에서는 404로 통일 권장

### 7.3 401 에러 (인증 없음)

**처리**:
- Next.js Middleware에서 `/sign-in`으로 자동 리다이렉트
- Backend API에서도 이중 검증 (401 응답)

### 7.4 로딩 상태

**선택사항**: `loading.tsx` 파일 생성

```tsx
// src/app/(protected)/saju/result/[id]/loading.tsx
import { Skeleton } from '@/components/ui/skeleton';

export default function AnalysisDetailLoading() {
  return (
    <div className="container mx-auto max-w-4xl py-8 space-y-6">
      <Skeleton className="h-12 w-3/4" />
      <Skeleton className="h-6 w-1/2" />
      <Skeleton className="h-64 w-full" />
      <Skeleton className="h-96 w-full" />
    </div>
  );
}
```

---

## 8. 구현 체크리스트

### 8.1 Backend

- [ ] **마이그레이션**: `analyses` 테이블에 `model` 컬럼 추가
  - [ ] SQL 파일 작성 (`supabase/migrations/0007_add_model_to_analyses.sql`)
  - [ ] Supabase Dashboard에서 실행
  - [ ] 기존 레코드는 `'gemini-2.5-flash'` 기본값 설정

- [ ] **스키마 정의** (`src/features/saju/backend/schema.ts`)
  - [ ] `analysisDetailResponseSchema` 작성
  - [ ] `AnalysisDetailResponse` 타입 export

- [ ] **에러 코드** (`src/features/saju/backend/error.ts`)
  - [ ] `ANALYSIS_NOT_FOUND` 정의
  - [ ] `FORBIDDEN` 정의 (선택사항)
  - [ ] `UNAUTHORIZED` 정의

- [ ] **서비스 로직** (`src/features/saju/backend/service.ts`)
  - [ ] `getAnalysisById` 함수 구현
  - [ ] Supabase JOIN 쿼리로 user 확인
  - [ ] 권한 검증 (clerk_id 매칭)
  - [ ] 데이터 포맷팅

- [ ] **라우터** (`src/features/saju/backend/route.ts`)
  - [ ] `GET /api/saju/analyses/:id` 엔드포인트 추가
  - [ ] 인증 미들웨어 적용
  - [ ] 404/403 에러 응답 처리

- [ ] **Hono 앱 등록** (`src/backend/hono/app.ts`)
  - [ ] `registerSajuRoutes(app)` 호출 추가 (아직 없는 경우)

### 8.2 Frontend (Components)

- [ ] **AnalysisInfoCard** (`src/features/saju/components/analysis-info-card.tsx`)
  - [ ] Props 타입 정의
  - [ ] Card 레이아웃 (2열 그리드)
  - [ ] 날짜/시간 포맷팅 (date-fns)
  - [ ] 성별 라벨 매핑
  - [ ] 모델 뱃지 표시

- [ ] **AnalysisResultSection** (`src/features/saju/components/analysis-result-section.tsx`)
  - [ ] Props 타입 정의
  - [ ] Card 레이아웃
  - [ ] MarkdownViewer 호출

- [ ] **MarkdownViewer** (`src/features/saju/components/markdown-viewer.tsx`)
  - [ ] react-markdown 설치 (`npm install react-markdown remark-gfm`)
  - [ ] @tailwindcss/typography 설치 (`npm install -D @tailwindcss/typography`)
  - [ ] tailwind.config.js 플러그인 추가
  - [ ] prose 스타일 적용
  - [ ] remarkGfm 플러그인 활성화

### 8.3 Frontend (Page)

- [ ] **Page** (`src/app/(protected)/saju/result/[id]/page.tsx`)
  - [ ] Server Component로 구현
  - [ ] URL 파라미터 추출 (`params.id`)
  - [ ] Clerk auth() 호출
  - [ ] getAnalysisById 함수 호출
  - [ ] notFound() 처리
  - [ ] 레이아웃 및 컴포넌트 배치
  - [ ] "목록으로 돌아가기" 버튼

- [ ] **Not Found Page** (`src/app/(protected)/saju/result/[id]/not-found.tsx`) (선택사항)
  - [ ] 커스텀 404 UI
  - [ ] "목록으로 돌아가기" 버튼

- [ ] **Loading Page** (`src/app/(protected)/saju/result/[id]/loading.tsx`) (선택사항)
  - [ ] Skeleton UI

### 8.4 Library (DTO)

- [ ] **DTO** (`src/features/saju/lib/dto.ts`)
  - [ ] Backend 스키마 재노출
  ```typescript
  export {
    analysisDetailResponseSchema,
    type AnalysisDetailResponse
  } from '../backend/schema';
  ```

### 8.5 의존성 설치

- [ ] **react-markdown**
  ```bash
  npm install react-markdown remark-gfm
  ```

- [ ] **@tailwindcss/typography**
  ```bash
  npm install -D @tailwindcss/typography
  ```

- [ ] **tailwind.config.js 수정**
  ```javascript
  plugins: [require('@tailwindcss/typography')]
  ```

### 8.6 테스트

- [ ] **성공 케이스**
  - [ ] 본인의 분석 ID로 접근 → 상세보기 표시
  - [ ] 입력 정보 모두 정확히 표시
  - [ ] 마크다운 렌더링 정상 동작
  - [ ] 날짜/시간 포맷 정확

- [ ] **실패 케이스**
  - [ ] 존재하지 않는 ID → 404 페이지
  - [ ] 타인의 분석 ID → 404 페이지 (403 대신)
  - [ ] 비로그인 상태 → /sign-in 리다이렉트

- [ ] **UI/UX**
  - [ ] 모바일 반응형 확인
  - [ ] 다크 모드 확인 (prose-invert)
  - [ ] 긴 텍스트 스크롤 확인
  - [ ] "목록으로 돌아가기" 버튼 동작

### 8.7 코드 리뷰

- [ ] DRY 원칙 준수 확인
- [ ] 타입 안전성 확인 (any 사용 금지)
- [ ] 에러 처리 누락 확인
- [ ] 공통 컴포넌트 재사용 확인
- [ ] 코드 스타일 가이드 준수 (ESLint, Prettier)

---

## 9. 기존 코드베이스와의 충돌 방지

### 9.1 확인 완료 사항

- ✅ `AuthenticatedLayout` 이미 구현됨
- ✅ `Header`, `Sidebar` 컴포넌트 존재
- ✅ Backend 컨텍스트 타입 (`AppEnv`, `AppContext`) 정의 완료
- ✅ 공통 HTTP 응답 헬퍼 (`success`, `failure`, `respond`) 존재
- ✅ Clerk 미들웨어 (`withClerkAuth`, `requireAuth`) 구현 완료

### 9.2 충돌 가능성 없음

본 페이지는 **신규 feature**이므로 기존 코드와 충돌하지 않습니다.

**주의사항**:
- `src/features/saju/` 디렉토리가 아직 없으므로 전체 생성
- `src/backend/hono/app.ts`에서 `registerSajuRoutes` 호출만 추가하면 됨
- 마이그레이션 파일 번호는 기존 파일 확인 후 결정

---

## 10. 추가 고려사항

### 10.1 공유 기능 (향후 확장)

**선택사항**: 분석 결과 공유 링크 생성 기능

**구현 아이디어**:
- 공개 토큰 생성 (UUID)
- `/saju/result/share/:token` 경로로 접근 가능
- 권한 없이 조회 가능 (단, 토큰 알아야 접근 가능)

**현재 MVP에서는 제외**

### 10.2 PDF 다운로드 (향후 확장)

**선택사항**: 분석 결과 PDF 변환 및 다운로드

**라이브러리**: `@react-pdf/renderer` 또는 서버 사이드 PDF 생성

**현재 MVP에서는 제외**

### 10.3 소셜 공유 (향후 확장)

**선택사항**: 분석 결과 이미지로 변환하여 SNS 공유

**라이브러리**: `html-to-image` 또는 서버 사이드 이미지 생성

**현재 MVP에서는 제외**

---

## 11. 문서 참조

### 11.1 관련 문서

- [PRD 문서](/docs/prd.md) - 3.2.3 분석 상세보기
- [Userflow 문서](/docs/userflow.md) - 3. 무료 사용자 검사 플로우 (단계 9)
- [Database 설계](/docs/database.md) - `analyses` 테이블 스키마
- [UC-002: 사주 검사](/docs/usecases/2-saju-analysis/spec.md) - 단계 6: 분석 상세보기
- [공통 모듈 작업 계획](/docs/common-modules.md) - Backend/Frontend 공통 모듈

### 11.2 외부 참조

- [react-markdown 문서](https://github.com/remarkjs/react-markdown)
- [Tailwind Typography 플러그인](https://tailwindcss.com/docs/typography-plugin)
- [date-fns 문서](https://date-fns.org/)
- [Next.js Dynamic Routes](https://nextjs.org/docs/app/building-your-application/routing/dynamic-routes)
- [Next.js Error Handling](https://nextjs.org/docs/app/building-your-application/routing/error-handling)

---

## 12. 예상 소요 시간

| 작업 | 예상 시간 |
|------|----------|
| Backend 구현 (서비스 + 라우터 + 스키마) | 2시간 |
| Frontend 컴포넌트 (3개) | 2시간 |
| 페이지 구현 및 통합 | 1시간 |
| 마이그레이션 및 테스트 | 1시간 |
| **총합** | **6시간** |

---

## 13. 변경 이력

| 버전 | 날짜 | 작성자 | 변경 내용 |
|------|------|--------|-----------|
| 1.0 | 2025-10-26 | Claude | 초기 작성 |

---

**문서 작성**: Claude
**검토**: -
**승인**: -
**다음 업데이트**: 구현 완료 후
