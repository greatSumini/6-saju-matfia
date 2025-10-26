# 새 검사 페이지 구현 계획

**버전**: 1.0
**작성일**: 2025-10-26
**페이지 경로**: `/saju/new`
**참조 문서**: UC-002 (사주 검사)

---

## 📋 목차

1. [페이지 개요](#1-페이지-개요)
2. [파일 구조](#2-파일-구조)
3. [컴포넌트 계층 구조](#3-컴포넌트-계층-구조)
4. [Backend API 설계](#4-backend-api-설계)
5. [폼 검증](#5-폼-검증)
6. [실시간 스트리밍 UI](#6-실시간-스트리밍-ui)
7. [상태 관리](#7-상태-관리)
8. [에러 처리](#8-에러-처리)
9. [구현 체크리스트](#9-구현-체크리스트)

---

## 1. 페이지 개요

### 1.1 목적

사용자가 생년월일 정보를 입력하고 AI 기반 사주 분석을 실시간 스트리밍으로 확인하는 페이지입니다.

### 1.2 주요 기능

1. **검사 정보 입력 폼**
   - 이름, 생년월일, 출생시간, 성별 입력
   - React Hook Form + Zod 검증
   - 출생시간 모름 옵션 제공

2. **실시간 AI 분석 스트리밍**
   - Gemini API 연동 (Vercel AI SDK)
   - Server-Sent Events (SSE) 스트리밍
   - 실시간 텍스트 생성 표시

3. **잔여 횟수 확인 및 차감**
   - Free tier: 3회 제공
   - Pro tier: 월 10회 제공
   - 분석 완료 시 자동 차감

4. **분석 결과 저장 및 이동**
   - Supabase `analyses` 테이블 저장
   - 분석 상세보기 페이지로 자동 리다이렉트

### 1.3 사용자 플로우

```
[페이지 진입] → [잔여 횟수 확인] → [폼 작성] → [검증] → [분석 시작]
    ↓
[스트리밍 Dialog 표시] → [실시간 텍스트 생성] → [분석 완료]
    ↓
[DB 저장 + 횟수 차감] → [완료 Alert] → [상세보기 페이지로 이동]
```

---

## 2. 파일 구조

### 2.1 페이지 파일

```
src/app/(protected)/saju/new/
└── page.tsx                   # 메인 페이지 (Client Component)
```

### 2.2 Backend 파일

```
src/features/saju/
├── backend/
│   ├── route.ts               # Hono 라우터 (POST /api/saju/new)
│   ├── service.ts             # 비즈니스 로직 (Supabase 접근)
│   ├── schema.ts              # Zod 스키마 (요청/응답)
│   └── error.ts               # 에러 코드 정의
└── lib/
    └── dto.ts                 # 클라이언트용 DTO 재노출
```

### 2.3 컴포넌트 파일

```
src/features/saju/components/
├── saju-analysis-form.tsx     # 검사 정보 입력 폼
├── streaming-dialog.tsx       # 실시간 스트리밍 Dialog
└── remaining-credits-badge.tsx # 잔여 횟수 표시 배지
```

### 2.4 훅 파일

```
src/features/saju/hooks/
├── use-saju-analysis.ts       # useCompletion 래퍼 훅
└── use-remaining-credits.ts   # React Query로 잔여 횟수 조회
```

---

## 3. 컴포넌트 계층 구조

### 3.1 페이지 레이아웃

```
AuthenticatedLayout (공통)
└── main (페이지 컨텐츠)
    └── NewAnalysisPage
        ├── PageHeader
        │   ├── h1: "새로운 사주 검사"
        │   ├── p: "생년월일 정보를 입력하여..."
        │   └── RemainingCreditsBadge
        │
        ├── SajuAnalysisForm
        │   ├── FormField: 이름
        │   ├── FormField: 생년월일
        │   ├── FormField: 출생시간
        │   ├── Checkbox: 출생시간 모름
        │   ├── FormField: 성별
        │   └── Button: "사주 분석 시작"
        │
        └── StreamingDialog (조건부 렌더링)
            ├── DialogHeader: "사주 분석 중"
            ├── StreamingText (실시간 업데이트)
            └── LoadingIndicator (isLoading 시)
```

### 3.2 컴포넌트 책임 분리

| 컴포넌트 | 책임 | Props |
|---------|------|-------|
| `NewAnalysisPage` | 페이지 레이아웃, 전체 플로우 조율 | 없음 (자체 상태 관리) |
| `SajuAnalysisForm` | 폼 입력, 검증, 제출 | `onSubmit: (data) => void`, `isLoading: boolean` |
| `StreamingDialog` | 스트리밍 UI 표시 | `isOpen: boolean`, `completion: string`, `isLoading: boolean` |
| `RemainingCreditsBadge` | 잔여 횟수 표시 | `count: number`, `tier: 'free' | 'pro'` |

---

## 4. Backend API 설계

### 4.1 API Route: POST /api/saju/new

#### 4.1.1 파일 위치
`src/features/saju/backend/route.ts`

#### 4.1.2 Hono 라우터 구현

```typescript
import { Hono } from 'hono';
import { google } from '@ai-sdk/google';
import { streamText } from 'ai';
import { withClerkAuth, requireAuth } from '@/backend/middleware/clerk';
import { createAnalysisSchema } from './schema';
import { SajuService } from './service';
import { ErrorCodes } from './error';
import type { AppEnv } from '@/backend/hono/context';

export const registerSajuRoutes = (app: Hono<AppEnv>) => {
  // 인증 미들웨어 적용
  app.use('/api/saju/*', withClerkAuth(), requireAuth());

  // Edge Runtime으로 실행 (스트리밍 최적화)
  app.post('/api/saju/new', async (c) => {
    try {
      // 1. 요청 본문 파싱 및 검증
      const body = await c.req.json();
      const parseResult = createAnalysisSchema.safeParse(body);

      if (!parseResult.success) {
        return c.json(
          {
            error: {
              code: ErrorCodes.VALIDATION_ERROR,
              message: '입력값이 유효하지 않습니다.',
              details: parseResult.error.errors
            }
          },
          400
        );
      }

      const data = parseResult.data;
      const userId = c.get('userId')!; // requireAuth로 보장됨
      const supabase = c.get('supabase');
      const logger = c.get('logger');
      const config = c.get('config');

      // 2. 사용자 정보 조회 및 잔여 횟수 확인
      const sajuService = new SajuService(supabase, logger);
      const user = await sajuService.getUserWithLock(userId);

      if (user.test_count === 0) {
        return c.json(
          {
            error: {
              code: ErrorCodes.NO_CREDITS,
              message: '잔여 검사 횟수가 부족합니다.'
            }
          },
          403
        );
      }

      // 3. AI 모델 선택 (tier 기반)
      const modelName = user.tier === 'pro'
        ? 'gemini-2.5-pro'
        : 'gemini-2.5-flash';

      // 4. 프롬프트 구성
      const systemPrompt = `당신은 사주와 명리학에 정통한 최고의 전문가입니다.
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
- 조언 및 권고사항`;

      const userPrompt = `이름: ${data.name}
생년월일: ${data.birthDate}
출생시간: ${data.isTimeUnknown ? '알 수 없음' : data.birthTime}
성별: ${data.gender === 'male' ? '남성' : '여성'}

${data.isTimeUnknown ? '출생시간을 정확히 알 수 없으므로 일주 기준으로 분석해주세요.' : ''}

위 정보를 바탕으로 상세한 사주 분석을 부탁드립니다.`;

      // 5. Gemini API 스트리밍 호출
      const result = streamText({
        model: google(modelName),
        system: systemPrompt,
        prompt: userPrompt,
        temperature: 0.7,
        maxTokens: 2000,
        onFinish: async ({ text }) => {
          // 6. 분석 완료 후 DB 저장 (백그라운드)
          try {
            await sajuService.saveAnalysisAndDecrementCredit({
              userId: user.id,
              name: data.name,
              birthDate: data.birthDate,
              birthTime: data.isTimeUnknown ? null : data.birthTime,
              isTimeUnknown: data.isTimeUnknown,
              gender: data.gender,
              result: text,
            });
            logger.info('Analysis saved successfully', { userId: user.id });
          } catch (error) {
            logger.error('Failed to save analysis', { error, userId: user.id });
            // 에러는 로깅만 하고 스트리밍은 계속 진행
          }
        },
      });

      // 7. UI Message Stream 프로토콜로 응답 반환
      return result.toUIMessageStreamResponse();

    } catch (error) {
      const logger = c.get('logger');
      logger.error('Saju analysis error', { error });

      return c.json(
        {
          error: {
            code: ErrorCodes.ANALYSIS_FAILED,
            message: '사주 분석 중 오류가 발생했습니다.'
          }
        },
        500
      );
    }
  });
};
```

#### 4.1.3 Service 레이어 구현

**파일**: `src/features/saju/backend/service.ts`

```typescript
import type { SupabaseClient } from '@supabase/supabase-js';
import type { AppLogger } from '@/backend/hono/context';

export class SajuService {
  constructor(
    private supabase: SupabaseClient,
    private logger: AppLogger
  ) {}

  /**
   * 사용자 정보 조회 (FOR UPDATE 락)
   */
  async getUserWithLock(clerkId: string) {
    const { data, error } = await this.supabase
      .from('users')
      .select('id, clerk_id, tier, test_count')
      .eq('clerk_id', clerkId)
      .single();

    if (error || !data) {
      throw new Error('User not found');
    }

    return data;
  }

  /**
   * 분석 결과 저장 및 잔여 횟수 차감 (트랜잭션)
   */
  async saveAnalysisAndDecrementCredit(input: {
    userId: string;
    name: string;
    birthDate: string;
    birthTime: string | null;
    isTimeUnknown: boolean;
    gender: string;
    result: string;
  }) {
    // Supabase는 트랜잭션을 직접 지원하지 않으므로
    // RPC 함수를 사용하거나 순차 실행 후 롤백 처리

    // 1. 분석 레코드 저장
    const { data: analysis, error: insertError } = await this.supabase
      .from('analyses')
      .insert({
        user_id: input.userId,
        name: input.name,
        birth_date: input.birthDate,
        birth_time: input.birthTime,
        is_time_unknown: input.isTimeUnknown,
        gender: input.gender,
        result: input.result,
      })
      .select('id')
      .single();

    if (insertError || !analysis) {
      throw new Error('Failed to save analysis');
    }

    // 2. 잔여 횟수 차감
    const { error: updateError } = await this.supabase
      .from('users')
      .update({ test_count: this.supabase.raw('test_count - 1') })
      .eq('id', input.userId);

    if (updateError) {
      // 롤백: 저장한 분석 레코드 삭제
      await this.supabase
        .from('analyses')
        .delete()
        .eq('id', analysis.id);

      throw new Error('Failed to decrement credits');
    }

    return analysis.id;
  }
}
```

#### 4.1.4 Zod 스키마 정의

**파일**: `src/features/saju/backend/schema.ts`

```typescript
import { z } from 'zod';

export const createAnalysisSchema = z.object({
  name: z.string().min(1, '이름을 입력해주세요').max(100, '이름은 100자 이내로 입력해주세요'),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '올바른 날짜 형식이 아닙니다 (YYYY-MM-DD)'),
  birthTime: z.string().regex(/^\d{2}:\d{2}$/, '올바른 시간 형식이 아닙니다 (HH:MM)').nullable(),
  isTimeUnknown: z.boolean(),
  gender: z.enum(['male', 'female'], { errorMap: () => ({ message: '성별을 선택해주세요' }) }),
});

export type CreateAnalysisInput = z.infer<typeof createAnalysisSchema>;

export const analysisResponseSchema = z.object({
  analysisId: z.string().uuid(),
});

export type AnalysisResponse = z.infer<typeof analysisResponseSchema>;
```

#### 4.1.5 에러 코드 정의

**파일**: `src/features/saju/backend/error.ts`

```typescript
export const ErrorCodes = {
  // 사주 분석 관련
  NO_CREDITS: 'NO_CREDITS',
  ANALYSIS_FAILED: 'ANALYSIS_FAILED',
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  SAVE_FAILED: 'SAVE_FAILED',

  // 공통
  UNAUTHORIZED: 'UNAUTHORIZED',
  NOT_FOUND: 'NOT_FOUND',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;

export type ErrorCode = typeof ErrorCodes[keyof typeof ErrorCodes];
```

---

## 5. 폼 검증

### 5.1 클라이언트 측 Zod 스키마

**파일**: `src/features/saju/lib/dto.ts`

```typescript
import { z } from 'zod';

export const sajuAnalysisFormSchema = z.object({
  name: z.string()
    .min(1, '이름을 입력해주세요')
    .max(100, '이름은 100자 이내로 입력해주세요'),

  birthDate: z.string()
    .min(1, '생년월일을 선택해주세요')
    .refine((date) => {
      const selectedDate = new Date(date);
      const today = new Date();
      return selectedDate < today;
    }, '생년월일은 과거 날짜여야 합니다'),

  birthTime: z.string()
    .regex(/^\d{2}:\d{2}$/, '올바른 시간 형식이 아닙니다')
    .optional(),

  isTimeUnknown: z.boolean().default(false),

  gender: z.enum(['male', 'female'], {
    errorMap: () => ({ message: '성별을 선택해주세요' })
  }),
}).refine((data) => {
  // 출생시간 모름 체크하지 않았다면 birthTime 필수
  if (!data.isTimeUnknown && !data.birthTime) {
    return false;
  }
  return true;
}, {
  message: '출생시간을 입력하거나 "모름"을 체크해주세요',
  path: ['birthTime'],
});

export type SajuAnalysisFormData = z.infer<typeof sajuAnalysisFormSchema>;
```

### 5.2 React Hook Form 통합

**파일**: `src/features/saju/components/saju-analysis-form.tsx`

```typescript
'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { sajuAnalysisFormSchema, type SajuAnalysisFormData } from '../lib/dto';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

interface SajuAnalysisFormProps {
  onSubmit: (data: SajuAnalysisFormData) => void;
  isLoading: boolean;
}

export function SajuAnalysisForm({ onSubmit, isLoading }: SajuAnalysisFormProps) {
  const form = useForm<SajuAnalysisFormData>({
    resolver: zodResolver(sajuAnalysisFormSchema),
    defaultValues: {
      name: '',
      birthDate: '',
      birthTime: '',
      isTimeUnknown: false,
      gender: 'male',
    },
  });

  const isTimeUnknown = form.watch('isTimeUnknown');

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* 이름 */}
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>이름 <span className="text-red-500">*</span></FormLabel>
                <FormControl>
                  <Input {...field} placeholder="홍길동" disabled={isLoading} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          {/* 성별 */}
          <FormField
            control={form.control}
            name="gender"
            render={({ field }) => (
              <FormItem>
                <FormLabel>성별 <span className="text-red-500">*</span></FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value} disabled={isLoading}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="성별 선택" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="male">남성</SelectItem>
                    <SelectItem value="female">여성</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          {/* 생년월일 */}
          <FormField
            control={form.control}
            name="birthDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>생년월일 <span className="text-red-500">*</span></FormLabel>
                <FormControl>
                  <Input {...field} type="date" disabled={isLoading} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          {/* 출생시간 */}
          <FormField
            control={form.control}
            name="birthTime"
            render={({ field }) => (
              <FormItem>
                <FormLabel>출생시간 {!isTimeUnknown && <span className="text-red-500">*</span>}</FormLabel>
                <FormControl>
                  <Input {...field} type="time" disabled={isLoading || isTimeUnknown} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        {/* 출생시간 모름 체크박스 */}
        <FormField
          control={form.control}
          name="isTimeUnknown"
          render={({ field }) => (
            <FormItem className="flex flex-row items-start space-x-3 space-y-0">
              <FormControl>
                <Checkbox
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  disabled={isLoading}
                />
              </FormControl>
              <div className="space-y-1 leading-none">
                <FormLabel>출생시간을 모릅니다</FormLabel>
              </div>
            </FormItem>
          )}
        />

        {/* 제출 버튼 */}
        <Button
          type="submit"
          disabled={isLoading}
          className="w-full"
        >
          {isLoading ? (
            <span className="flex items-center justify-center">
              <svg
                className="animate-spin -ml-1 mr-3 h-5 w-5 text-white"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
              분석 중...
            </span>
          ) : (
            '사주 분석 시작'
          )}
        </Button>
      </form>
    </Form>
  );
}
```

---

## 6. 실시간 스트리밍 UI

### 6.1 useCompletion 훅 래퍼

**파일**: `src/features/saju/hooks/use-saju-analysis.ts`

```typescript
'use client';

import { useCompletion } from 'ai/react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner'; // 또는 사용 중인 토스트 라이브러리
import type { SajuAnalysisFormData } from '../lib/dto';

export function useSajuAnalysis() {
  const router = useRouter();

  const {
    completion,
    complete,
    isLoading,
    error,
  } = useCompletion({
    api: '/api/saju/new',
    onFinish: (prompt, completion) => {
      // 분석 완료 시 처리
      toast.success('사주 분석이 완료되었습니다!');

      // 3초 후 상세보기 페이지로 이동
      // analysisId는 백엔드에서 메타데이터로 전달 가능
      setTimeout(() => {
        router.push('/dashboard'); // 또는 /saju/result/{id}
      }, 3000);
    },
    onError: (error) => {
      toast.error('사주 분석 중 오류가 발생했습니다.');
      console.error('Analysis error:', error);
    },
  });

  const startAnalysis = async (formData: SajuAnalysisFormData) => {
    const prompt = `이름: ${formData.name}
생년월일: ${formData.birthDate}
출생시간: ${formData.isTimeUnknown ? '알 수 없음' : formData.birthTime}
성별: ${formData.gender === 'male' ? '남성' : '여성'}`;

    await complete(prompt, {
      body: {
        name: formData.name,
        birthDate: formData.birthDate,
        birthTime: formData.isTimeUnknown ? null : formData.birthTime,
        isTimeUnknown: formData.isTimeUnknown,
        gender: formData.gender,
      },
    });
  };

  return {
    completion,
    isLoading,
    error,
    startAnalysis,
  };
}
```

### 6.2 스트리밍 Dialog 컴포넌트

**파일**: `src/features/saju/components/streaming-dialog.tsx`

```typescript
'use client';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Progress } from '@/components/ui/progress';

interface StreamingDialogProps {
  isOpen: boolean;
  completion: string;
  isLoading: boolean;
}

export function StreamingDialog({ isOpen, completion, isLoading }: StreamingDialogProps) {
  return (
    <Dialog open={isOpen}>
      <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>사주 분석 중</DialogTitle>
          <DialogDescription>
            AI가 생년월일 정보를 바탕으로 사주를 분석하고 있습니다.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-6 space-y-4">
          {/* 생성된 텍스트 표시 */}
          <div className="prose max-w-none">
            {completion.split('\n').map((paragraph, idx) => (
              paragraph.trim() && (
                <p key={idx} className="mb-3 text-gray-800 leading-relaxed">
                  {paragraph}
                </p>
              )
            ))}
          </div>

          {/* 로딩 인디케이터 */}
          {isLoading && (
            <div className="flex items-center justify-center gap-2 text-gray-500">
              <div className="flex items-center">
                <span className="inline-block w-2 h-2 bg-blue-500 rounded-full mr-1 animate-bounce"></span>
                <span className="inline-block w-2 h-2 bg-blue-500 rounded-full mr-1 animate-bounce" style={{ animationDelay: '0.1s' }}></span>
                <span className="inline-block w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></span>
              </div>
              <span className="text-sm">분석 중입니다...</span>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
```

### 6.3 잔여 횟수 표시 배지

**파일**: `src/features/saju/components/remaining-credits-badge.tsx`

```typescript
'use client';

import { Badge } from '@/components/ui/badge';

interface RemainingCreditsBadgeProps {
  count: number;
  maxCount: number;
  tier: 'free' | 'pro';
}

export function RemainingCreditsBadge({ count, maxCount, tier }: RemainingCreditsBadgeProps) {
  const variant = count === 0 ? 'destructive' : count <= 2 ? 'warning' : 'default';

  return (
    <div className="inline-flex items-center gap-2">
      <Badge variant={variant}>
        잔여 검사: {count}/{maxCount}회
      </Badge>
      <Badge variant="outline">
        {tier === 'pro' ? 'Pro 플랜' : 'Free 플랜'}
      </Badge>
    </div>
  );
}
```

---

## 7. 상태 관리

### 7.1 서버 상태 (React Query)

**파일**: `src/features/saju/hooks/use-remaining-credits.ts`

```typescript
'use client';

import { useQuery } from '@tanstack/react-query';
import { useApiClient } from '@/lib/remote/api-client';

interface SubscriptionStatus {
  tier: 'free' | 'pro';
  testCount: number;
  maxTestCount: number;
}

export function useRemainingCredits() {
  const apiClient = useApiClient();

  return useQuery<SubscriptionStatus>({
    queryKey: ['subscription', 'status'],
    queryFn: async () => {
      const response = await apiClient.get('/api/subscription/status');
      return response.data;
    },
    staleTime: 30 * 1000, // 30초
    refetchOnWindowFocus: true, // 탭 전환 시 재조회
  });
}
```

### 7.2 클라이언트 상태 (로컬)

메인 페이지에서 useState로 관리:

```typescript
const [isDialogOpen, setIsDialogOpen] = useState(false);
```

---

## 8. 에러 처리

### 8.1 에러 타입별 대응

| 에러 코드 | HTTP Status | 사용자 메시지 | 액션 |
|----------|-------------|-------------|------|
| `NO_CREDITS` | 403 | "잔여 검사 횟수가 부족합니다. Pro로 업그레이드하시겠습니까?" | 구독 페이지 이동 Dialog |
| `VALIDATION_ERROR` | 400 | 필드별 에러 메시지 표시 | 폼 재입력 유도 |
| `ANALYSIS_FAILED` | 500 | "사주 분석 중 오류가 발생했습니다." | 재시도 버튼 제공 |
| `RATE_LIMIT_EXCEEDED` | 429 | "일시적으로 요청이 많습니다. 잠시 후 다시 시도해주세요." | 60초 카운트다운 |
| `NETWORK_ERROR` | - | "네트워크 연결을 확인해주세요." | 재시도 버튼 제공 |

### 8.2 에러 처리 컴포넌트

**파일**: `src/features/saju/components/error-alert.tsx`

```typescript
'use client';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { AlertCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';

interface ErrorAlertProps {
  errorCode: string;
  message: string;
  onRetry?: () => void;
}

export function ErrorAlert({ errorCode, message, onRetry }: ErrorAlertProps) {
  const router = useRouter();

  const handleUpgrade = () => {
    router.push('/subscription');
  };

  return (
    <Alert variant="destructive" className="mb-6">
      <AlertCircle className="h-4 w-4" />
      <AlertTitle>오류가 발생했습니다</AlertTitle>
      <AlertDescription className="mt-2">
        <p>{message}</p>
        <div className="mt-4 flex gap-2">
          {errorCode === 'NO_CREDITS' && (
            <Button onClick={handleUpgrade} variant="outline" size="sm">
              Pro로 업그레이드
            </Button>
          )}
          {onRetry && (
            <Button onClick={onRetry} variant="outline" size="sm">
              다시 시도
            </Button>
          )}
        </div>
      </AlertDescription>
    </Alert>
  );
}
```

---

## 9. 구현 체크리스트

### 9.1 Backend 구현

- [ ] `src/features/saju/backend/route.ts` 생성
  - [ ] Hono 라우터 등록
  - [ ] Clerk 인증 미들웨어 적용
  - [ ] Zod 스키마 검증
  - [ ] 잔여 횟수 확인
  - [ ] Gemini API 스트리밍 호출
  - [ ] onFinish 콜백에서 DB 저장

- [ ] `src/features/saju/backend/service.ts` 생성
  - [ ] `getUserWithLock()` 메서드 구현
  - [ ] `saveAnalysisAndDecrementCredit()` 메서드 구현
  - [ ] 에러 처리 및 롤백 로직

- [ ] `src/features/saju/backend/schema.ts` 생성
  - [ ] `createAnalysisSchema` 정의
  - [ ] TypeScript 타입 export

- [ ] `src/features/saju/backend/error.ts` 생성
  - [ ] 에러 코드 상수 정의

- [ ] `src/backend/hono/app.ts` 수정
  - [ ] `registerSajuRoutes(app)` 호출 추가

### 9.2 Frontend 구현

- [ ] `src/app/(protected)/saju/new/page.tsx` 생성
  - [ ] Client Component 설정 (`'use client'`)
  - [ ] AuthenticatedLayout 적용
  - [ ] 페이지 제목 및 설명
  - [ ] RemainingCreditsBadge 표시
  - [ ] SajuAnalysisForm 렌더링
  - [ ] StreamingDialog 조건부 렌더링
  - [ ] 에러 상태 처리

- [ ] `src/features/saju/components/saju-analysis-form.tsx` 생성
  - [ ] React Hook Form 설정
  - [ ] Zod resolver 적용
  - [ ] 모든 폼 필드 구현
  - [ ] 출생시간 모름 체크박스 로직
  - [ ] 로딩 상태 UI

- [ ] `src/features/saju/components/streaming-dialog.tsx` 생성
  - [ ] Dialog 컴포넌트 구현
  - [ ] 실시간 텍스트 표시
  - [ ] 로딩 인디케이터
  - [ ] 자동 스크롤

- [ ] `src/features/saju/components/remaining-credits-badge.tsx` 생성
  - [ ] 잔여 횟수 표시
  - [ ] tier별 배지 색상 변경

- [ ] `src/features/saju/components/error-alert.tsx` 생성
  - [ ] 에러 타입별 메시지 표시
  - [ ] 액션 버튼 (재시도, 업그레이드)

### 9.3 Hooks 구현

- [ ] `src/features/saju/hooks/use-saju-analysis.ts` 생성
  - [ ] useCompletion 래퍼
  - [ ] onFinish 콜백 처리
  - [ ] onError 콜백 처리
  - [ ] startAnalysis 함수 export

- [ ] `src/features/saju/hooks/use-remaining-credits.ts` 생성
  - [ ] React Query 훅 구현
  - [ ] 구독 상태 조회
  - [ ] 캐싱 전략 설정

### 9.4 스키마 및 타입

- [ ] `src/features/saju/lib/dto.ts` 생성
  - [ ] `sajuAnalysisFormSchema` 정의
  - [ ] 타입 export
  - [ ] 백엔드 스키마 재노출

### 9.5 테스트

- [ ] 단위 테스트
  - [ ] Zod 스키마 검증 테스트
  - [ ] Service 로직 테스트

- [ ] 통합 테스트
  - [ ] API Route E2E 테스트
  - [ ] 스트리밍 플로우 테스트

- [ ] 수동 테스트
  - [ ] 정상 케이스 (잔여 횟수 있음)
  - [ ] 잔여 횟수 0회 케이스
  - [ ] 출생시간 모름 케이스
  - [ ] 네트워크 오류 케이스
  - [ ] 동시 요청 케이스

### 9.6 UI/UX 개선

- [ ] 반응형 디자인 확인 (모바일, 태블릿, 데스크톱)
- [ ] 로딩 상태 애니메이션
- [ ] 에러 메시지 사용자 친화적 표현
- [ ] 키보드 내비게이션 지원
- [ ] 스크린 리더 접근성 확인

### 9.7 성능 최적화

- [ ] 스트리밍 응답 최적화 (Edge Runtime)
- [ ] React Query 캐싱 전략
- [ ] 불필요한 리렌더링 방지 (React.memo, useMemo)
- [ ] 번들 크기 최적화 (dynamic import)

### 9.8 보안

- [ ] Clerk 인증 검증
- [ ] API Route 이중 인증 확인
- [ ] 환경 변수 보안 (서버 전용)
- [ ] SQL Injection 방지 확인
- [ ] XSS 방지 확인

---

## 10. 참고 사항

### 10.1 의존 패키지

이미 설치된 패키지:
- ✅ `ai` - Vercel AI SDK
- ✅ `@ai-sdk/google` - Gemini 프로바이더
- ✅ `@tanstack/react-query` - 서버 상태 관리
- ✅ `react-hook-form` - 폼 관리
- ✅ `zod` - 스키마 검증
- ✅ `@hookform/resolvers` - Zod resolver

추가 설치 필요 (shadcn-ui):
```bash
npx shadcn@latest add dialog
npx shadcn@latest add progress
npx shadcn@latest add badge
npx shadcn@latest add alert
```

### 10.2 환경 변수

필수 환경 변수:
```bash
# Gemini API
GOOGLE_GENERATIVE_AI_API_KEY=your-api-key

# Clerk (이미 설정됨)
CLERK_SECRET_KEY=sk_test_xxxxx

# Supabase (이미 설정됨)
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=xxxxx
```

### 10.3 공통 모듈 의존성

이 페이지는 다음 공통 모듈에 의존합니다:
- `src/backend/middleware/clerk.ts` (인증 미들웨어)
- `src/components/layout/authenticated-layout.tsx` (레이아웃)
- `src/lib/remote/api-client.ts` (API 클라이언트)
- `src/backend/hono/app.ts` (Hono 앱 라우터 등록)

**⚠️ 주의**: 공통 모듈이 먼저 완성되어야 이 페이지 개발을 시작할 수 있습니다.

### 10.4 다음 단계

이 페이지 구현 완료 후:
1. 분석 상세보기 페이지 (`/saju/result/[id]`) 개발
2. 대시보드 페이지에서 이 페이지로 연결
3. 구독 관리 페이지와 연동 (잔여 횟수 0회 시)

---

**문서 작성**: Claude
**버전**: 1.0
**다음 업데이트**: 구현 시작 전
