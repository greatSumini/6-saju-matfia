# Google Gemini API 연동 가이드

> **작성일:** 2025-10-26
> **대상 프로젝트:** Next.js 15 풀스택 (App Router)
> **주요 사용 모델:** gemini-2.0-flash, gemini-2.5-pro

---

## 📋 목차

1. [서비스 개요](#서비스-개요)
2. [연동 수단 결정](#연동-수단-결정)
3. [API 키 발급](#api-키-발급)
4. [환경 설정](#환경-설정)
5. [SDK 설치 및 기본 사용법](#sdk-설치-및-기본-사용법)
6. [Next.js App Router 환경에서의 사용법](#nextjs-app-router-환경에서의-사용법)
7. [스트리밍 응답 처리](#스트리밍-응답-처리)
8. [멀티모달 기능 (이미지 분석)](#멀티모달-기능-이미지-분석)
9. [프롬프트 엔지니어링](#프롬프트-엔지니어링)
10. [에러 핸들링 및 재시도 로직](#에러-핸들링-및-재시도-로직)
11. [Rate Limiting 및 비용 관리](#rate-limiting-및-비용-관리)
12. [주요 주의사항 및 베스트 프랙티스](#주요-주의사항-및-베스트-프랙티스)
13. [Step by Step 구현 가이드](#step-by-step-구현-가이드)
14. [참고 자료](#참고-자료)

---

## 서비스 개요

### Gemini API란?

Google Gemini API는 Google의 최첨단 멀티모달 생성 AI 모델에 접근할 수 있는 공식 API입니다. 텍스트, 이미지, 오디오, 비디오 등 다양한 형태의 입력을 처리하고 이해할 수 있는 강력한 AI 기능을 제공합니다.

### 주요 기능

- **텍스트 생성**: 고품질의 텍스트 콘텐츠 생성 (사주 분석, 상담 등)
- **멀티모달 입력**: 텍스트, 이미지, 오디오, 비디오를 동시에 처리
- **스트리밍 응답**: 실시간으로 응답을 청크 단위로 수신
- **긴 컨텍스트 윈도우**: Gemini 2.5 Pro는 최대 100만 토큰 지원
- **Function Calling**: 외부 API/도구와 통합 가능
- **임베딩 생성**: 의미론적 검색 및 RAG 구현

### 사주맛피아 프로젝트에서의 활용

본 프로젝트에서는 다음과 같이 Gemini API를 활용합니다:

- **무료 사용자**: `gemini-2.0-flash` 모델 사용 (최대 3회)
- **Pro 구독자**: `gemini-2.5-pro` 모델 사용 (월 10회)
- **주요 기능**: 생년월일, 출생시간 등을 기반으로 한 사주 분석 텍스트 생성
- **UX**: 스트리밍 방식으로 실시간 분석 결과 표시

---

## 연동 수단 결정

### 선택된 연동 방식: **SDK (Server-side)**

본 프로젝트에서는 **Node.js용 공식 Gemini SDK**를 백엔드(Hono API)에서 사용합니다.

#### 선택 이유

1. **보안**: API 키를 서버 측에서만 관리하여 클라이언트 노출 방지
2. **타입 안전성**: TypeScript 기반 SDK로 개발 생산성 향상
3. **스트리밍 지원**: 실시간 응답을 위한 네이티브 스트리밍 기능 제공
4. **에러 핸들링**: SDK 내장 재시도 로직 및 에러 처리
5. **Next.js 호환성**: App Router의 Route Handler와 완벽 호환

#### 대안 검토

- ❌ **클라이언트 직접 호출**: API 키 노출 위험으로 제외
- ❌ **REST API 직접 호출**: SDK가 제공하는 편의 기능 손실로 제외
- ✅ **Server-side SDK 호출**: 최종 선택

---

## API 키 발급

### 1. Google AI Studio 접속

[Google AI Studio](https://aistudio.google.com/app/apikey)에 접속합니다.

### 2. API 키 생성

1. Google 계정으로 로그인
2. 왼쪽 메뉴에서 **"Get API Key"** 클릭
3. **"Create API key"** 버튼 클릭
4. 프로젝트 선택 (없으면 자동 생성)
5. 생성된 API 키 복사

### 3. API 키 관리

- 최대 10개의 프로젝트 생성 가능
- 각 프로젝트마다 별도의 API 키 관리
- API 키는 한 번만 표시되므로 안전한 곳에 보관 필수

### 4. 주요 제약사항

- **무료 티어**: Gemini 2.0 Flash (1,500 RPD / 15 RPM)
- **무료 티어**: Gemini 2.5 Pro (25 RPD / 5 RPM, 프리뷰)
- 상용 서비스는 Google Cloud의 Vertex AI 사용 권장

---

## 환경 설정

### 1. 환경 변수 추가

`.env.local` 파일에 다음을 추가합니다:

```env
# Google Gemini API
GEMINI_API_KEY=your_api_key_here
```

### 2. 환경 변수 파싱 (Backend Config)

`src/backend/config/env.ts`에서 환경 변수를 정의합니다:

```typescript
import { z } from 'zod';

const envSchema = z.object({
  // ... 기존 환경 변수들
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

### 3. TypeScript 타입 확장

`src/backend/hono/context.ts`에서 `AppEnv` 타입에 `geminiApiKey` 추가:

```typescript
export type AppEnv = {
  Variables: {
    supabase: SupabaseClient<Database>;
    logger: AppLogger;
    config: {
      supabase: {
        url: string;
        serviceRoleKey: string;
      };
      // Gemini API 키 추가
      gemini: {
        apiKey: string;
      };
    };
  };
};
```

### 4. Context Middleware 수정

`src/backend/middleware/withAppContext.ts`:

```typescript
import { getEnv } from '@/backend/config/env';

export function withAppContext() {
  return createMiddleware(async (c, next) => {
    const env = getEnv();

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

## SDK 설치 및 기본 사용법

### 1. 패키지 설치

```bash
npm install @google/genai
```

**필수 요구사항:**
- Node.js v18 이상
- TypeScript 4.5 이상 (TypeScript 사용 시)

### 2. 기본 사용 예제

```typescript
import { GoogleGenAI } from '@google/genai';

// 클라이언트 초기화
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
});

// 텍스트 생성
async function generateText() {
  const response = await ai.models.generateContent({
    model: 'gemini-2.0-flash',
    contents: '사주팔자에 대해 간단히 설명해주세요.',
  });

  console.log(response.text);
}
```

### 3. 지원 모델 목록

| 모델명 | 특징 | 권장 용도 |
|--------|------|-----------|
| `gemini-2.0-flash` | 빠른 응답, 무료 티어 | 일반 사용자용 사주 분석 |
| `gemini-2.5-pro` | 고품질, 긴 컨텍스트 | Pro 구독자용 심화 분석 |
| `gemini-2.5-flash` | 균형잡힌 성능 | 일반적인 용도 |

---

## Next.js App Router 환경에서의 사용법

### 1. Feature 구조

프로젝트의 디렉토리 구조:

```
src/features/saju-analysis/
├── backend/
│   ├── route.ts           # Hono 라우터
│   ├── service.ts         # Gemini API 호출 로직
│   ├── schema.ts          # Zod 스키마
│   └── error.ts           # 에러 코드 정의
├── components/
├── hooks/
└── lib/
```

### 2. Service Layer (`service.ts`)

```typescript
import { GoogleGenAI } from '@google/genai';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/supabase';

export interface SajuAnalysisInput {
  name: string;
  birthDate: string;
  birthTime?: string;
  gender: 'male' | 'female';
}

export class SajuAnalysisService {
  constructor(
    private supabase: SupabaseClient<Database>,
    private geminiApiKey: string,
  ) {}

  async analyzeWithStreaming(
    userId: string,
    input: SajuAnalysisInput,
    modelName: string,
  ): Promise<AsyncGenerator<string>> {
    // 1. 잔여 횟수 확인
    const { data: user } = await this.supabase
      .from('users')
      .select('remaining_analyses')
      .eq('id', userId)
      .single();

    if (!user || user.remaining_analyses <= 0) {
      throw new Error('INSUFFICIENT_ANALYSES');
    }

    // 2. Gemini 클라이언트 초기화
    const ai = new GoogleGenAI({ apiKey: this.geminiApiKey });

    // 3. 프롬프트 생성
    const prompt = this.buildPrompt(input);

    // 4. 스트리밍 요청
    const response = await ai.models.generateContentStream({
      model: modelName,
      contents: prompt,
      config: {
        maxOutputTokens: 2048,
        temperature: 0.7,
      },
    });

    // 5. Generator 반환
    return this.streamResponse(response);
  }

  private buildPrompt(input: SajuAnalysisInput): string {
    return `
당신은 전문 사주 상담가입니다. 아래 정보를 바탕으로 상세한 사주 분석을 제공해주세요.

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
6. 종합 조언

친절하고 긍정적인 어조로 약 1000자 내외로 작성해주세요.
    `.trim();
  }

  private async *streamResponse(
    response: AsyncGenerator<any>,
  ): AsyncGenerator<string> {
    for await (const chunk of response) {
      if (chunk.text) {
        yield chunk.text;
      }
    }
  }

  async saveAnalysis(
    userId: string,
    input: SajuAnalysisInput,
    result: string,
  ): Promise<void> {
    // 1. 분석 결과 저장
    await this.supabase.from('saju_analyses').insert({
      user_id: userId,
      name: input.name,
      birth_date: input.birthDate,
      birth_time: input.birthTime,
      gender: input.gender,
      result,
    });

    // 2. 잔여 횟수 차감
    await this.supabase.rpc('decrement_remaining_analyses', {
      p_user_id: userId,
    });
  }
}
```

### 3. Route Handler (`route.ts`)

```typescript
import { Hono } from 'hono';
import { stream } from 'hono/streaming';
import type { AppEnv } from '@/backend/hono/context';
import { SajuAnalysisService } from './service';
import { analysisRequestSchema } from './schema';

const app = new Hono<AppEnv>();

app.post('/api/saju/analyze', async (c) => {
  const supabase = c.get('supabase');
  const logger = c.get('logger');
  const config = c.get('config');

  try {
    // 1. 인증 확인 (Clerk)
    const userId = c.req.header('X-User-Id');
    if (!userId) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    // 2. Request Body 파싱
    const body = await c.req.json();
    const validated = analysisRequestSchema.parse(body);

    // 3. 서비스 초기화
    const service = new SajuAnalysisService(
      supabase,
      config.gemini.apiKey,
    );

    // 4. 모델 선택 (구독 상태에 따라)
    const { data: subscription } = await supabase
      .from('subscriptions')
      .select('tier')
      .eq('user_id', userId)
      .eq('status', 'active')
      .single();

    const modelName =
      subscription?.tier === 'pro'
        ? 'gemini-2.5-pro'
        : 'gemini-2.0-flash';

    // 5. 스트리밍 응답 시작
    return stream(c, async (stream) => {
      let fullText = '';

      try {
        const generator = await service.analyzeWithStreaming(
          userId,
          validated,
          modelName,
        );

        for await (const chunk of generator) {
          fullText += chunk;
          await stream.write(chunk);
        }

        // 6. 완료 후 저장
        await service.saveAnalysis(userId, validated, fullText);
      } catch (error) {
        logger.error('Analysis failed', { error });
        await stream.write(
          JSON.stringify({ error: 'Analysis failed' }),
        );
      }
    });
  } catch (error) {
    logger.error('Request failed', { error });
    return c.json({ error: 'Bad request' }, 400);
  }
});

export default app;
```

### 4. Schema 정의 (`schema.ts`)

```typescript
import { z } from 'zod';

export const analysisRequestSchema = z.object({
  name: z.string().min(1).max(50),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  birthTime: z.string().optional(),
  gender: z.enum(['male', 'female']),
});

export type AnalysisRequest = z.infer<typeof analysisRequestSchema>;
```

---

## 스트리밍 응답 처리

### 1. Backend: Hono Streaming

위의 Route Handler 예제 참조. `hono/streaming`의 `stream()` 유틸리티 사용.

### 2. Frontend: React Query + EventSource

```typescript
// src/features/saju-analysis/hooks/useAnalysisStream.ts
import { useMutation } from '@tanstack/react-query';

export function useAnalysisStream() {
  return useMutation({
    mutationFn: async (data: AnalysisRequest) => {
      const response = await fetch('/api/saju/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': 'user-id-from-clerk',
        },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        throw new Error('Analysis failed');
      }

      return response;
    },
  });
}
```

### 3. Frontend: Dialog with Streaming Display

```typescript
'use client';

import { useState } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { useAnalysisStream } from '../hooks/useAnalysisStream';

export function AnalysisDialog() {
  const [streamingText, setStreamingText] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const mutation = useAnalysisStream();

  const handleAnalyze = async (data: AnalysisRequest) => {
    setIsOpen(true);
    setStreamingText('');

    const response = await mutation.mutateAsync(data);
    const reader = response.body?.getReader();
    const decoder = new TextDecoder();

    if (!reader) return;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value);
      setStreamingText((prev) => prev + chunk);
    }

    // 완료 후 상세 페이지로 이동
    alert('분석이 완료되었습니다!');
    window.location.href = '/dashboard/analyses/123';
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <div className="prose">
        <h2>분석 진행 중...</h2>
        <p>{streamingText}</p>
      </div>
    </Dialog>
  );
}
```

---

## 멀티모달 기능 (이미지 분석)

### 1. 이미지 입력 지원

Gemini는 텍스트와 함께 이미지를 분석할 수 있습니다.

```typescript
import { GoogleGenAI } from '@google/genai';

async function analyzeImage(imageBase64: string) {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

  const response = await ai.models.generateContent({
    model: 'gemini-2.0-flash',
    contents: [
      '이 이미지에서 사람의 손금을 분석해주세요.',
      {
        inlineData: {
          data: imageBase64,
          mimeType: 'image/png',
        },
      },
    ],
  });

  return response.text;
}
```

### 2. 지원 이미지 형식

- PNG, JPEG, WebP, HEIC, HEIF
- 최대 3,600개 이미지 파일 / 요청
- 각 이미지는 Base64 인코딩 필요

### 3. 사주맛피아 활용 예시

- 손금 사진 분석 (추가 기능)
- 사주 차트 이미지 해석
- 고객 제공 문서 분석

---

## 프롬프트 엔지니어링

### 1. PTCF 프레임워크

Gemini는 **Persona · Task · Context · Format (PTCF)** 구조에 최적화되어 있습니다.

```typescript
const prompt = `
**Persona (역할):**
당신은 30년 경력의 전문 사주명리학자입니다.

**Task (과제):**
아래 고객의 사주팔자를 분석하고 2025년 운세를 예측하세요.

**Context (맥락):**
- 이름: ${name}
- 생년월일: ${birthDate}
- 성별: ${gender}
- 고객은 이직을 고민 중입니다.

**Format (형식):**
다음 섹션으로 구성하세요:
1. 기본 사주 해석 (200자)
2. 2025년 직업운 (300자)
3. 이직 시기 추천 (100자)
4. 주의사항 (100자)

친절하고 긍정적인 어조로 작성하세요.
`;
```

### 2. System Instructions

시스템 명령어를 통해 모델 행동을 일관되게 제어할 수 있습니다.

```typescript
const response = await ai.models.generateContent({
  model: 'gemini-2.5-pro',
  systemInstruction: {
    parts: [
      {
        text: `
당신은 전문 사주 상담가입니다.
- 항상 긍정적이고 희망적인 조언을 제공하세요.
- 부정적인 예언이나 불안을 조성하는 표현을 피하세요.
- 과학적 근거가 없는 단정적 표현을 삼가세요.
- 고객의 자유의지와 노력을 강조하세요.
        `.trim(),
      },
    ],
  },
  contents: prompt,
});
```

### 3. Few-Shot Examples

예시를 제공하여 출력 품질을 향상시킵니다.

```typescript
const prompt = `
다음은 좋은 사주 분석의 예시입니다:

**예시 1:**
고객님의 사주는 목(木) 기운이 강하여 창의적이고 성장 지향적인 성격을 지니셨습니다...

**예시 2:**
재성이 왕성하여 금전 관리 능력이 뛰어나며...

---

이제 다음 고객을 분석해주세요:
${customerData}
`;
```

### 4. 프롬프트 최적화 팁

- ✅ **구체적인 지시**: "간단히 설명해주세요" → "200자 이내로 설명해주세요"
- ✅ **명확한 구조**: 섹션 번호, 글머리 기호 사용
- ✅ **컨텍스트 제공**: 고객의 배경, 목적, 상황 설명
- ✅ **예시 포함**: 원하는 출력 형식 예시 제공
- ✅ **제약사항 명시**: 금지어, 어조, 길이 제한

---

## 에러 핸들링 및 재시도 로직

### 1. 주요 에러 코드

| 상태 코드 | 의미 | 대응 방법 |
|-----------|------|-----------|
| 429 | Rate Limit 초과 | 지수 백오프로 재시도 |
| 500 | 서버 내부 오류 | 재시도 (최대 3회) |
| 503 | 서비스 일시 중단 | 재시도 (최대 3회) |
| 400 | 잘못된 요청 | 요청 검증 후 수정 |
| 401 | 인증 실패 | API 키 확인 |

### 2. 지수 백오프 재시도 구현

```typescript
import { ApiError } from '@google/genai';

async function generateWithRetry(
  ai: GoogleGenAI,
  params: any,
  maxRetries = 3,
): Promise<any> {
  let lastError: Error | null = null;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await ai.models.generateContent(params);
    } catch (error) {
      lastError = error as Error;

      if (error instanceof ApiError) {
        const shouldRetry = [429, 500, 503].includes(error.status);

        if (!shouldRetry) {
          throw error; // 재시도 불가능한 에러
        }

        // 지수 백오프: 1초, 2초, 4초
        const delayMs = Math.pow(2, attempt) * 1000;
        console.warn(
          `API Error ${error.status}, retrying in ${delayMs}ms...`,
        );
        await sleep(delayMs);
      } else {
        throw error; // 예상치 못한 에러
      }
    }
  }

  throw lastError; // 모든 재시도 실패
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
```

### 3. Service Layer 적용

```typescript
export class SajuAnalysisService {
  async analyzeWithRetry(
    input: SajuAnalysisInput,
    modelName: string,
  ): Promise<string> {
    const ai = new GoogleGenAI({ apiKey: this.geminiApiKey });
    const prompt = this.buildPrompt(input);

    const response = await generateWithRetry(ai, {
      model: modelName,
      contents: prompt,
      config: {
        maxOutputTokens: 2048,
        temperature: 0.7,
      },
    });

    return response.text;
  }
}
```

### 4. 에러 로깅

```typescript
try {
  const response = await ai.models.generateContent(params);
} catch (error) {
  if (error instanceof ApiError) {
    logger.error('Gemini API Error', {
      status: error.status,
      message: error.message,
      model: params.model,
    });
  } else {
    logger.error('Unexpected error', { error });
  }
  throw error;
}
```

---

## Rate Limiting 및 비용 관리

### 1. 무료 티어 제한 (2025년 기준)

| 모델 | RPM | RPD | TPM | 비고 |
|------|-----|-----|-----|------|
| Gemini 2.0 Flash | 15 | 1,500 | 1M | 무료 |
| Gemini 2.5 Pro | 5 | 25 | - | 프리뷰 |
| Gemini 1.5 Flash | 15 | 1,500 | 1M | 무료 |

- **RPM**: Requests Per Minute
- **RPD**: Requests Per Day (매일 자정 PST 리셋)
- **TPM**: Tokens Per Minute

### 2. 유료 티어 가격

| 모델 | 입력 토큰 | 출력 토큰 |
|------|-----------|-----------|
| Gemini 2.5 Pro | $4.00 / 1M | $20.00 / 1M |
| Gemini 1.5 Pro | $1.25 / 1M | $5.00 / 1M |
| Gemini 1.5 Flash | $0.15 / 1M | $0.60 / 1M |

### 3. 비용 최적화 전략

#### A. 멀티 모델 라우팅

```typescript
function selectModel(userTier: string, taskComplexity: string): string {
  if (userTier === 'free') {
    return 'gemini-2.0-flash'; // 무료 사용자는 항상 Flash
  }

  if (taskComplexity === 'high') {
    return 'gemini-2.5-pro'; // Pro 사용자의 복잡한 분석
  }

  return 'gemini-2.0-flash'; // Pro 사용자의 간단한 분석
}
```

#### B. 토큰 사용량 모니터링

```typescript
const response = await ai.models.generateContent(params);

// 사용된 토큰 수 로깅
console.log('Usage:', {
  inputTokens: response.usageMetadata?.promptTokenCount,
  outputTokens: response.usageMetadata?.candidatesTokenCount,
  totalTokens: response.usageMetadata?.totalTokenCount,
});
```

#### C. 프롬프트 길이 최적화

```typescript
// ❌ 비효율적: 긴 프롬프트
const verbosePrompt = `
당신은 매우 전문적이고 경험이 풍부한...
[500자의 불필요한 설명]
`;

// ✅ 효율적: 간결한 프롬프트
const concisePrompt = `
전문 사주 상담가로서 다음을 분석하세요:
- 이름: ${name}
- 생년월일: ${birthDate}
`;
```

#### D. 응답 길이 제한

```typescript
const response = await ai.models.generateContent({
  model: 'gemini-2.0-flash',
  contents: prompt,
  config: {
    maxOutputTokens: 1024, // 최대 출력 제한
  },
});
```

### 4. Rate Limit 대응

#### A. 요청 큐잉

```typescript
import PQueue from 'p-queue';

const queue = new PQueue({
  concurrency: 1,
  interval: 60000, // 1분
  intervalCap: 15, // 분당 15개 요청
});

async function queuedAnalysis(input: SajuAnalysisInput) {
  return queue.add(() => service.analyze(input));
}
```

#### B. 사용량 추적

```typescript
// Redis 또는 DB에 사용량 저장
async function trackUsage(userId: string) {
  const key = `gemini:usage:${userId}:${today}`;
  const count = await redis.incr(key);
  await redis.expire(key, 86400); // 24시간

  if (count > 10) {
    throw new Error('Daily limit exceeded');
  }
}
```

### 5. 예산 알림 설정

Google Cloud Console에서 예산 알림 설정:

1. **Billing → Budgets & alerts**
2. **Create Budget** 클릭
3. 월간 예산 설정 (예: $50)
4. 80%, 100%, 120% 임계값 알림 설정

---

## 주요 주의사항 및 베스트 프랙티스

### 1. 보안

#### ✅ DO

- API 키를 `.env.local`에만 저장
- `.gitignore`에 `.env*` 추가
- 서버 사이드에서만 API 호출
- Supabase RLS로 사용자별 데이터 격리

#### ❌ DON'T

- API 키를 클라이언트 코드에 노출 금지
- API 키를 Git에 커밋 금지
- 브라우저 JavaScript에서 직접 호출 금지
- 하드코딩 금지

```typescript
// ❌ 절대 금지
const apiKey = 'AIzaSyABC123...'; // 하드코딩

// ✅ 올바른 방법
const apiKey = process.env.GEMINI_API_KEY;
```

### 2. 성능

- **스트리밍 활성화**: UX 개선을 위해 긴 응답은 스트리밍 사용
- **모델 선택**: 간단한 작업은 Flash, 복잡한 작업은 Pro
- **캐싱 활용**: 동일한 요청은 DB에 캐싱
- **타임아웃 설정**: 무한 대기 방지

```typescript
const response = await Promise.race([
  ai.models.generateContent(params),
  new Promise((_, reject) =>
    setTimeout(() => reject(new Error('Timeout')), 30000),
  ),
]);
```

### 3. 사용자 경험

- **로딩 상태 표시**: 분석 진행 중 명확한 피드백
- **에러 메시지**: 사용자 친화적인 에러 안내
- **스트리밍 표시**: 실시간 텍스트 생성 표시
- **취소 기능**: 긴 요청은 취소 버튼 제공

### 4. 데이터 관리

- **입력 검증**: Zod 스키마로 엄격한 검증
- **결과 저장**: 모든 분석 결과 DB 저장
- **사용량 추적**: 사용자별 API 호출 횟수 관리
- **로깅**: 에러 및 성능 로그 기록

### 5. 프롬프트 관리

- **버전 관리**: 프롬프트 템플릿을 별도 파일로 관리
- **A/B 테스트**: 다양한 프롬프트 전략 실험
- **사용자 피드백**: 분석 품질에 대한 피드백 수집
- **지속적 개선**: 프롬프트 성능 모니터링 및 개선

```typescript
// src/features/saju-analysis/prompts/templates.ts
export const SAJU_ANALYSIS_PROMPT_V1 = `
당신은 전문 사주 상담가입니다...
`;

export const SAJU_ANALYSIS_PROMPT_V2 = `
[개선된 버전]
`;
```

---

## Step by Step 구현 가이드

### Phase 1: 기본 설정 (30분)

#### Step 1: API 키 발급
1. https://aistudio.google.com 접속
2. "Get API Key" → "Create API key" 클릭
3. 생성된 키 복사

#### Step 2: 환경 변수 설정
```bash
# .env.local 파일 생성
echo "GEMINI_API_KEY=your_api_key_here" >> .env.local
```

#### Step 3: SDK 설치
```bash
npm install @google/genai
```

#### Step 4: 환경 변수 파싱 추가
`src/backend/config/env.ts`에 `GEMINI_API_KEY` 추가 (위 예제 참조)

---

### Phase 2: Backend 구현 (2시간)

#### Step 1: Service Layer 생성

`src/features/saju-analysis/backend/service.ts` 파일 생성 및 위 예제 코드 작성

#### Step 2: Schema 정의

`src/features/saju-analysis/backend/schema.ts` 파일 생성

#### Step 3: Route Handler 구현

`src/features/saju-analysis/backend/route.ts` 파일 생성

#### Step 4: Hono 앱에 라우터 등록

`src/backend/hono/app.ts`:

```typescript
import { createHonoApp } from './app';
import sajuRoutes from '@/features/saju-analysis/backend/route';

export function createHonoApp() {
  const app = new Hono<AppEnv>();

  // ... 미들웨어 설정

  // 라우터 등록
  app.route('/', sajuRoutes);

  return app;
}
```

---

### Phase 3: Frontend 구현 (2시간)

#### Step 1: React Query Hook 생성

`src/features/saju-analysis/hooks/useAnalysisStream.ts`

#### Step 2: Form Component 생성

```typescript
// src/features/saju-analysis/components/AnalysisForm.tsx
'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { analysisRequestSchema } from '../backend/schema';

export function AnalysisForm() {
  const form = useForm({
    resolver: zodResolver(analysisRequestSchema),
  });

  const onSubmit = (data: AnalysisRequest) => {
    // 분석 시작
  };

  return (
    <form onSubmit={form.handleSubmit(onSubmit)}>
      {/* 폼 필드들 */}
    </form>
  );
}
```

#### Step 3: Streaming Dialog 구현

위의 "스트리밍 응답 처리" 섹션 예제 참조

#### Step 4: 페이지에 통합

```typescript
// src/app/(dashboard)/analysis/new/page.tsx
import { AnalysisForm } from '@/features/saju-analysis/components/AnalysisForm';

export default async function NewAnalysisPage() {
  return (
    <div className="container mx-auto py-8">
      <h1 className="text-3xl font-bold mb-8">새 분석 시작</h1>
      <AnalysisForm />
    </div>
  );
}
```

---

### Phase 4: Database 설정 (30분)

#### Step 1: Migration 파일 생성

`supabase/migrations/YYYYMMDDHHMMSS_create_saju_analyses.sql`:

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
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 인덱스
CREATE INDEX idx_saju_analyses_user_id ON saju_analyses(user_id);
CREATE INDEX idx_saju_analyses_created_at ON saju_analyses(created_at DESC);

-- Updated_at 자동 업데이트 트리거
CREATE TRIGGER update_saju_analyses_updated_at
  BEFORE UPDATE ON saju_analyses
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- RLS 비활성화 (프로젝트 요구사항)
ALTER TABLE saju_analyses DISABLE ROW LEVEL SECURITY;
```

#### Step 2: 잔여 횟수 차감 함수

```sql
-- 잔여 분석 횟수 차감 함수
CREATE OR REPLACE FUNCTION decrement_remaining_analyses(p_user_id TEXT)
RETURNS VOID AS $$
BEGIN
  UPDATE users
  SET remaining_analyses = GREATEST(remaining_analyses - 1, 0),
      updated_at = now()
  WHERE id = p_user_id;
END;
$$ LANGUAGE plpgsql;
```

#### Step 3: Supabase에 적용

Supabase Dashboard에서 SQL Editor를 열고 위 마이그레이션 실행

---

### Phase 5: 테스트 및 디버깅 (1시간)

#### Step 1: 로컬 테스트

```bash
npm run dev
```

#### Step 2: API 엔드포인트 테스트

```bash
curl -X POST http://localhost:3000/api/saju/analyze \
  -H "Content-Type: application/json" \
  -H "X-User-Id: test-user-123" \
  -d '{
    "name": "홍길동",
    "birthDate": "1990-01-01",
    "gender": "male"
  }'
```

#### Step 3: 에러 시나리오 테스트

- API 키 없이 요청
- 잘못된 데이터 형식
- Rate Limit 초과
- 잔여 횟수 0인 사용자

#### Step 4: 성능 모니터링

- 응답 시간 측정
- 토큰 사용량 확인
- 에러 로그 검토

---

## 참고 자료

### 공식 문서

- [Gemini API 공식 문서](https://ai.google.dev/gemini-api/docs)
- [Gemini API Quickstart](https://ai.google.dev/gemini-api/docs/quickstart)
- [API 키 관리 가이드](https://ai.google.dev/gemini-api/docs/api-key)
- [Rate Limits](https://ai.google.dev/gemini-api/docs/rate-limits)
- [Pricing](https://ai.google.dev/gemini-api/docs/pricing)

### SDK & 라이브러리

- [Google GenAI JavaScript SDK](https://github.com/googleapis/js-genai)
- [SDK API Reference](https://googleapis.github.io/js-genai/)
- [NPM Package](https://www.npmjs.com/package/@google/genai)

### 한국어 자료

- [자세히 쓰는 Gemini API (WikiDocs)](https://wikidocs.net/228927)
- [제미나이 API 완벽 가이드 (MagicAIPrompts)](https://www.magicaiprompts.com/docs/develop-ai-service/gemeni-multimodal-api/)
- [구글 제미니 2.0 API 사용 방법 (Apidog)](https://apidog.com/kr/blog/google-gemini-2-0-api-kr/)

### 커뮤니티 & 블로그

- [Gemini AI with Next.js 15 (DEV Community)](https://dev.to/shubhamtiwari909/gemini-ai-next-js-15-tailwind-1247)
- [Building Chat Applications with Gemini (Medium)](https://medium.com/the-better-life/a-step-by-step-guide-to-building-chat-applications-with-googles-gemini-api-and-next-js-590401dae4dd)
- [Gemini API Rate Limits Guide](https://blog.laozhang.ai/ai-tools/gemini-api-rate-limits-guide/)

### 도구

- [Google AI Studio](https://aistudio.google.com) - API 키 발급 및 테스트
- [Google Cloud Console](https://console.cloud.google.com) - 유료 사용 시 필요

---

## 마치며

이 가이드는 Next.js 15 프로젝트에 Google Gemini API를 통합하는 전체 과정을 다룹니다. 사주맛피아 프로젝트의 요구사항에 맞춰 작성되었으며, 실제 프로덕션 환경에서 안전하게 사용할 수 있는 베스트 프랙티스를 포함합니다.

추가 질문이나 문제가 발생하면 공식 문서를 참조하거나, [Google AI Developers Forum](https://discuss.ai.google.dev/)에서 도움을 받을 수 있습니다.

**Happy Coding! 🚀**
