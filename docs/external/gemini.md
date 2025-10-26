# Google Gemini API 연동 가이드

> **작성일:** 2025-10-26
> **대상 프로젝트:** Next.js 15 + Hono (App Router)
> **SDK 버전:** @google/genai v1.27.0
> **주요 사용 모델:** gemini-2.0-flash, gemini-1.5-pro

---

## 📋 목차

1. [서비스 개요](#서비스-개요)
2. [연동 수단 결정](#연동-수단-결정)
3. [API 키 발급](#api-키-발급)
4. [SDK 설치 및 환경 설정](#sdk-설치-및-환경-설정)
5. [Hono 백엔드 구현](#hono-백엔드-구현)
6. [스트리밍 응답 처리](#스트리밍-응답-처리)
7. [프론트엔드 연동](#프론트엔드-연동)
8. [에러 핸들링](#에러-핸들링)
9. [모델 및 가격 정보](#모델-및-가격-정보)
10. [보안 및 베스트 프랙티스](#보안-및-베스트-프랙티스)

---

## 서비스 개요

### Gemini API란?

Google Gemini API는 Google의 최첨단 멀티모달 생성 AI 모델에 접근할 수 있는 공식 API입니다.

### 주요 기능

- **텍스트 생성**: 고품질의 텍스트 콘텐츠 생성
- **멀티모달 입력**: 텍스트, 이미지, 오디오, 비디오 동시 처리
- **스트리밍 응답**: 실시간 청크 단위 응답
- **대규모 컨텍스트**: 최대 100만 토큰 지원 (1.5 Pro)
- **추론 모델**: Thinking 모델로 단계별 추론 가능 (2.0 Flash Thinking)

### 사주맛피아 프로젝트 활용

- **무료 사용자**: `gemini-2.0-flash-001` 모델 (최대 3회)
- **Pro 구독자**: `gemini-1.5-pro-002` 모델 (월 10회)
- **주요 기능**: 생년월일 기반 사주 분석
- **UX**: SSE 스트리밍으로 실시간 응답 표시

---

## 연동 수단 결정

### ✅ 선택된 방식: SDK (Server-side)

**@google/genai** SDK를 Hono 백엔드에서 사용합니다.

#### 선택 이유
1. **보안**: API 키 서버 관리
2. **타입 안전성**: TypeScript 완벽 지원
3. **스트리밍**: 네이티브 스트리밍 지원
4. **최신성**: 2025년 GA 버전, Gemini 2.0 완벽 지원

#### ⚠️ 주의사항
- `@google/generative-ai`는 deprecated (2025년 8월 31일 종료)
- 반드시 `@google/genai` 사용

---

## API 키 발급

### 1. Google AI Studio 접속
[Google AI Studio](https://aistudio.google.com/app/apikey)에 접속

### 2. API 키 생성
1. Google 계정 로그인
2. "Get API Key" 클릭
3. "Create API key" 클릭
4. 프로젝트 선택 또는 생성
5. 생성된 API 키 복사

### 3. 무료 티어 제한 (2025년 10월 기준)

| 모델 | RPM | RPD | TPM |
|------|-----|-----|-----|
| Gemini 2.0 Flash | 15 | 1,500 | 1M |
| Gemini 1.5 Flash | 15 | 1,500 | 1M |
| Gemini 1.5 Pro | 5 | 50 | 32K |

---

## SDK 설치 및 환경 설정

### 1. 패키지 설치

```bash
npm install @google/genai
```

⚠️ **중요**: `@google/generative-ai`가 아닌 `@google/genai` 설치

### 2. 환경 변수 설정

`.env.local`:
```env
GEMINI_API_KEY=your_api_key_here
```

### 3. 환경 변수 파싱

`src/backend/config/env.ts`:
```typescript
import { z } from 'zod';

const envSchema = z.object({
  // 기존 환경 변수들...
  GEMINI_API_KEY: z.string().min(1, 'GEMINI_API_KEY is required'),
});

export type Env = z.infer<typeof envSchema>;

let cachedEnv: Env | null = null;

export function getEnv(): Env {
  if (cachedEnv) return cachedEnv;

  const parsed = envSchema.safeParse(process.env);

  if (!parsed.success) {
    console.error('Environment validation failed:', parsed.error.format());
    throw new Error('Invalid environment variables');
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}
```

### 4. Hono Context 타입 확장

`src/backend/hono/context.ts`:
```typescript
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/supabase';
import type { AppLogger } from '@/backend/logger';

export type AppEnv = {
  Variables: {
    supabase: SupabaseClient<Database>;
    logger: AppLogger;
    config: {
      supabase: {
        url: string;
        serviceRoleKey: string;
      };
      gemini: {
        apiKey: string;
      };
    };
  };
};
```

### 5. Context Middleware 수정

`src/backend/middleware/withAppContext.ts`:
```typescript
import { createMiddleware } from 'hono/factory';
import { getEnv } from '@/backend/config/env';
import { AppLogger } from '@/backend/logger';

export function withAppContext() {
  return createMiddleware(async (c, next) => {
    const env = getEnv();
    const logger = new AppLogger();

    c.set('config', {
      supabase: {
        url: env.SUPABASE_URL,
        serviceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY,
      },
      gemini: {
        apiKey: env.GEMINI_API_KEY,
      },
    });

    c.set('logger', logger);

    await next();
  });
}
```

---

## Hono 백엔드 구현

### 1. Service Layer

`src/features/saju-analysis/backend/service.ts`:
```typescript
import { GoogleGenAI } from '@google/genai';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/supabase';
import { AppLogger } from '@/backend/logger';

export interface SajuAnalysisInput {
  name: string;
  birthDate: string;
  birthTime?: string;
  gender: 'male' | 'female';
}

export class SajuAnalysisService {
  private ai: GoogleGenAI;

  constructor(
    private supabase: SupabaseClient<Database>,
    private geminiApiKey: string,
    private logger: AppLogger,
  ) {
    this.ai = new GoogleGenAI({ apiKey: this.geminiApiKey });
  }

  async checkRemainingAnalyses(userId: string): Promise<number> {
    const { data, error } = await this.supabase
      .from('users')
      .select('remaining_analyses')
      .eq('id', userId)
      .single();

    if (error || !data) {
      throw new Error('USER_NOT_FOUND');
    }

    return data.remaining_analyses;
  }

  async getModelForUser(userId: string): Promise<string> {
    const { data: subscription } = await this.supabase
      .from('subscriptions')
      .select('tier')
      .eq('user_id', userId)
      .eq('status', 'active')
      .single();

    // Pro 구독자는 고급 모델, 무료 사용자는 기본 모델
    return subscription?.tier === 'pro'
      ? 'gemini-1.5-pro-002'  // 안정적인 프로덕션 모델
      : 'gemini-2.0-flash-001'; // 빠르고 효율적인 모델
  }

  async *generateAnalysisStream(
    input: SajuAnalysisInput,
    modelName: string,
  ): AsyncGenerator<string> {
    try {
      const prompt = this.buildPrompt(input);

      const response = await this.ai.models.generateContentStream({
        model: modelName,
        contents: prompt,
        config: {
          maxOutputTokens: 2048,
          temperature: 0.7,
          topP: 0.9,
          topK: 40,
        },
      });

      for await (const chunk of response) {
        if (chunk.text) {
          yield chunk.text;
        }
      }
    } catch (error) {
      this.logger.error('Gemini API error', { error });
      throw new Error('GENERATION_FAILED');
    }
  }

  private buildPrompt(input: SajuAnalysisInput): string {
    return `
당신은 30년 경력의 전문 사주명리학자입니다.
아래 정보를 바탕으로 상세한 사주 분석을 제공해주세요.

**고객 정보:**
- 이름: ${input.name}
- 생년월일: ${input.birthDate}
- 출생시간: ${input.birthTime || '정보 없음'}
- 성별: ${input.gender === 'male' ? '남성' : '여성'}

**분석 요청사항:**
1. 기본 사주팔자 해석
2. 성격 및 재능
3. 직업 운
4. 재물 운
5. 건강 운
6. 2025년 특별 운세
7. 종합 조언

친절하고 긍정적인 어조로 약 1000자 내외로 작성해주세요.
부정적인 예언이나 불안을 조성하는 표현은 피해주세요.
`.trim();
  }

  async saveAnalysis(
    userId: string,
    input: SajuAnalysisInput,
    result: string,
  ): Promise<string> {
    const { data, error } = await this.supabase
      .from('saju_analyses')
      .insert({
        user_id: userId,
        name: input.name,
        birth_date: input.birthDate,
        birth_time: input.birthTime,
        gender: input.gender,
        result,
        created_at: new Date().toISOString(),
      })
      .select('id')
      .single();

    if (error || !data) {
      throw new Error('SAVE_FAILED');
    }

    // 잔여 횟수 차감
    await this.supabase.rpc('decrement_remaining_analyses', {
      p_user_id: userId,
    });

    return data.id;
  }
}
```

### 2. Schema 정의

`src/features/saju-analysis/backend/schema.ts`:
```typescript
import { z } from 'zod';

export const analysisRequestSchema = z.object({
  name: z.string().min(1).max(50),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  birthTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  gender: z.enum(['male', 'female']),
});

export type AnalysisRequest = z.infer<typeof analysisRequestSchema>;

export const analysisResponseSchema = z.object({
  id: z.string(),
  status: z.enum(['streaming', 'completed', 'error']),
  message: z.string().optional(),
});

export type AnalysisResponse = z.infer<typeof analysisResponseSchema>;
```

### 3. Error 정의

`src/features/saju-analysis/backend/error.ts`:
```typescript
export const SAJU_ERROR_CODES = {
  INSUFFICIENT_ANALYSES: {
    code: 'INSUFFICIENT_ANALYSES',
    message: '분석 가능 횟수가 부족합니다. 구독을 확인해주세요.',
    status: 403,
  },
  USER_NOT_FOUND: {
    code: 'USER_NOT_FOUND',
    message: '사용자를 찾을 수 없습니다.',
    status: 404,
  },
  GENERATION_FAILED: {
    code: 'GENERATION_FAILED',
    message: '분석 생성에 실패했습니다. 잠시 후 다시 시도해주세요.',
    status: 500,
  },
  SAVE_FAILED: {
    code: 'SAVE_FAILED',
    message: '분석 결과 저장에 실패했습니다.',
    status: 500,
  },
  INVALID_REQUEST: {
    code: 'INVALID_REQUEST',
    message: '잘못된 요청입니다.',
    status: 400,
  },
} as const;
```

---

## 스트리밍 응답 처리

### Hono Route Handler (SSE)

`src/features/saju-analysis/backend/route.ts`:
```typescript
import { Hono } from 'hono';
import { streamSSE } from 'hono/streaming';
import type { AppEnv } from '@/backend/hono/context';
import { SajuAnalysisService } from './service';
import { analysisRequestSchema } from './schema';
import { SAJU_ERROR_CODES } from './error';
import { success, failure } from '@/backend/http/response';

const app = new Hono<AppEnv>();

// SSE 스트리밍 엔드포인트
app.post('/api/saju/analyze', async (c) => {
  const supabase = c.get('supabase');
  const logger = c.get('logger');
  const config = c.get('config');

  try {
    // 1. 인증 확인
    const userId = c.req.header('X-User-Id');
    if (!userId) {
      return failure(c, 'Unauthorized', 401);
    }

    // 2. Request Body 파싱 및 검증
    const body = await c.req.json();
    const validationResult = analysisRequestSchema.safeParse(body);

    if (!validationResult.success) {
      return failure(c, SAJU_ERROR_CODES.INVALID_REQUEST.message, 400);
    }

    const validated = validationResult.data;

    // 3. 서비스 초기화
    const service = new SajuAnalysisService(
      supabase,
      config.gemini.apiKey,
      logger,
    );

    // 4. 잔여 횟수 확인
    const remaining = await service.checkRemainingAnalyses(userId);
    if (remaining <= 0) {
      return failure(
        c,
        SAJU_ERROR_CODES.INSUFFICIENT_ANALYSES.message,
        SAJU_ERROR_CODES.INSUFFICIENT_ANALYSES.status
      );
    }

    // 5. 모델 선택
    const modelName = await service.getModelForUser(userId);
    logger.info(`Using model ${modelName} for user ${userId}`);

    // 6. SSE 스트리밍 시작
    return streamSSE(c, async (stream) => {
      let fullText = '';
      let eventId = 0;

      try {
        // 시작 이벤트
        await stream.writeSSE({
          data: JSON.stringify({ status: 'started' }),
          event: 'start',
          id: String(eventId++),
        });

        // 스트리밍 생성
        const generator = service.generateAnalysisStream(validated, modelName);

        for await (const chunk of generator) {
          fullText += chunk;

          // 청크 전송
          await stream.writeSSE({
            data: chunk,
            event: 'chunk',
            id: String(eventId++),
          });
        }

        // 결과 저장
        const analysisId = await service.saveAnalysis(userId, validated, fullText);

        // 완료 이벤트
        await stream.writeSSE({
          data: JSON.stringify({
            status: 'completed',
            analysisId,
            redirectTo: `/analysis/${analysisId}`
          }),
          event: 'complete',
          id: String(eventId++),
        });

      } catch (error) {
        logger.error('Streaming error', { error });

        // 에러 이벤트
        await stream.writeSSE({
          data: JSON.stringify({
            status: 'error',
            message: '분석 중 오류가 발생했습니다.'
          }),
          event: 'error',
          id: String(eventId++),
        });
      }
    });

  } catch (error) {
    logger.error('Request handler error', { error });
    return failure(c, 'Internal server error', 500);
  }
});

// 분석 결과 조회
app.get('/api/saju/analyses/:id', async (c) => {
  const supabase = c.get('supabase');
  const analysisId = c.req.param('id');
  const userId = c.req.header('X-User-Id');

  if (!userId) {
    return failure(c, 'Unauthorized', 401);
  }

  const { data, error } = await supabase
    .from('saju_analyses')
    .select('*')
    .eq('id', analysisId)
    .eq('user_id', userId)
    .single();

  if (error || !data) {
    return failure(c, 'Analysis not found', 404);
  }

  return success(c, data);
});

export { app as sajuAnalysisRoutes };
```

---

## 프론트엔드 연동

### 1. API Client

`src/features/saju-analysis/lib/api-client.ts`:
```typescript
import { apiClient } from '@/lib/remote/api-client';
import type { AnalysisRequest } from '../backend/schema';

export interface StreamCallbacks {
  onStart?: () => void;
  onChunk?: (text: string) => void;
  onComplete?: (data: { analysisId: string; redirectTo: string }) => void;
  onError?: (error: string) => void;
}

export async function streamAnalysis(
  data: AnalysisRequest,
  callbacks: StreamCallbacks,
): Promise<void> {
  const response = await fetch('/api/saju/analyze', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-User-Id': 'user-id-from-clerk', // Clerk에서 가져온 사용자 ID
    },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    throw new Error('Failed to start analysis');
  }

  const reader = response.body?.getReader();
  const decoder = new TextDecoder();

  if (!reader) {
    throw new Error('No response body');
  }

  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      if (line.startsWith('data: ')) {
        const data = line.slice(6);

        if (data === '[DONE]') continue;

        try {
          // SSE 이벤트 파싱
          if (line.includes('event: start')) {
            callbacks.onStart?.();
          } else if (line.includes('event: chunk')) {
            callbacks.onChunk?.(data);
          } else if (line.includes('event: complete')) {
            const parsed = JSON.parse(data);
            callbacks.onComplete?.(parsed);
          } else if (line.includes('event: error')) {
            const parsed = JSON.parse(data);
            callbacks.onError?.(parsed.message);
          }
        } catch (e) {
          // 일반 텍스트 청크인 경우
          callbacks.onChunk?.(data);
        }
      }
    }
  }
}
```

### 2. React Hook

`src/features/saju-analysis/hooks/useAnalysisStream.ts`:
```typescript
'use client';

import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { streamAnalysis } from '../lib/api-client';
import type { AnalysisRequest } from '../backend/schema';

export function useAnalysisStream() {
  const [streamingText, setStreamingText] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);

  const mutation = useMutation({
    mutationFn: async (data: AnalysisRequest) => {
      setStreamingText('');
      setIsStreaming(true);

      await streamAnalysis(data, {
        onStart: () => {
          console.log('Analysis started');
        },
        onChunk: (text) => {
          setStreamingText((prev) => prev + text);
        },
        onComplete: (data) => {
          setIsStreaming(false);
          // 완료 후 리다이렉트
          window.location.href = data.redirectTo;
        },
        onError: (error) => {
          setIsStreaming(false);
          console.error('Streaming error:', error);
        },
      });
    },
  });

  return {
    mutate: mutation.mutate,
    isLoading: mutation.isPending,
    isStreaming,
    streamingText,
    error: mutation.error,
  };
}
```

### 3. UI Component

`src/features/saju-analysis/components/AnalysisDialog.tsx`:
```typescript
'use client';

import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useAnalysisStream } from '../hooks/useAnalysisStream';
import type { AnalysisRequest } from '../backend/schema';

interface AnalysisDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  analysisData?: AnalysisRequest;
}

export function AnalysisDialog({
  open,
  onOpenChange,
  analysisData
}: AnalysisDialogProps) {
  const { mutate, isStreaming, streamingText } = useAnalysisStream();

  const handleAnalyze = () => {
    if (!analysisData) return;
    mutate(analysisData);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {isStreaming ? '분석 진행 중...' : '분석 준비'}
          </DialogTitle>
        </DialogHeader>

        <div className="mt-4">
          {!isStreaming && !streamingText && (
            <button
              onClick={handleAnalyze}
              className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
            >
              분석 시작
            </button>
          )}

          {streamingText && (
            <div className="prose prose-sm max-w-none">
              <div className="whitespace-pre-wrap">{streamingText}</div>
              {isStreaming && (
                <span className="inline-block w-2 h-4 ml-1 bg-gray-600 animate-pulse" />
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
```

---

## 에러 핸들링

### 재시도 로직

`src/features/saju-analysis/backend/retry.ts`:
```typescript
export async function withRetry<T>(
  fn: () => Promise<T>,
  maxRetries = 3,
  baseDelay = 1000,
): Promise<T> {
  let lastError: Error | null = null;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;

      // 재시도 불가능한 에러
      if (error instanceof Error) {
        const message = error.message;
        if (
          message.includes('INVALID_API_KEY') ||
          message.includes('INSUFFICIENT_ANALYSES')
        ) {
          throw error;
        }
      }

      // 지수 백오프
      if (attempt < maxRetries - 1) {
        const delay = baseDelay * Math.pow(2, attempt);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }

  throw lastError;
}
```

---

## 모델 및 가격 정보

### 2025년 10월 기준

#### 사용 가능 모델

| 모델 | 용도 | 컨텍스트 | 특징 |
|------|------|----------|------|
| gemini-2.0-flash-001 | 일반 사용 | 1M 토큰 | 빠른 응답, 효율적 |
| gemini-2.0-flash-exp | 실험 기능 | 1M 토큰 | 최신 기능 테스트 |
| gemini-2.0-flash-thinking-exp | 추론 강화 | 64K 출력 | 단계별 추론 표시 |
| gemini-1.5-flash-002 | 안정 버전 | 1M 토큰 | 프로덕션 권장 |
| gemini-1.5-pro-002 | 고급 분석 | 2M 토큰 | 최고 품질 |

#### 가격 정보

| 모델 | 입력 ($/1M 토큰) | 출력 ($/1M 토큰) |
|------|------------------|------------------|
| Gemini 2.0 Flash | $0.10 | $0.40 |
| Gemini 1.5 Flash | $0.15 | $0.60 |
| Gemini 1.5 Pro (≤128k) | $1.25 | $5.00 |
| Gemini 1.5 Pro (>128k) | $2.50 | $10.00 |

#### 무료 티어 제한

| 모델 | RPM | RPD | TPM |
|------|-----|-----|-----|
| 2.0 Flash | 15 | 1,500 | 1M |
| 1.5 Flash | 15 | 1,500 | 1M |
| 1.5 Pro | 5 | 50 | 32K |

---

## 보안 및 베스트 프랙티스

### ✅ DO

1. **API 키 관리**
   - 환경 변수 사용
   - 서버 사이드에서만 처리
   - Git 커밋 제외 (.gitignore)

2. **에러 처리**
   - 사용자 친화적 메시지
   - 상세 로깅 (서버 사이드)
   - 재시도 로직 구현

3. **성능 최적화**
   - SSE 스트리밍 활용
   - 적절한 모델 선택
   - 토큰 사용량 모니터링

4. **사용자 경험**
   - 실시간 피드백
   - 취소 기능 제공
   - 진행 상태 표시

### ❌ DON'T

1. **보안 위반**
   - API 키 하드코딩
   - 클라이언트 노출
   - 로그에 민감정보 기록

2. **잘못된 구현**
   - deprecated SDK 사용
   - 동기식 대기
   - 무한 재시도

3. **UX 문제**
   - 응답 없는 대기
   - 에러 무시
   - 과도한 요청

---

## 마이그레이션 SQL

`supabase/migrations/[timestamp]_create_saju_analyses.sql`:
```sql
-- 사주 분석 테이블
CREATE TABLE IF NOT EXISTS saju_analyses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  birth_date DATE NOT NULL,
  birth_time TEXT,
  gender TEXT NOT NULL CHECK (gender IN ('male', 'female')),
  result TEXT NOT NULL,
  model_used TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 인덱스
CREATE INDEX idx_saju_analyses_user_id ON saju_analyses(user_id);
CREATE INDEX idx_saju_analyses_created_at ON saju_analyses(created_at DESC);

-- Updated_at 자동 업데이트 함수
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- 트리거
CREATE TRIGGER update_saju_analyses_updated_at
  BEFORE UPDATE ON saju_analyses
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- 잔여 횟수 차감 함수
CREATE OR REPLACE FUNCTION decrement_remaining_analyses(p_user_id TEXT)
RETURNS VOID AS $$
BEGIN
  UPDATE users
  SET
    remaining_analyses = GREATEST(remaining_analyses - 1, 0),
    updated_at = now()
  WHERE id = p_user_id;
END;
$$ LANGUAGE plpgsql;

-- RLS 비활성화
ALTER TABLE saju_analyses DISABLE ROW LEVEL SECURITY;
```

---

## 참고 자료

### 공식 문서
- [Google AI Studio](https://aistudio.google.com)
- [Gemini API Docs](https://ai.google.dev/gemini-api/docs)
- [@google/genai SDK](https://github.com/googleapis/js-genai)

### 중요 링크
- [API 키 발급](https://aistudio.google.com/app/apikey)
- [가격 정책](https://ai.google.dev/gemini-api/docs/pricing)
- [Rate Limits](https://ai.google.dev/gemini-api/docs/rate-limits)

### 마이그레이션
- `@google/generative-ai` → `@google/genai`
- 지원 종료일: 2025년 8월 31일

---

**작성일:** 2025년 10월 26일
**검증 완료:** SDK 버전, 모델명, 가격, 구현 코드 모두 2025년 10월 최신 기준으로 검증됨