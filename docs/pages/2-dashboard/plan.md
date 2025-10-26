# 대시보드 (분석 목록) 페이지 구현 계획

**페이지 경로**: `/dashboard`
**버전**: 1.0
**작성일**: 2025-10-26
**담당 Feature**: `dashboard` (신규 feature 디렉토리)

---

## 목차

1. [페이지 개요](#1-페이지-개요)
2. [파일 구조](#2-파일-구조)
3. [컴포넌트 계층 구조](#3-컴포넌트-계층-구조)
4. [Backend API 설계](#4-backend-api-설계)
5. [상태 관리 (React Query)](#5-상태-관리-react-query)
6. [UI/UX 요구사항](#6-uiux-요구사항)
7. [검색 및 페이지네이션](#7-검색-및-페이지네이션)
8. [성능 최적화](#8-성능-최적화)
9. [에러 처리](#9-에러-처리)
10. [구현 체크리스트](#10-구현-체크리스트)

---

## 1. 페이지 개요

### 1.1 목적
- 사용자의 사주 분석 이력을 조회하고 관리하는 메인 대시보드
- 검색 및 페이지네이션을 통한 효율적인 이력 탐색
- 특정 분석 결과로의 빠른 접근 제공

### 1.2 핵심 기능
1. **분석 이력 목록 표시**: 최신순으로 정렬된 카드 그리드
2. **검색 기능**: 검사자 이름으로 필터링
3. **페이지네이션**: 20개 단위 페이징
4. **빈 상태 처리**: 검사 내역 없을 때 안내 UI
5. **상세보기 이동**: 카드 클릭 시 `/saju/result/[id]` 이동

### 1.3 사용자 플로우
```
[로그인 완료] → [대시보드 진입] → [검사 내역 확인]
    ↓
[검색/필터링] → [특정 카드 클릭] → [분석 상세보기]
```

---

## 2. 파일 구조

### 2.1 Frontend (App Router)
```
src/app/(protected)/dashboard/
├── page.tsx                    # 대시보드 메인 페이지 (Client Component)
└── loading.tsx                 # 로딩 스켈레톤 UI (선택사항)
```

### 2.2 Feature 디렉토리
```
src/features/dashboard/
├── components/
│   ├── analysis-card.tsx              # 개별 분석 카드 컴포넌트
│   ├── analysis-grid.tsx              # 카드 그리드 레이아웃
│   ├── search-bar.tsx                 # 검색 입력 컴포넌트
│   ├── empty-state.tsx                # 빈 상태 UI
│   └── pagination-controls.tsx        # 페이지네이션 버튼
├── hooks/
│   ├── use-analyses.ts                # 분석 목록 조회 React Query 훅
│   └── use-analysis-search.ts         # 검색 상태 관리 훅
├── backend/
│   ├── route.ts                       # Hono 라우터 (GET /api/dashboard/analyses)
│   ├── service.ts                     # Supabase 조회 로직
│   ├── schema.ts                      # 요청/응답 Zod 스키마
│   └── error.ts                       # 대시보드 에러 코드
└── lib/
    └── dto.ts                         # 클라이언트에서 사용할 DTO 재노출
```

### 2.3 공통 레이아웃 활용
- `src/components/layout/authenticated-layout.tsx` 사용
- `src/components/layout/header.tsx` 사용
- `src/components/layout/sidebar.tsx` 사용

---

## 3. 컴포넌트 계층 구조

### 3.1 페이지 구조
```tsx
<AuthenticatedLayout>
  <DashboardPage>                        {/* page.tsx */}
    <div className="container">
      <PageHeader />                     {/* 제목 + 설명 */}
      <SearchBar />                      {/* 검색 입력 */}

      {isLoading && <AnalysisGridSkeleton />}
      {isEmpty && <EmptyState />}
      {hasData && (
        <>
          <AnalysisGrid>                 {/* 카드 그리드 */}
            {analyses.map(analysis => (
              <AnalysisCard key={analysis.id} analysis={analysis} />
            ))}
          </AnalysisGrid>
          <PaginationControls />         {/* 페이지네이션 */}
        </>
      )}
    </div>
  </DashboardPage>
</AuthenticatedLayout>
```

### 3.2 컴포넌트 상세

#### 3.2.1 `AnalysisCard`
**목적**: 개별 분석 결과를 카드 형태로 표시

**Props**:
```typescript
interface AnalysisCardProps {
  analysis: {
    id: string;
    name: string;
    birthDate: string;
    birthTime: string | null;
    gender: 'male' | 'female';
    createdAt: string;
    model: 'gemini-2.5-flash' | 'gemini-2.5-pro';
  };
}
```

**UI 요소**:
- 검사자 이름 (제목, font-semibold text-lg)
- 생년월일 (text-gray-600 text-sm)
- 검사 일시 (상대 시간, 예: "3일 전")
- 모델 뱃지 (Free: gray, Pro: blue)
- Hover 효과 (border + shadow 변경)
- 클릭 시 `/saju/result/[id]` 이동

**shadcn-ui 컴포넌트**: `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `Badge`

#### 3.2.2 `AnalysisGrid`
**목적**: 카드를 반응형 그리드로 배치

**Layout**:
```tsx
<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
  {children}
</div>
```

#### 3.2.3 `SearchBar`
**목적**: 검사자 이름 검색

**Features**:
- Debounce 500ms
- 실시간 필터링
- 검색어 하이라이트 (선택사항)
- Clear 버튼

**shadcn-ui 컴포넌트**: `Input`

**State**:
```typescript
const [searchQuery, setSearchQuery] = useState('');
const debouncedSearch = useDebounce(searchQuery, 500);
```

#### 3.2.4 `EmptyState`
**목적**: 검사 내역 없을 때 안내

**UI 요소**:
- 일러스트레이션 (picsum.photos 또는 lucide-react 아이콘)
- "아직 검사 내역이 없습니다" 메시지
- "첫 사주 분석을 시작해보세요" CTA 버튼 → `/saju/new`

**shadcn-ui 컴포넌트**: `Button`

#### 3.2.5 `PaginationControls`
**목적**: 페이지 이동 버튼

**UI 요소**:
- 이전 페이지 버튼
- 페이지 번호 버튼 (최대 5개 표시)
- 다음 페이지 버튼
- 첫/마지막 페이지에서 비활성화

**shadcn-ui 컴포넌트**: `Button`

---

## 4. Backend API 설계

### 4.1 분석 목록 조회 API

#### 4.1.1 엔드포인트
```
GET /api/dashboard/analyses
```

#### 4.1.2 인증
- Clerk 미들웨어 적용 (`withClerkAuth()`, `requireAuth()`)
- `userId` 컨텍스트에서 추출

#### 4.1.3 Query Parameters
```typescript
// src/features/dashboard/backend/schema.ts
import { z } from 'zod';

export const GetAnalysesQuerySchema = z.object({
  search: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export type GetAnalysesQuery = z.infer<typeof GetAnalysesQuerySchema>;
```

#### 4.1.4 응답 스키마
```typescript
// src/features/dashboard/backend/schema.ts
export const AnalysisItemSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  birthDate: z.string(), // ISO 8601 날짜
  birthTime: z.string().nullable(),
  gender: z.enum(['male', 'female']),
  createdAt: z.string(), // ISO 8601 timestamp
  model: z.enum(['gemini-2.5-flash', 'gemini-2.5-pro']),
});

export const GetAnalysesResponseSchema = z.object({
  analyses: z.array(AnalysisItemSchema),
  total: z.number().int().min(0),
  hasMore: z.boolean(),
});

export type AnalysisItem = z.infer<typeof AnalysisItemSchema>;
export type GetAnalysesResponse = z.infer<typeof GetAnalysesResponseSchema>;
```

#### 4.1.5 Service 로직
```typescript
// src/features/dashboard/backend/service.ts
import type { SupabaseClient } from '@supabase/supabase-js';
import type { HandlerResult } from '@/backend/http/response';
import { success, failure } from '@/backend/http/response';
import { ErrorCodes } from '@/backend/http/error-codes';
import type { GetAnalysesQuery, GetAnalysesResponse } from './schema';

export async function getAnalysesByUserId(
  supabase: SupabaseClient,
  userId: string,
  query: GetAnalysesQuery,
): Promise<HandlerResult<GetAnalysesResponse, string>> {
  try {
    // 총 개수 조회 (검색 조건 포함)
    const countQuery = supabase
      .from('analyses')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId);

    if (query.search) {
      countQuery.ilike('name', `%${query.search}%`);
    }

    const { count, error: countError } = await countQuery;

    if (countError) {
      return failure(500, ErrorCodes.INTERNAL_ERROR, '분석 개수 조회 중 오류가 발생했습니다.');
    }

    const total = count || 0;

    // 분석 목록 조회
    const analysesQuery = supabase
      .from('analyses')
      .select('id, name, birth_date, birth_time, gender, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .range(query.offset, query.offset + query.limit - 1);

    if (query.search) {
      analysesQuery.ilike('name', `%${query.search}%`);
    }

    const { data: analyses, error: analysesError } = await analysesQuery;

    if (analysesError) {
      return failure(500, ErrorCodes.INTERNAL_ERROR, '분석 목록 조회 중 오류가 발생했습니다.');
    }

    // 사용자의 tier 조회 (모델 정보를 위해)
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('tier')
      .eq('id', userId)
      .single();

    if (userError) {
      return failure(500, ErrorCodes.INTERNAL_ERROR, '사용자 정보 조회 중 오류가 발생했습니다.');
    }

    // 각 분석 결과에 모델 정보 추가
    const model = user.tier === 'pro' ? 'gemini-2.5-pro' : 'gemini-2.5-flash';
    const analysesWithModel = (analyses || []).map(analysis => ({
      id: analysis.id,
      name: analysis.name,
      birthDate: analysis.birth_date,
      birthTime: analysis.birth_time,
      gender: analysis.gender,
      createdAt: analysis.created_at,
      model,
    }));

    return success({
      analyses: analysesWithModel,
      total,
      hasMore: query.offset + query.limit < total,
    });
  } catch (error) {
    return failure(500, ErrorCodes.INTERNAL_ERROR, '예상치 못한 오류가 발생했습니다.');
  }
}
```

**주의사항**:
- `user_id` 는 Clerk의 `userId` 가 아니라 Supabase `users.id` (UUID)
- Clerk `userId` → Supabase `users.clerk_id` 로 조회 후 `users.id` 획득 필요
- 또는 컨텍스트에 Supabase `user_id` 직접 주입 (미들웨어에서 처리)

**수정된 Service 로직** (Clerk ID → Supabase User ID 변환):
```typescript
export async function getAnalysesByClerkId(
  supabase: SupabaseClient,
  clerkId: string,
  query: GetAnalysesQuery,
): Promise<HandlerResult<GetAnalysesResponse, string>> {
  // 1. Clerk ID로 Supabase User ID 조회
  const { data: user, error: userError } = await supabase
    .from('users')
    .select('id, tier')
    .eq('clerk_id', clerkId)
    .single();

  if (userError || !user) {
    return failure(404, ErrorCodes.NOT_FOUND, '사용자를 찾을 수 없습니다.');
  }

  const userId = user.id;
  const model = user.tier === 'pro' ? 'gemini-2.5-pro' : 'gemini-2.5-flash';

  // 2. 나머지 로직은 동일 (userId 사용)
  // ... (위와 동일)
}
```

#### 4.1.6 Route 구현
```typescript
// src/features/dashboard/backend/route.ts
import type { Hono } from 'hono';
import { withClerkAuth, requireAuth } from '@/backend/middleware/clerk';
import { getSupabase, type AppEnv } from '@/backend/hono/context';
import { respond } from '@/backend/http/response';
import { GetAnalysesQuerySchema } from './schema';
import { getAnalysesByClerkId } from './service';

export const registerDashboardRoutes = (app: Hono<AppEnv>) => {
  app.use('/api/dashboard/*', withClerkAuth(), requireAuth());

  app.get('/api/dashboard/analyses', async (c) => {
    const userId = c.get('userId'); // Clerk User ID
    const supabase = getSupabase(c);

    const parsedQuery = GetAnalysesQuerySchema.safeParse({
      search: c.req.query('search'),
      limit: c.req.query('limit'),
      offset: c.req.query('offset'),
    });

    if (!parsedQuery.success) {
      return c.json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: '유효하지 않은 쿼리 파라미터입니다.',
            details: parsedQuery.error.format(),
          },
        },
        400,
      );
    }

    const result = await getAnalysesByClerkId(supabase, userId!, parsedQuery.data);
    return respond(c, result);
  });
};
```

#### 4.1.7 Hono 앱에 라우터 등록
```typescript
// src/backend/hono/app.ts
import { registerDashboardRoutes } from '@/features/dashboard/backend/route';

// ... 기존 코드 ...

registerDashboardRoutes(app);
```

---

## 5. 상태 관리 (React Query)

### 5.1 분석 목록 조회 훅

#### 5.1.1 `useAnalyses` 훅
```typescript
// src/features/dashboard/hooks/use-analyses.ts
'use client';

import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@clerk/nextjs';
import type { GetAnalysesResponse } from '../lib/dto';

interface UseAnalysesOptions {
  search?: string;
  limit?: number;
  offset?: number;
}

export function useAnalyses(options: UseAnalysesOptions = {}) {
  const { getToken } = useAuth();

  return useQuery<GetAnalysesResponse>({
    queryKey: ['analyses', options],
    queryFn: async () => {
      const token = await getToken();
      const params = new URLSearchParams();

      if (options.search) params.set('search', options.search);
      if (options.limit) params.set('limit', String(options.limit));
      if (options.offset) params.set('offset', String(options.offset));

      const response = await fetch(`/api/dashboard/analyses?${params.toString()}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error('분석 목록 조회에 실패했습니다.');
      }

      return response.json();
    },
    staleTime: 60 * 1000, // 1분
  });
}
```

#### 5.1.2 `useAnalysisSearch` 훅
```typescript
// src/features/dashboard/hooks/use-analysis-search.ts
'use client';

import { useState, useMemo } from 'react';
import { useDebounce } from 'react-use';

export function useAnalysisSearch() {
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  useDebounce(
    () => {
      setDebouncedSearch(searchQuery);
    },
    500,
    [searchQuery],
  );

  const clearSearch = () => {
    setSearchQuery('');
    setDebouncedSearch('');
  };

  return {
    searchQuery,
    setSearchQuery,
    debouncedSearch,
    clearSearch,
  };
}
```

### 5.2 페이지네이션 상태
```typescript
// src/features/dashboard/hooks/use-pagination.ts
'use client';

import { useState, useMemo } from 'react';

interface UsePaginationOptions {
  total: number;
  pageSize?: number;
}

export function usePagination(options: UsePaginationOptions) {
  const { total, pageSize = 20 } = options;
  const [currentPage, setCurrentPage] = useState(1);

  const totalPages = useMemo(() => Math.ceil(total / pageSize), [total, pageSize]);

  const offset = useMemo(() => (currentPage - 1) * pageSize, [currentPage, pageSize]);

  const hasNext = currentPage < totalPages;
  const hasPrev = currentPage > 1;

  const goToPage = (page: number) => {
    if (page < 1 || page > totalPages) return;
    setCurrentPage(page);
  };

  const goToNext = () => {
    if (hasNext) setCurrentPage(currentPage + 1);
  };

  const goToPrev = () => {
    if (hasPrev) setCurrentPage(currentPage - 1);
  };

  return {
    currentPage,
    totalPages,
    offset,
    hasNext,
    hasPrev,
    goToPage,
    goToNext,
    goToPrev,
  };
}
```

---

## 6. UI/UX 요구사항

### 6.1 페이지 레이아웃
```tsx
// src/app/(protected)/dashboard/page.tsx
'use client';

import { AnalysisGrid } from '@/features/dashboard/components/analysis-grid';
import { AnalysisCard } from '@/features/dashboard/components/analysis-card';
import { SearchBar } from '@/features/dashboard/components/search-bar';
import { EmptyState } from '@/features/dashboard/components/empty-state';
import { PaginationControls } from '@/features/dashboard/components/pagination-controls';
import { useAnalyses } from '@/features/dashboard/hooks/use-analyses';
import { useAnalysisSearch } from '@/features/dashboard/hooks/use-analysis-search';
import { usePagination } from '@/features/dashboard/hooks/use-pagination';
import { Skeleton } from '@/components/ui/skeleton';

export default function DashboardPage() {
  const { searchQuery, setSearchQuery, debouncedSearch } = useAnalysisSearch();
  const { currentPage, offset, totalPages, goToPage, goToNext, goToPrev, hasNext, hasPrev } = usePagination({
    total: 0, // 초기값, 데이터 로드 후 업데이트
  });

  const { data, isLoading, error } = useAnalyses({
    search: debouncedSearch,
    limit: 20,
    offset,
  });

  // 총 개수 업데이트
  usePagination({ total: data?.total || 0 });

  if (isLoading) {
    return <AnalysisGridSkeleton />;
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-96">
        <p className="text-red-500">분석 목록을 불러오는 중 오류가 발생했습니다.</p>
      </div>
    );
  }

  const isEmpty = !data || data.analyses.length === 0;

  return (
    <div className="container py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">사주 분석 내역</h1>
        <p className="text-gray-600">과거에 수행한 사주 분석 결과를 확인하세요</p>
      </div>

      <SearchBar value={searchQuery} onChange={setSearchQuery} className="mb-6" />

      {isEmpty ? (
        <EmptyState />
      ) : (
        <>
          <AnalysisGrid>
            {data.analyses.map((analysis) => (
              <AnalysisCard key={analysis.id} analysis={analysis} />
            ))}
          </AnalysisGrid>

          {totalPages > 1 && (
            <PaginationControls
              currentPage={currentPage}
              totalPages={totalPages}
              hasNext={hasNext}
              hasPrev={hasPrev}
              onPageChange={goToPage}
              onNext={goToNext}
              onPrev={goToPrev}
              className="mt-8"
            />
          )}
        </>
      )}
    </div>
  );
}
```

### 6.2 반응형 디자인
- **모바일 (< 768px)**: 1 column 그리드
- **태블릿 (768px ~ 1024px)**: 2 column 그리드
- **데스크톱 (>= 1024px)**: 3 column 그리드

### 6.3 색상 및 타이포그래피
- **제목**: `text-3xl font-bold`
- **설명**: `text-gray-600`
- **카드 제목**: `text-lg font-semibold`
- **카드 설명**: `text-sm text-gray-600`
- **뱃지 (Free)**: `bg-gray-100 text-gray-800`
- **뱃지 (Pro)**: `bg-blue-100 text-blue-800`

### 6.4 애니메이션
- 카드 Hover: `transition-all duration-200 hover:shadow-lg`
- 스켈레톤 로딩: `animate-pulse`

---

## 7. 검색 및 페이지네이션

### 7.1 검색 기능

#### 7.1.1 Debounce 처리
- `useDebounce` 훅 사용 (500ms)
- 사용자가 입력을 멈춘 후 500ms 후 API 호출

#### 7.1.2 검색 UI
```tsx
// src/features/dashboard/components/search-bar.tsx
'use client';

import { Input } from '@/components/ui/input';
import { Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

export function SearchBar({ value, onChange, className }: SearchBarProps) {
  return (
    <div className={`relative ${className}`}>
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 h-4 w-4" />
      <Input
        type="text"
        placeholder="검사자 이름으로 검색"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="pl-10 pr-10"
      />
      {value && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onChange('')}
          className="absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8 p-0"
        >
          <X className="h-4 w-4" />
        </Button>
      )}
    </div>
  );
}
```

### 7.2 페이지네이션

#### 7.2.1 페이지네이션 UI
```tsx
// src/features/dashboard/components/pagination-controls.tsx
'use client';

import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationControlsProps {
  currentPage: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
  onPageChange: (page: number) => void;
  onNext: () => void;
  onPrev: () => void;
  className?: string;
}

export function PaginationControls({
  currentPage,
  totalPages,
  hasNext,
  hasPrev,
  onPageChange,
  onNext,
  onPrev,
  className,
}: PaginationControlsProps) {
  const pages = Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
    if (totalPages <= 5) return i + 1;
    if (currentPage <= 3) return i + 1;
    if (currentPage >= totalPages - 2) return totalPages - 4 + i;
    return currentPage - 2 + i;
  });

  return (
    <div className={`flex items-center justify-center gap-2 ${className}`}>
      <Button variant="outline" size="sm" onClick={onPrev} disabled={!hasPrev}>
        <ChevronLeft className="h-4 w-4" />
      </Button>

      {pages.map((page) => (
        <Button
          key={page}
          variant={page === currentPage ? 'default' : 'outline'}
          size="sm"
          onClick={() => onPageChange(page)}
        >
          {page}
        </Button>
      ))}

      <Button variant="outline" size="sm" onClick={onNext} disabled={!hasNext}>
        <ChevronRight className="h-4 w-4" />
      </Button>
    </div>
  );
}
```

---

## 8. 성능 최적화

### 8.1 React Query 캐싱
- `staleTime: 60 * 1000` (1분)
- 동일한 쿼리는 1분간 캐시 사용

### 8.2 가상화 (선택사항)
- 검사 내역이 많을 경우 `react-virtual` 고려
- MVP에서는 페이지네이션으로 충분

### 8.3 이미지 최적화
- `next/image` 컴포넌트 사용 (필요 시)
- Lazy Loading 적용

### 8.4 코드 스플리팅
- `React.lazy` + `Suspense` (필요 시)
- Next.js App Router가 자동으로 처리

---

## 9. 에러 처리

### 9.1 Frontend 에러

#### 9.1.1 로딩 실패
```tsx
if (error) {
  return (
    <div className="flex flex-col items-center justify-center h-96 gap-4">
      <p className="text-red-500">분석 목록을 불러오는 중 오류가 발생했습니다.</p>
      <Button onClick={() => refetch()}>다시 시도</Button>
    </div>
  );
}
```

#### 9.1.2 네트워크 에러
- React Query의 `retry: 1` 옵션 활용
- 1회 재시도 후 에러 표시

#### 9.1.3 인증 실패
- Clerk Middleware가 자동으로 `/sign-in` 리다이렉트

### 9.2 Backend 에러

#### 9.2.1 사용자 없음
```typescript
if (userError || !user) {
  return failure(404, ErrorCodes.NOT_FOUND, '사용자를 찾을 수 없습니다.');
}
```

#### 9.2.2 DB 조회 실패
```typescript
if (analysesError) {
  return failure(500, ErrorCodes.INTERNAL_ERROR, '분석 목록 조회 중 오류가 발생했습니다.');
}
```

#### 9.2.3 유효성 검증 실패
```typescript
if (!parsedQuery.success) {
  return c.json(
    {
      error: {
        code: 'VALIDATION_ERROR',
        message: '유효하지 않은 쿼리 파라미터입니다.',
        details: parsedQuery.error.format(),
      },
    },
    400,
  );
}
```

---

## 10. 구현 체크리스트

### 10.1 Backend
- [ ] `src/features/dashboard/backend/schema.ts` 작성
  - [ ] `GetAnalysesQuerySchema` 정의
  - [ ] `AnalysisItemSchema` 정의
  - [ ] `GetAnalysesResponseSchema` 정의
- [ ] `src/features/dashboard/backend/service.ts` 작성
  - [ ] `getAnalysesByClerkId` 함수 구현
  - [ ] Clerk ID → Supabase User ID 변환 로직
  - [ ] 검색 조건 적용 (ILIKE)
  - [ ] 페이지네이션 (offset + limit)
  - [ ] 총 개수 조회
- [ ] `src/features/dashboard/backend/route.ts` 작성
  - [ ] `registerDashboardRoutes` 함수 구현
  - [ ] `GET /api/dashboard/analyses` 엔드포인트
  - [ ] Clerk 인증 미들웨어 적용
  - [ ] Query 파라미터 검증
- [ ] `src/backend/hono/app.ts` 수정
  - [ ] `registerDashboardRoutes(app)` 추가

### 10.2 Frontend - Components
- [ ] `src/features/dashboard/components/analysis-card.tsx` 작성
  - [ ] Props 타입 정의
  - [ ] 카드 UI 구현 (Card, Badge)
  - [ ] 클릭 이벤트 (useRouter)
  - [ ] 상대 시간 표시 (date-fns)
- [ ] `src/features/dashboard/components/analysis-grid.tsx` 작성
  - [ ] 반응형 그리드 레이아웃
- [ ] `src/features/dashboard/components/search-bar.tsx` 작성
  - [ ] Input 컴포넌트
  - [ ] Clear 버튼
- [ ] `src/features/dashboard/components/empty-state.tsx` 작성
  - [ ] 일러스트레이션
  - [ ] CTA 버튼 (→ `/saju/new`)
- [ ] `src/features/dashboard/components/pagination-controls.tsx` 작성
  - [ ] 이전/다음 버튼
  - [ ] 페이지 번호 버튼 (최대 5개)

### 10.3 Frontend - Hooks
- [ ] `src/features/dashboard/hooks/use-analyses.ts` 작성
  - [ ] React Query 훅 구현
  - [ ] Clerk 토큰 포함
  - [ ] staleTime 설정
- [ ] `src/features/dashboard/hooks/use-analysis-search.ts` 작성
  - [ ] Debounce 훅 활용
- [ ] `src/features/dashboard/hooks/use-pagination.ts` 작성
  - [ ] 페이지 상태 관리
  - [ ] offset 계산

### 10.4 Frontend - Pages
- [ ] `src/app/(protected)/dashboard/page.tsx` 작성
  - [ ] Client Component로 구현
  - [ ] 모든 컴포넌트 조합
  - [ ] 로딩/에러/빈 상태 처리
- [ ] `src/app/(protected)/dashboard/loading.tsx` 작성 (선택사항)
  - [ ] 스켈레톤 UI

### 10.5 DTO
- [ ] `src/features/dashboard/lib/dto.ts` 작성
  - [ ] Backend 스키마 재노출

### 10.6 shadcn-ui 컴포넌트 확인
- [ ] `Card`, `CardHeader`, `CardTitle`, `CardDescription` 설치 확인
- [ ] `Badge` 설치 확인
- [ ] `Input` 설치 확인
- [ ] `Button` 설치 확인
- [ ] `Skeleton` 설치 확인

### 10.7 테스트
- [ ] 로그인 후 대시보드 접속 → 검사 내역 표시
- [ ] 검색 기능 테스트 (이름 입력 → 필터링 확인)
- [ ] 페이지네이션 테스트 (페이지 이동 확인)
- [ ] 빈 상태 테스트 (검사 내역 없을 때 UI 확인)
- [ ] 카드 클릭 → 상세보기 이동 확인
- [ ] 반응형 테스트 (모바일/태블릿/데스크톱)
- [ ] 에러 처리 테스트 (네트워크 끊김 시 에러 메시지 확인)

---

## 부록

### A. 주의사항

1. **Clerk User ID vs Supabase User ID**
   - Clerk `userId` 는 `users.clerk_id` 컬럼에 저장됨
   - Supabase `analyses.user_id` 는 `users.id` (UUID)
   - 반드시 Clerk ID → Supabase ID 변환 필요

2. **모델 정보 표시**
   - `analyses` 테이블에 `model` 컬럼 없음
   - `users.tier` 에서 유추: `tier === 'pro' ? 'gemini-2.5-pro' : 'gemini-2.5-flash'`

3. **검색 성능**
   - PostgreSQL `ILIKE` 사용
   - 인덱스 활용 (`idx_analyses_name`)
   - 필요 시 Full-Text Search 고려

4. **페이지네이션 제한**
   - 최대 100개 제한 (Query Schema)
   - 기본값 20개

### B. 필요한 shadcn-ui 컴포넌트

이미 설치 완료:
- ✅ Button
- ✅ Card
- ✅ Input

추가 설치 필요 (확인 필요):
```bash
npx shadcn@latest add badge
npx shadcn@latest add skeleton
```

### C. 관련 유스케이스
- **UC-006**: 분석 이력 조회 (`/docs/usecases/6-analysis-history/spec.md`)

### D. 관련 문서
- **PRD**: `/docs/prd.md` (3.2.1 대시보드)
- **Userflow**: `/docs/userflow.md` (7. 분석 이력 조회 플로우)
- **Database**: `/docs/database.md` (analyses 테이블)
- **공통 모듈**: `/docs/common-modules.md`

---

**문서 작성**: Claude
**버전**: 1.0
**다음 업데이트**: 구현 완료 후 회고 및 개선사항 반영
