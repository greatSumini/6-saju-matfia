# Saju맛피아 Userflow 문서

**버전**: 1.0
**작성일**: 2025-10-26
**프로젝트**: 구독제 사주분석 웹서비스

---

## 목차

1. [개요](#1-개요)
2. [신규 사용자 가입 플로우](#2-신규-사용자-가입-플로우)
3. [무료 사용자 검사 플로우](#3-무료-사용자-검사-플로우)
4. [무료 → Pro 전환 플로우](#4-무료--pro-전환-플로우)
5. [Pro 사용자 정기 결제 플로우](#5-pro-사용자-정기-결제-플로우)
6. [구독 관리 플로우](#6-구독-관리-플로우)
7. [분석 이력 조회 플로우](#7-분석-이력-조회-플로우)
8. [엣지케이스 및 에러 처리](#8-엣지케이스-및-에러-처리)

---

## 1. 개요

### 1.1 문서 목적

본 문서는 Saju맛피아 서비스의 주요 사용자 여정을 단계별로 상세히 기술합니다. 각 플로우는 입력-처리-출력 구조로 구성되며, 발생 가능한 엣지케이스와 대응 방안을 포함합니다.

### 1.2 전체 플로우 맵

```
[홈페이지 방문]
    ↓
[신규 가입] → [대시보드 진입] → [검사 수행 (3회 무료)]
    ↓                                   ↓
[잔여 횟수 0회]                    [검사 이력 조회]
    ↓
[구독 페이지] → [카드 등록] → [Pro 활성화]
    ↓
[정기 결제 (Cron)] ← [구독 취소/재개]
```

### 1.3 주요 페이지

- `/`: 홈 (랜딩페이지)
- `/sign-in`: 로그인
- `/sign-up`: 회원가입
- `/dashboard`: 대시보드 (분석 목록)
- `/saju/new`: 새 검사
- `/saju/result/[id]`: 분석 상세보기
- `/subscription`: 구독 관리
- `/subscription/register`: 카드 등록
- `/subscription/success`: 카드 등록 성공
- `/subscription/fail`: 카드 등록 실패

---

## 2. 신규 사용자 가입 플로우

### 2.1 플로우 다이어그램

```
[홈페이지] → [CTA 클릭] → [회원가입 페이지] → [Google OAuth]
    ↓
[Clerk Webhook] → [Supabase 사용자 생성] → [대시보드 리다이렉트]
```

### 2.2 상세 단계

#### 단계 1: 홈페이지 진입
**입력**:
- 사용자가 브라우저에서 `/` 접속

**처리**:
- Next.js 서버가 랜딩페이지 렌더링
- Hero Section, Features, Pricing, FAQ 표시

**출력**:
- 랜딩페이지 화면 표시
- Header에 "시작하기" CTA 버튼 표시

#### 단계 2: CTA 클릭
**입력**:
- 사용자가 "무료로 시작하기" 또는 "시작하기" 버튼 클릭

**처리**:
- 클라이언트 라우터가 `/sign-up` 페이지로 이동

**출력**:
- 회원가입 페이지로 전환

#### 단계 3: 회원가입 페이지
**입력**:
- 사용자가 `/sign-up` 페이지 진입

**처리**:
- Clerk SDK가 회원가입 UI 컴포넌트 렌더링
- Google OAuth 옵션 표시

**출력**:
- Clerk 기본 회원가입 폼 표시
- "Google로 계속하기" 버튼 표시

#### 단계 4: Google OAuth 진행
**입력**:
- 사용자가 "Google로 계속하기" 버튼 클릭

**처리**:
1. Clerk SDK가 Google OAuth 플로우 시작
2. Google 로그인 팝업 또는 리다이렉트
3. 사용자가 Google 계정 선택 및 권한 승인
4. Clerk가 OAuth 토큰 수신 및 세션 생성
5. Clerk Webhook 이벤트 발생: `user.created`

**출력**:
- 세션 쿠키 생성
- 대시보드로 리다이렉트 준비

**엣지케이스**:
- **OAuth 취소**: 사용자가 팝업을 닫으면 회원가입 페이지로 복귀
- **OAuth 실패**: "계정 연동 실패" 에러 메시지 표시, 재시도 안내
- **이미 가입된 계정**: Clerk가 자동으로 로그인 처리, 대시보드로 리다이렉트

#### 단계 5: Clerk Webhook 수신
**입력**:
- Clerk가 `/api/webhooks/clerk` 엔드포인트에 `user.created` 이벤트 전송

**처리**:
1. Next.js API Route가 Webhook 수신
2. Svix 라이브러리로 서명 검증
3. 검증 성공 시 이벤트 데이터 파싱
4. Supabase `users` 테이블에 신규 레코드 INSERT:
   ```sql
   INSERT INTO users (clerk_id, email, tier, test_count, model)
   VALUES (
     'user_xxxxx',
     'user@example.com',
     'free',
     3,
     'gemini-2.5-flash'
   );
   ```
5. 10초 이내 200 OK 응답 반환

**출력**:
- Supabase에 사용자 데이터 저장 완료
- Clerk에게 200 OK 응답

**엣지케이스**:
- **Webhook 검증 실패**: 서명이 유효하지 않으면 400 Bad Request 반환, 재전송 대기
- **DB 저장 실패**: 에러 로그 기록, 200 OK 반환 (재전송 방지), 관리자 알림
- **중복 요청**: `clerk_id` UNIQUE 제약조건으로 중복 방지, ON CONFLICT 처리

#### 단계 6: 대시보드 리다이렉트
**입력**:
- Clerk SDK가 OAuth 완료 후 리다이렉트 URL 확인
- 환경 변수 `NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL=/dashboard`

**처리**:
- 클라이언트 라우터가 `/dashboard` 이동
- Next.js Middleware가 인증 상태 확인
- 서버 컴포넌트에서 `auth()` 호출로 userId 확인
- Supabase에서 사용자 데이터 조회

**출력**:
- 대시보드 페이지 렌더링
- 빈 상태 UI 표시 (검사 내역 없음)
- Sidebar에 잔여 횟수 "3/3회 남음" 표시
- "첫 사주 분석 시작하기" CTA 버튼 표시

**엣지케이스**:
- **Webhook 처리 지연**: Supabase 레코드 생성 전 대시보드 접근 시 로딩 스피너 표시, 최대 5초 대기 후 재시도
- **세션 만료**: 세션 쿠키가 없으면 `/sign-in`으로 리다이렉트
- **Middleware 차단**: 인증되지 않은 사용자는 `/sign-in`으로 리다이렉트

### 2.3 API 호출

| 단계 | API/SDK | 메서드 | 엔드포인트 |
|------|---------|--------|-----------|
| Google OAuth | Clerk SDK | `signUp()` | Clerk API |
| Webhook 수신 | Next.js | POST | `/api/webhooks/clerk` |
| 사용자 생성 | Supabase | INSERT | `users` 테이블 |
| 대시보드 인증 | Clerk | `auth()` | - |

### 2.4 상태 변화

| 시점 | 상태 |
|------|------|
| 가입 전 | 비인증 상태 |
| OAuth 진행 중 | 로딩 상태 |
| 세션 생성 | 인증 완료 |
| Webhook 처리 | DB 레코드 생성 |
| 대시보드 진입 | Free tier, 3회 제공 |

---

## 3. 무료 사용자 검사 플로우

### 3.1 플로우 다이어그램

```
[대시보드] → [새 검사 클릭] → [정보 입력] → [검사 시작]
    ↓
[잔여 횟수 확인] → [Gemini API 호출] → [실시간 스트리밍]
    ↓
[분석 완료] → [DB 저장] → [상세보기 페이지]
```

### 3.2 상세 단계

#### 단계 1: 새 검사 페이지 진입
**입력**:
- Sidebar 또는 대시보드에서 "새 검사" 버튼 클릭

**처리**:
- 클라이언트 라우터가 `/saju/new` 이동
- Next.js Middleware가 인증 확인
- 서버 컴포넌트에서 사용자 잔여 횟수 조회

**출력**:
- 새 검사 페이지 렌더링
- 폼 필드 표시: 이름, 생년월일, 출생시간, 성별
- 페이지 상단에 "잔여 검사 횟수: X회" 표시
- Sidebar에도 동일하게 표시

**엣지케이스**:
- **잔여 횟수 0회**: 페이지 진입 시 Alert 표시 "무료 체험이 종료되었습니다. 구독 페이지로 이동하시겠습니까?" → 확인 시 `/subscription` 이동

#### 단계 2: 검사 정보 입력
**입력**:
- 사용자가 폼 필드 입력
  - 이름: 텍스트 입력
  - 생년월일: Date Picker
  - 출생시간: Time Picker (시/분)
  - 출생시간 모름 체크박스
  - 성별: Radio 버튼 (남성/여성)

**처리**:
- React Hook Form으로 폼 상태 관리
- Zod 스키마로 실시간 유효성 검증
  - 이름: 필수, 1~100자
  - 생년월일: 필수, 과거 날짜만 허용
  - 출생시간: "모름" 체크 시 선택사항, 아니면 필수
  - 성별: 필수

**출력**:
- 입력값에 따라 에러 메시지 표시
- 모든 필드 유효 시 "사주 분석 시작" 버튼 활성화

**엣지케이스**:
- **미래 날짜 입력**: "생년월일은 과거 날짜여야 합니다" 에러 표시
- **빈 필드 제출**: "모든 필수 정보를 입력해주세요" Alert 표시
- **출생시간 모름**: 체크박스 선택 시 시간 입력 필드 비활성화, 대략적인 시간(12:00)으로 분석

#### 단계 3: 검사 시작 버튼 클릭
**입력**:
- 사용자가 "사주 분석 시작" 버튼 클릭

**처리**:
1. 클라이언트에서 Clerk `getToken()` 호출로 JWT 토큰 획득
2. `/api/saju/new` 엔드포인트에 POST 요청
   - Headers: `Authorization: Bearer {token}`
   - Body: 폼 데이터 (이름, 생년월일, 시간, 성별)
3. 버튼 비활성화 및 로딩 스피너 표시
4. 분석 진행 Dialog 표시 (모달 또는 전체 화면)

**출력**:
- 로딩 상태 UI 표시
- Dialog에 "분석 중입니다..." 메시지
- 배경 흐림 처리 (Backdrop)

**엣지케이스**:
- **네트워크 에러**: Alert "네트워크 연결을 확인해주세요" 표시, 재시도 버튼 제공
- **토큰 만료**: 401 에러 시 자동으로 `/sign-in` 리다이렉트

#### 단계 4: 백엔드 잔여 횟수 확인
**입력**:
- Next.js API Route가 요청 수신

**처리**:
1. Clerk `auth()` 함수로 JWT 토큰 검증, userId 추출
2. Supabase에서 사용자 데이터 조회:
   ```sql
   SELECT test_count, tier, model
   FROM users
   WHERE clerk_id = 'user_xxxxx';
   ```
3. 조건 분기:
   - **잔여 횟수 0회**: 403 Forbidden 에러 반환
   - **잔여 횟수 1회 이상**: 다음 단계로 진행

**출력**:
- 잔여 횟수 0회: 에러 응답 `{ error: 'NO_CREDITS', message: '잔여 검사 횟수가 부족합니다.' }`
- 잔여 횟수 있음: 계속 진행

**엣지케이스**:
- **동시 요청**: 트랜잭션으로 처리, 첫 요청만 성공
- **DB 연결 실패**: 500 에러 반환, 재시도 안내
- **사용자 레코드 없음**: 404 에러 반환, 회원가입 유도

#### 단계 5: Gemini API 호출 및 스트리밍
**입력**:
- 잔여 횟수 확인 완료 후 계속 진행

**처리**:
1. 사용자 tier에 따라 AI 모델 선택:
   - Free: `gemini-2.5-flash`
   - Pro: `gemini-2.5-pro`
2. 시스템 프롬프트 구성:
   ```
   당신은 사주와 명리학에 정통한 전문가입니다.
   생년월일 정보를 바탕으로 전통 명리학 이론에 근거하여 분석하세요.
   긍정적이고 희망적인 관점에서 서술하며, 구체적인 근거와 함께 설명하세요.
   ```
3. 사용자 프롬프트 구성:
   ```
   이름: {name}
   생년월일: {birthDate}
   출생시간: {birthTime}
   성별: {gender}

   위 정보를 바탕으로 상세한 사주 분석을 부탁드립니다.
   ```
4. Vercel AI SDK `streamText()` 호출:
   - model: `google(modelName)`
   - system: 시스템 프롬프트
   - prompt: 사용자 프롬프트
   - temperature: 0.7
   - maxTokens: 2000
5. 스트리밍 응답을 클라이언트로 전송 (SSE)

**출력**:
- 실시간 스트리밍 응답 (Server-Sent Events)
- 클라이언트에서 `useCompletion` 훅이 수신

**엣지케이스**:
- **Gemini API Rate Limit**: 429 에러 시 "잠시 후 다시 시도해주세요" 메시지, 60초 후 재시도 안내
- **Gemini API 서버 에러**: 500 에러 시 "AI 분석 중 오류가 발생했습니다" Alert, 관리자 알림
- **스트리밍 중단**: 네트워크 끊김 시 재연결 시도, 3회 실패 시 에러 표시

#### 단계 6: 실시간 스트리밍 표시
**입력**:
- 클라이언트 `useCompletion` 훅이 SSE 스트림 수신

**처리**:
1. `completion` 상태가 실시간으로 업데이트됨
2. Dialog 내부에 텍스트 렌더링
3. 스크롤 자동으로 하단 이동
4. 타이핑 효과 애니메이션 (선택사항)
5. `isLoading` 상태가 `true`인 동안 로딩 인디케이터 표시

**출력**:
- Dialog에 실시간으로 생성되는 텍스트 표시
- 하단에 점 3개 애니메이션 ("분석 중...")

**엣지케이스**:
- **스트림 지연**: 5초 이상 응답 없으면 "분석이 지연되고 있습니다" 메시지 추가 표시
- **긴 응답**: 2000 토큰 도달 시 자동 종료

#### 단계 7: 분석 완료 및 DB 저장
**입력**:
- Gemini API가 스트리밍 종료 신호 전송
- `useCompletion` 훅의 `onFinish` 콜백 호출

**처리**:
1. 백엔드에서 분석 완료 감지
2. Supabase에 분석 결과 저장:
   ```sql
   -- 분석 레코드 INSERT
   INSERT INTO analyses (
     user_id, name, birth_date, birth_time, is_time_unknown,
     gender, result, model, created_at
   ) VALUES (
     'uuid_user',
     '홍길동',
     '1990-01-01',
     '12:00:00',
     false,
     'male',
     'AI 생성 텍스트 전체',
     'gemini-2.5-flash',
     NOW()
   ) RETURNING id;

   -- 잔여 횟수 차감
   UPDATE users
   SET test_count = test_count - 1
   WHERE clerk_id = 'user_xxxxx';
   ```
3. 트랜잭션으로 원자성 보장
4. 생성된 분석 ID 반환

**출력**:
- 백엔드: `{ success: true, analysisId: 'uuid_analysis' }`
- 클라이언트: `onFinish` 콜백에서 analysisId 수신

**엣지케이스**:
- **DB 저장 실패**: 롤백 처리, 사용자에게 "저장 중 오류 발생" Alert, 잔여 횟수 복구
- **트랜잭션 실패**: 분석은 저장되었으나 횟수 차감 실패 → 관리자 알림, 수동 복구

#### 단계 8: 완료 Alert 및 리다이렉트
**입력**:
- 프론트엔드에서 `onFinish` 콜백 실행

**처리**:
1. Alert 표시: "사주 분석이 완료되었습니다!"
2. 확인 버튼 클릭 대기
3. 확인 클릭 시 `/saju/result/{analysisId}` 페이지로 리다이렉트
4. Dialog 닫기

**출력**:
- Alert 창 표시
- 확인 버튼 클릭 시 분석 상세보기 페이지로 이동

**엣지케이스**:
- **Alert 무시**: 5초 후 자동으로 리다이렉트
- **리다이렉트 실패**: 수동 URL 입력 안내

#### 단계 9: 분석 상세보기 페이지
**입력**:
- 사용자가 `/saju/result/{analysisId}` 페이지 진입

**처리**:
1. Next.js Middleware가 인증 확인
2. 서버 컴포넌트에서 Supabase에서 분석 데이터 조회:
   ```sql
   SELECT * FROM analyses
   WHERE id = 'uuid_analysis' AND user_id = 'uuid_user';
   ```
3. 권한 확인: 본인의 분석만 조회 가능
4. 데이터 파싱 및 렌더링

**출력**:
- 페이지 제목: "{이름}님의 사주 분석 결과"
- 입력 정보 요약 패널: 이름, 생년월일, 출생시간, 성별, 검사 일시, 사용 모델
- 분석 결과 섹션: AI 생성 텍스트 전체 내용 (마크다운 스타일)
- "목록으로 돌아가기" 버튼

**엣지케이스**:
- **존재하지 않는 ID**: 404 페이지 표시, "분석을 찾을 수 없습니다"
- **권한 없음**: 403 페이지 표시, "접근 권한이 없습니다"
- **데이터 로딩 실패**: 에러 메시지 표시, 재시도 버튼 제공

### 3.3 API 호출

| 단계 | API/SDK | 메서드 | 엔드포인트 |
|------|---------|--------|-----------|
| 검사 시작 | Next.js | POST | `/api/saju/new` |
| 잔여 횟수 확인 | Supabase | SELECT | `users` 테이블 |
| AI 분석 | Gemini API | streamGenerateContent | Vercel AI SDK 자동 호출 |
| 결과 저장 | Supabase | INSERT | `analyses` 테이블 |
| 횟수 차감 | Supabase | UPDATE | `users` 테이블 |
| 상세보기 | Supabase | SELECT | `analyses` 테이블 |

### 3.4 상태 변화

| 시점 | 잔여 횟수 | 분석 레코드 |
|------|----------|-----------|
| 검사 시작 전 | 3회 | 없음 |
| 분석 진행 중 | 3회 (아직 차감 안됨) | 없음 |
| 분석 완료 후 | 2회 | 1개 생성 |

---

## 4. 무료 → Pro 전환 플로우

### 4.1 플로우 다이어그램

```
[잔여 횟수 0회] → [구독 안내 Alert] → [구독 관리 페이지]
    ↓
[Pro로 업그레이드 클릭] → [카드 등록 페이지] → [토스페이먼츠 SDK]
    ↓
[카드 정보 입력] → [본인인증] → [성공 페이지] → [빌링키 발급]
    ↓
[첫 결제 수행] → [Pro 활성화] → [구독 관리 페이지]
```

### 4.2 상세 단계

#### 단계 1: 잔여 횟수 소진 감지
**입력**:
- 사용자가 잔여 횟수 0회 상태에서 "새 검사" 시도

**처리**:
1. `/saju/new` 페이지 진입 시 서버에서 잔여 횟수 확인
2. `test_count = 0` 감지
3. 또는 검사 시작 버튼 클릭 시 백엔드에서 403 에러 반환

**출력**:
- Alert 표시: "무료 체험이 종료되었습니다. Pro 요금제로 업그레이드하시겠습니까?"
- 확인/취소 버튼

**엣지케이스**:
- **취소 버튼 클릭**: Alert 닫고 대시보드로 이동
- **Alert 무시**: 페이지 상단에 배너 표시 "검사 횟수가 부족합니다. 구독하기 →"

#### 단계 2: 구독 관리 페이지 진입
**입력**:
- Alert에서 "확인" 버튼 클릭 또는 Sidebar에서 "구독 관리" 메뉴 클릭

**처리**:
- 클라이언트 라우터가 `/subscription` 이동
- 서버에서 현재 구독 정보 조회:
  ```sql
  SELECT u.tier, u.test_count, s.status, s.next_billing_date
  FROM users u
  LEFT JOIN subscriptions s ON u.id = s.user_id
  WHERE u.clerk_id = 'user_xxxxx';
  ```

**출력**:
- 구독 관리 페이지 렌더링
- 현재 구독 정보 카드:
  - 요금제: Free
  - 잔여 검사 횟수: 0회
  - 월 이용 횟수: 3회 (최초 제공, 리필 없음)
  - 사용 중인 AI 모델: Gemini 2.5 Flash
- "Pro로 업그레이드" 버튼 표시
- Pricing 비교 섹션 (Free vs Pro)

**엣지케이스**:
- **이미 Pro 구독자**: "이미 Pro 요금제를 사용 중입니다" 메시지 표시
- **결제 실패 이력**: "이전 결제가 실패했습니다. 카드를 다시 등록해주세요" 경고 표시

#### 단계 3: Pro로 업그레이드 버튼 클릭
**입력**:
- 사용자가 "Pro로 업그레이드" 버튼 클릭

**처리**:
1. 최종 확인 Dialog 표시:
   - "Pro 요금제로 업그레이드하시겠습니까?"
   - "월 9,900원이 청구되며, 월 10회 검사 가능합니다."
   - "첫 결제는 카드 등록 즉시 진행됩니다."
   - 확인/취소 버튼
2. 확인 클릭 시 `/subscription/register` 이동

**출력**:
- 확인 Dialog 표시
- 확인 클릭 시 카드 등록 페이지로 이동

**엣지케이스**:
- **취소 클릭**: Dialog 닫고 구독 관리 페이지 유지
- **이용약관 미동의**: "이용약관 및 개인정보처리방침에 동의해주세요" 체크박스 추가

#### 단계 4: 카드 등록 페이지
**입력**:
- 사용자가 `/subscription/register` 페이지 진입

**처리**:
1. 토스페이먼츠 SDK 초기화:
   ```typescript
   const tossPayments = await loadTossPayments(clientKey);
   const payment = tossPayments.payment({ customerKey });
   ```
2. `customerKey` 생성: UUID v4 사용
3. `customerKey`를 세션 또는 쿠키에 임시 저장
4. UI 렌더링

**출력**:
- 페이지 제목: "결제 카드 등록"
- 설명: "구독 결제에 사용할 카드를 등록해주세요. 카드 정보는 안전하게 보호됩니다."
- "카드 등록하기" 버튼
- 취소 버튼 (대시보드로 복귀)

**엣지케이스**:
- **SDK 로드 실패**: "결제 시스템을 불러올 수 없습니다. 새로고침 후 다시 시도해주세요" Alert
- **브라우저 호환성**: IE 등 구형 브라우저는 "지원하지 않는 브라우저입니다" 안내

#### 단계 5: 카드 등록하기 버튼 클릭
**입력**:
- 사용자가 "카드 등록하기" 버튼 클릭

**처리**:
1. 토스페이먼츠 SDK `requestBillingAuth()` 호출:
   ```typescript
   await payment.requestBillingAuth({
     method: 'CARD',
     successUrl: `${window.location.origin}/subscription/success`,
     failUrl: `${window.location.origin}/subscription/fail`,
     customerEmail: user.email,
     customerName: user.name,
   });
   ```
2. 토스페이먼츠 결제창 팝업 또는 리다이렉트
3. 사용자가 카드 정보 입력 및 본인인증 진행

**출력**:
- 토스페이먼츠 결제창 표시
- 카드번호, 유효기간, CVC, 비밀번호 앞 2자리, 생년월일 입력 필드
- 본인인증 단계 (SMS, ARS 등)

**엣지케이스**:
- **사용자 취소**: 팝업 닫기 시 카드 등록 페이지로 복귀, "카드 등록이 취소되었습니다" 메시지
- **카드사 거절**: "카드사에서 승인을 거부했습니다" 에러 표시, 다른 카드 사용 안내
- **본인인증 실패**: "본인인증에 실패했습니다" 에러 표시, 재시도 안내

#### 단계 6: 카드 등록 성공
**입력**:
- 토스페이먼츠가 본인인증 성공 후 `successUrl`로 리다이렉트
- URL 파라미터:
  - `authKey`: 빌링키 발급에 사용할 일회성 키
  - `customerKey`: 앞서 생성한 UUID

**처리**:
1. `/subscription/success` 페이지에서 파라미터 추출
2. 백엔드 API `/api/subscription/confirm` 호출:
   ```typescript
   POST /api/subscription/confirm
   {
     "authKey": "xxxxxxxx",
     "customerKey": "uuid-xxxx"
   }
   ```
3. 로딩 스피너 표시: "카드 등록 처리 중..."

**출력**:
- 로딩 화면 표시
- "카드 등록 처리 중입니다. 잠시만 기다려주세요." 메시지

**엣지케이스**:
- **파라미터 누락**: `/subscription/fail` 페이지로 리다이렉트
- **authKey 만료**: 10분 이내 처리해야 함, 만료 시 "세션이 만료되었습니다" 에러

#### 단계 7: 빌링키 발급 (백엔드)
**입력**:
- 백엔드가 `/api/subscription/confirm` 요청 수신

**처리**:
1. 토스페이먼츠 빌링키 발급 API 호출:
   ```http
   POST https://api.tosspayments.com/v1/billing/authorizations/issue
   Authorization: Basic {Base64(secretKey:)}
   Content-Type: application/json

   {
     "authKey": "xxxxxxxx",
     "customerKey": "uuid-xxxx"
   }
   ```
2. 응답 수신:
   ```json
   {
     "billingKey": "BK_xxxxxxxxxx",
     "cardCompany": "현대카드",
     "cardNumber": "433012******1234",
     "authenticatedAt": "2025-10-26T10:00:00+09:00"
   }
   ```
3. Supabase `subscriptions` 테이블에 레코드 생성:
   ```sql
   INSERT INTO subscriptions (
     user_id, billing_key, customer_key, card_number,
     card_company, status, next_billing_date
   ) VALUES (
     'uuid_user',
     'BK_xxxxxxxxxx',
     'uuid-xxxx',
     '433012******1234',
     '현대카드',
     'pending',
     NOW() + INTERVAL '30 days'
   );
   ```
4. 상태는 `pending`으로 설정 (첫 결제 전)

**출력**:
- 빌링키 발급 성공
- `{ success: true, billingKey: 'BK_xxx' }`

**엣지케이스**:
- **토스 API 에러**: 에러 코드별 처리
  - `UNAUTHORIZED_KEY`: API 키 오류, 관리자 알림
  - `INVALID_BILLING_AUTH`: authKey 유효하지 않음, 사용자에게 재시도 안내
  - `NOT_SUPPORTED_METHOD`: 자동결제 미계약, 관리자 알림
- **DB 저장 실패**: 롤백 처리, 빌링키 삭제 API 호출

#### 단계 8: 첫 결제 수행
**입력**:
- 빌링키 발급 성공 후 자동으로 첫 결제 진행

**처리**:
1. 토스페이먼츠 자동결제 승인 API 호출:
   ```http
   POST https://api.tosspayments.com/v1/billing/{billingKey}
   Authorization: Basic {Base64(secretKey:)}
   Content-Type: application/json

   {
     "customerKey": "uuid-xxxx",
     "amount": 9900,
     "orderId": "ORDER_20251026_xxxx",
     "orderName": "Saju맛피아 Pro 구독",
     "customerEmail": "user@example.com",
     "customerName": "홍길동"
   }
   ```
2. 응답 수신:
   ```json
   {
     "paymentKey": "PK_xxxxxxxxxx",
     "orderId": "ORDER_20251026_xxxx",
     "status": "DONE",
     "totalAmount": 9900,
     "approvedAt": "2025-10-26T10:01:00+09:00"
   }
   ```
3. Supabase 업데이트:
   ```sql
   -- 구독 상태를 active로 변경
   UPDATE subscriptions
   SET status = 'active', last_billing_date = NOW()
   WHERE billing_key = 'BK_xxxxxxxxxx';

   -- 사용자 tier를 Pro로 변경, 검사 횟수 10회 부여
   UPDATE users
   SET tier = 'pro', test_count = 10, model = 'gemini-2.5-pro'
   WHERE clerk_id = 'user_xxxxx';
   ```

**출력**:
- 첫 결제 성공
- Pro 구독 활성화

**엣지케이스**:
- **결제 실패**:
  - `REJECT_CARD_PAYMENT`: 한도초과/잔액부족, 사용자에게 안내 "카드 한도를 확인해주세요"
  - `INVALID_CARD_EXPIRATION`: 유효기간 만료, "카드 유효기간을 확인해주세요"
  - 결제 실패 시 빌링키 삭제 및 구독 레코드 삭제
- **부분 업데이트 실패**: 트랜잭션으로 원자성 보장, 실패 시 롤백

#### 단계 9: 성공 처리 및 리다이렉트
**입력**:
- 백엔드가 첫 결제 완료 후 성공 응답 반환

**처리**:
1. 프론트엔드가 성공 응답 수신
2. Alert 표시: "Pro 구독이 활성화되었습니다! 이제 월 10회 사주 분석을 이용하실 수 있습니다."
3. 확인 클릭 시 `/subscription` 페이지로 리다이렉트

**출력**:
- 성공 Alert
- 구독 관리 페이지로 이동
- Pro 구독 정보 표시:
  - 요금제: Pro
  - 잔여 검사 횟수: 10/10회
  - 다음 결제일: 2025-11-25
  - 사용 중인 AI 모델: Gemini 2.5 Pro
- "구독 취소" 버튼 표시

**엣지케이스**:
- **Alert 무시**: 3초 후 자동으로 리다이렉트
- **리다이렉트 실패**: 수동 URL 입력 안내

### 4.3 API 호출

| 단계 | API/SDK | 메서드 | 엔드포인트 |
|------|---------|--------|-----------|
| 카드 등록 요청 | 토스 SDK | `requestBillingAuth()` | 토스 API |
| 빌링키 발급 | 토스 API | POST | `/v1/billing/authorizations/issue` |
| 빌링키 저장 | Supabase | INSERT | `subscriptions` 테이블 |
| 첫 결제 | 토스 API | POST | `/v1/billing/{billingKey}` |
| Pro 활성화 | Supabase | UPDATE | `users`, `subscriptions` 테이블 |

### 4.4 상태 변화

| 시점 | tier | test_count | subscription.status |
|------|------|-----------|---------------------|
| 전환 전 | free | 0 | - |
| 빌링키 발급 | free | 0 | pending |
| 첫 결제 성공 | pro | 10 | active |

---

## 5. Pro 사용자 정기 결제 플로우

### 5.1 플로우 다이어그램

```
[Supabase Cron] → [매일 02:00 실행] → [Next.js API 호출]
    ↓
[Cron Secret 검증] → [오늘 결제일인 구독 조회]
    ↓
[각 구독 처리] → [토스 자동결제 API] → [성공/실패 분기]
    ↓                    ↓
[성공] → [다음 결제일 연장]   [실패] → [구독 해지]
         [검사 횟수 리셋]
```

### 5.2 상세 단계

#### 단계 1: Supabase Cron 실행
**입력**:
- 매일 오전 2시 (KST) Cron 작업 자동 실행

**처리**:
1. Supabase `pg_cron` 확장이 스케줄에 따라 함수 실행
2. `process_subscription_payments()` 함수 호출:
   ```sql
   SELECT cron.schedule(
     'process-subscription-payments',
     '0 2 * * *',
     'SELECT process_subscription_payments();'
   );
   ```
3. 함수 내부에서 Next.js API 호출:
   ```sql
   PERFORM net.http_post(
     url := 'https://yourdomain.com/api/subscription/process',
     headers := jsonb_build_object(
       'Content-Type', 'application/json',
       'X-Cron-Secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'cron_secret')
     ),
     body := jsonb_build_object('date', CURRENT_DATE::text)
   );
   ```

**출력**:
- Next.js API `/api/subscription/process` 호출

**엣지케이스**:
- **Cron 실행 실패**: Supabase 로그 기록, 관리자 알림
- **네트워크 에러**: 재시도 로직 없음, 다음날 재실행 (결제일 지난 구독도 처리)
- **API 타임아웃**: 60초 제한, 초과 시 에러 로그

#### 단계 2: Cron Secret 검증
**입력**:
- Next.js API가 POST 요청 수신

**처리**:
1. 헤더에서 `X-Cron-Secret` 추출
2. 환경 변수 `CRON_SECRET`과 비교
3. 일치하지 않으면 401 Unauthorized 반환

**출력**:
- 검증 성공: 다음 단계로 진행
- 검증 실패: 401 에러 응답

**엣지케이스**:
- **Secret 불일치**: 무단 접근 차단, 에러 로그 기록
- **Secret 누락**: "Cron Secret이 설정되지 않았습니다" 관리자 알림

#### 단계 3: 오늘 결제일인 구독 조회
**입력**:
- Secret 검증 통과 후 계속 진행

**처리**:
1. Supabase에서 오늘 결제일인 구독 조회:
   ```sql
   SELECT s.*, u.clerk_id, u.email
   FROM subscriptions s
   JOIN users u ON s.user_id = u.id
   WHERE s.status = 'active'
     AND DATE(s.next_billing_date) <= CURRENT_DATE;
   ```
2. 조회된 구독 목록 반환

**출력**:
- 결제 대상 구독 배열
- 예: `[{ id: 'sub1', billingKey: 'BK_xxx', ... }, ...]`

**엣지케이스**:
- **대상 없음**: 빈 배열 반환, "처리할 구독이 없습니다" 로그 기록, 정상 종료
- **다음 결제일 과거**: 지난 결제일도 포함하여 처리 (결제 누락 방지)

#### 단계 4: 각 구독에 대해 결제 처리
**입력**:
- 구독 배열 순회

**처리**:
1. 각 구독에 대해 순차적으로 결제 시도
2. 토스페이먼츠 자동결제 API 호출:
   ```http
   POST https://api.tosspayments.com/v1/billing/{billingKey}
   {
     "customerKey": "uuid-xxxx",
     "amount": 9900,
     "orderId": "ORDER_20251126_xxxx",
     "orderName": "Saju맛피아 Pro 구독 (11월)",
     "customerEmail": "user@example.com",
     "customerName": "홍길동"
   }
   ```
3. 응답 수신 및 성공/실패 분기

**출력**:
- 각 구독별 결제 결과

**엣지케이스**:
- **일부 성공, 일부 실패**: 각각 독립적으로 처리, 실패한 건은 해지 처리
- **모든 구독 실패**: 에러 로그 기록, 관리자 알림
- **무한 루프 방지**: 한 번에 최대 100건까지만 처리

#### 단계 5: 결제 성공 처리
**입력**:
- 토스페이먼츠 API 응답 `status: 'DONE'`

**처리**:
1. Supabase 업데이트:
   ```sql
   -- 다음 결제일 30일 연장
   UPDATE subscriptions
   SET last_billing_date = NOW(),
       next_billing_date = NOW() + INTERVAL '30 days'
   WHERE id = 'sub_id';

   -- 검사 횟수 10회로 리셋
   UPDATE users
   SET test_count = 10
   WHERE id = 'user_id';
   ```
2. 트랜잭션으로 원자성 보장
3. 성공 로그 기록

**출력**:
- 구독 연장 완료
- 검사 횟수 리셋 완료

**엣지케이스**:
- **DB 업데이트 실패**: 롤백 처리, 다음날 재시도
- **부분 업데이트**: 트랜잭션으로 방지

#### 단계 6: 결제 실패 처리
**입력**:
- 토스페이먼츠 API 에러 응답

**처리**:
1. 에러 코드 확인:
   - `REJECT_CARD_PAYMENT`: 한도초과/잔액부족
   - `INVALID_CARD_EXPIRATION`: 카드 만료
   - `INVALID_BILLING_KEY`: 빌링키 유효하지 않음
2. Supabase 업데이트:
   ```sql
   -- 구독 상태를 payment_failed로 변경
   UPDATE subscriptions
   SET status = 'payment_failed',
       billing_key_deleted_at = NOW()
   WHERE id = 'sub_id';

   -- 사용자 tier를 free로 변경, 검사 횟수 0으로 리셋
   UPDATE users
   SET tier = 'free', test_count = 0, model = 'gemini-2.5-flash'
   WHERE id = 'user_id';
   ```
3. 빌링키 삭제 API 호출 (선택사항):
   ```http
   DELETE https://api.tosspayments.com/v1/billing/{billingKey}
   ```
4. 사용자에게 이메일 통보 (선택사항)

**출력**:
- 구독 해지 완료
- Free tier로 다운그레이드

**엣지케이스**:
- **빌링키 삭제 실패**: 로그 기록, 수동 삭제 필요
- **이메일 전송 실패**: 로그 기록, 사용자가 로그인 시 Alert 표시

#### 단계 7: 결과 반환
**입력**:
- 모든 구독 처리 완료

**처리**:
1. 결과 집계:
   ```json
   {
     "success": true,
     "processed": 10,
     "results": [
       { "subscriptionId": "sub1", "success": true },
       { "subscriptionId": "sub2", "success": false, "error": "Payment failed" }
     ]
   }
   ```
2. 응답 반환

**출력**:
- Supabase Cron에게 200 OK 응답

**엣지케이스**:
- **부분 실패**: 성공/실패 건수 모두 로그 기록
- **전체 실패**: 관리자 알림, 수동 확인 필요

### 5.3 API 호출

| 단계 | API/SDK | 메서드 | 엔드포인트 |
|------|---------|--------|-----------|
| Cron 실행 | Supabase | pg_cron | - |
| API 호출 | Supabase | pg_net | `/api/subscription/process` |
| 구독 조회 | Supabase | SELECT | `subscriptions` 테이블 |
| 자동결제 | 토스 API | POST | `/v1/billing/{billingKey}` |
| 상태 업데이트 | Supabase | UPDATE | `subscriptions`, `users` 테이블 |

### 5.4 상태 변화

#### 성공 케이스
| 시점 | next_billing_date | test_count | status |
|------|-------------------|-----------|--------|
| 결제 전 | 2025-10-26 | 3 | active |
| 결제 후 | 2025-11-25 | 10 | active |

#### 실패 케이스
| 시점 | tier | test_count | subscription.status |
|------|------|-----------|---------------------|
| 결제 전 | pro | 3 | active |
| 결제 실패 후 | free | 0 | payment_failed |

---

## 6. 구독 관리 플로우

### 6.1 구독 취소 플로우

#### 6.1.1 플로우 다이어그램
```
[구독 관리 페이지] → [구독 취소 클릭] → [확인 Dialog]
    ↓
[API 호출] → [DB 업데이트] → [상태 변경: cancelled]
    ↓
[페이지 새로고침] → [취소 예정 상태 표시]
```

#### 6.1.2 상세 단계

**단계 1: 구독 취소 버튼 클릭**

**입력**:
- Pro 활성 구독 상태에서 "구독 취소" 버튼 클릭

**처리**:
1. 확인 Dialog 표시:
   - "정말 구독을 취소하시겠습니까?"
   - "다음 결제일({날짜})까지 Pro 혜택을 계속 이용하실 수 있습니다."
   - "취소 후에도 결제일 전까지는 언제든 구독을 재개할 수 있습니다."
   - 확인/취소 버튼

**출력**:
- 확인 Dialog 표시

**엣지케이스**:
- **이미 취소 상태**: "이미 구독 취소가 예정되어 있습니다" Alert
- **결제일 당일**: "오늘이 결제일입니다. 취소 시 즉시 해지됩니다" 경고

**단계 2: 확인 클릭**

**입력**:
- Dialog에서 "확인" 버튼 클릭

**처리**:
1. 백엔드 API `/api/subscription/cancel` 호출:
   ```typescript
   POST /api/subscription/cancel
   Headers: Authorization: Bearer {token}
   ```
2. 로딩 스피너 표시

**출력**:
- 로딩 상태 UI

**단계 3: 백엔드 구독 취소 처리**

**입력**:
- 백엔드가 취소 요청 수신

**처리**:
1. 인증 확인: Clerk `auth()` 호출
2. 현재 구독 조회:
   ```sql
   SELECT * FROM subscriptions
   WHERE user_id = 'uuid_user' AND status = 'active';
   ```
3. DB 업데이트:
   ```sql
   UPDATE subscriptions
   SET status = 'cancelled'
   WHERE id = 'sub_id';
   ```
4. 빌링키는 유지 (재개 가능하도록)
5. 검사 횟수는 유지 (다음 결제일까지 사용 가능)

**출력**:
- `{ success: true, message: '구독이 취소되었습니다. {날짜}까지 이용 가능합니다.' }`

**엣지케이스**:
- **활성 구독 없음**: 404 에러, "활성 구독이 없습니다"
- **이미 취소됨**: 400 에러, "이미 취소된 구독입니다"
- **DB 업데이트 실패**: 500 에러, "구독 취소에 실패했습니다"

**단계 4: 페이지 새로고침**

**입력**:
- 백엔드에서 성공 응답 수신

**처리**:
1. Alert 표시: "구독이 취소되었습니다. {날짜}까지 Pro 혜택을 계속 이용하실 수 있습니다."
2. 확인 클릭 시 페이지 새로고침

**출력**:
- 구독 관리 페이지 리렌더링
- 현재 구독 정보 카드:
  - 요금제: Pro (취소 예정)
  - 잔여 검사 횟수: X/10회
  - 다음 결제일: 없음 (2025-11-25까지 이용 가능)
  - 상태: "구독 취소 예정"
- "구독 재개" 버튼 표시
- "빌링키 삭제" 버튼 표시 (선택사항)

**엣지케이스**:
- **페이지 새로고침 실패**: 수동 새로고침 안내

### 6.2 구독 재개 플로우

#### 6.2.1 플로우 다이어그램
```
[구독 관리 페이지] → [구독 재개 클릭] → [확인 Dialog]
    ↓
[API 호출] → [DB 업데이트] → [상태 변경: active]
    ↓
[페이지 새로고침] → [활성 상태 표시]
```

#### 6.2.2 상세 단계

**단계 1: 구독 재개 버튼 클릭**

**입력**:
- 취소 예정 상태에서 "구독 재개" 버튼 클릭

**처리**:
1. 확인 Dialog 표시:
   - "구독을 재개하시겠습니까?"
   - "다음 결제일({날짜})부터 정상적으로 결제됩니다."
   - 확인/취소 버튼

**출력**:
- 확인 Dialog 표시

**엣지케이스**:
- **이미 활성 상태**: "이미 활성 구독입니다" Alert
- **결제일 지남**: "결제일이 지나 빌링키가 삭제되었습니다. 카드를 다시 등록해주세요" 안내

**단계 2: 백엔드 구독 재개 처리**

**입력**:
- 백엔드가 재개 요청 수신

**처리**:
1. 현재 구독 조회:
   ```sql
   SELECT * FROM subscriptions
   WHERE user_id = 'uuid_user' AND status = 'cancelled';
   ```
2. 다음 결제일 확인:
   - 결제일이 지나지 않았는지 확인
   - 지났으면 400 에러 반환
3. DB 업데이트:
   ```sql
   UPDATE subscriptions
   SET status = 'active'
   WHERE id = 'sub_id';
   ```

**출력**:
- `{ success: true, message: '구독이 재개되었습니다.' }`

**엣지케이스**:
- **결제일 지남**: 400 에러, "구독 기간이 만료되었습니다. 카드를 다시 등록해주세요"
- **빌링키 삭제됨**: 400 에러, "빌링키가 삭제되었습니다. 카드를 다시 등록해주세요"

**단계 3: 페이지 새로고침**

**처리**:
- Alert 표시: "구독이 재개되었습니다."
- 페이지 새로고침

**출력**:
- 구독 관리 페이지 리렌더링
- 현재 구독 정보 카드:
  - 요금제: Pro
  - 잔여 검사 횟수: X/10회
  - 다음 결제일: 2025-11-25
  - 상태: "활성"
- "구독 취소" 버튼 표시

### 6.3 구독 해지 (다음 결제일 도달)

#### 6.3.1 플로우 다이어그램
```
[Cron 실행] → [취소 예정 + 결제일 도달 조회]
    ↓
[빌링키 삭제] → [DB 업데이트] → [Free tier 전환]
```

#### 6.3.2 상세 단계

**단계 1: Cron에서 해지 대상 조회**

**처리**:
1. Supabase Cron이 매일 02:00 실행
2. `/api/subscription/process` API에서 해지 대상 조회:
   ```sql
   SELECT * FROM subscriptions
   WHERE status = 'cancelled'
     AND DATE(next_billing_date) <= CURRENT_DATE;
   ```

**출력**:
- 해지 대상 구독 배열

**단계 2: 빌링키 삭제**

**처리**:
1. 토스페이먼츠 빌링키 삭제 API 호출:
   ```http
   DELETE https://api.tosspayments.com/v1/billing/{billingKey}
   Authorization: Basic {Base64(secretKey:)}
   ```
2. 응답 확인

**출력**:
- 빌링키 삭제 완료

**엣지케이스**:
- **빌링키 이미 삭제됨**: 404 에러, 무시하고 계속 진행
- **API 에러**: 로그 기록, 수동 삭제 필요

**단계 3: DB 업데이트**

**처리**:
```sql
-- 구독 상태를 inactive로 변경
UPDATE subscriptions
SET status = 'inactive',
    billing_key_deleted_at = NOW()
WHERE id = 'sub_id';

-- 사용자 tier를 free로 변경, 검사 횟수 0으로 리셋
UPDATE users
SET tier = 'free', test_count = 0, model = 'gemini-2.5-flash'
WHERE id = 'user_id';
```

**출력**:
- 구독 해지 완료

**단계 4: 사용자 로그인 시 안내**

**입력**:
- 사용자가 로그인 후 구독 관리 페이지 진입

**처리**:
- 서버에서 구독 상태 조회
- `status = 'inactive'` 감지

**출력**:
- Alert 표시: "구독이 해지되었습니다. 다시 구독하시려면 카드를 등록해주세요."
- 구독 관리 페이지:
  - 요금제: Free
  - 잔여 검사 횟수: 0회
  - 상태: "해지됨"
- "다시 구독하기" 버튼 표시

### 6.4 API 호출

| 플로우 | API/SDK | 메서드 | 엔드포인트 |
|--------|---------|--------|-----------|
| 구독 취소 | Next.js | POST | `/api/subscription/cancel` |
| 구독 재개 | Next.js | POST | `/api/subscription/resume` |
| 빌링키 삭제 | 토스 API | DELETE | `/v1/billing/{billingKey}` |
| 상태 업데이트 | Supabase | UPDATE | `subscriptions`, `users` 테이블 |

### 6.5 상태 변화

#### 구독 취소
| 시점 | subscription.status | test_count | 빌링키 |
|------|---------------------|-----------|--------|
| 취소 전 | active | 5 | 유지 |
| 취소 후 | cancelled | 5 | 유지 |

#### 구독 재개
| 시점 | subscription.status | test_count | 빌링키 |
|------|---------------------|-----------|--------|
| 재개 전 | cancelled | 5 | 유지 |
| 재개 후 | active | 5 | 유지 |

#### 구독 해지
| 시점 | tier | test_count | subscription.status | 빌링키 |
|------|------|-----------|---------------------|--------|
| 해지 전 | pro | 5 | cancelled | 유지 |
| 해지 후 | free | 0 | inactive | 삭제 |

---

## 7. 분석 이력 조회 플로우

### 7.1 플로우 다이어그램

```
[대시보드] → [검사 내역 그리드] → [검색/필터링]
    ↓
[카드 클릭] → [분석 상세보기 페이지]
```

### 7.2 상세 단계

#### 단계 1: 대시보드 페이지 진입
**입력**:
- 사용자가 로그인 후 `/dashboard` 접속 또는 Header/Sidebar 메뉴 클릭

**처리**:
1. Next.js Middleware가 인증 확인
2. 서버 컴포넌트에서 분석 목록 조회:
   ```sql
   SELECT id, name, birth_date, birth_time, gender, created_at, model
   FROM analyses
   WHERE user_id = 'uuid_user'
   ORDER BY created_at DESC
   LIMIT 20 OFFSET 0;
   ```
3. 페이지네이션 정보 조회:
   ```sql
   SELECT COUNT(*) FROM analyses WHERE user_id = 'uuid_user';
   ```

**출력**:
- 대시보드 페이지 렌더링
- 페이지 제목: "사주 분석 내역"
- 페이지 설명: "과거에 수행한 사주 분석 결과를 확인하세요"
- 검색 바 표시
- 검사 내역 그리드 (3 column) 표시
- 각 카드 정보:
  - 검사자 이름
  - 생년월일
  - 검사 일시
  - 사용된 모델 (Free/Pro 뱃지)

**엣지케이스**:
- **검사 내역 없음**: 빈 상태 UI 표시
  - 일러스트
  - "아직 검사 내역이 없습니다"
  - "첫 사주 분석을 시작해보세요" CTA 버튼
- **로딩 상태**: 스켈레톤 UI 표시

#### 단계 2: 검색 기능
**입력**:
- 사용자가 검색 바에 검사자 이름 입력

**처리**:
1. 입력값에 따라 실시간 필터링 (debounce 500ms)
2. 클라이언트에서 API 호출:
   ```typescript
   GET /api/saju/analyses?search={name}&limit=20&offset=0
   ```
3. 백엔드에서 Supabase 조회:
   ```sql
   SELECT id, name, birth_date, birth_time, gender, created_at, model
   FROM analyses
   WHERE user_id = 'uuid_user'
     AND name ILIKE '%{search}%'
   ORDER BY created_at DESC
   LIMIT 20 OFFSET 0;
   ```

**출력**:
- 검색 결과에 맞춰 그리드 업데이트
- "'{검색어}' 검색 결과 {N}건" 표시

**엣지케이스**:
- **검색 결과 없음**: "검색 결과가 없습니다" 메시지 표시
- **빈 검색어**: 전체 목록 표시

#### 단계 3: 페이지네이션
**입력**:
- 사용자가 페이지 번호 클릭

**처리**:
1. offset 계산: `(page - 1) * 20`
2. API 호출:
   ```typescript
   GET /api/saju/analyses?limit=20&offset={offset}
   ```
3. Supabase 조회 (위와 동일)

**출력**:
- 해당 페이지의 검사 내역 표시
- 페이지네이션 UI 업데이트

**엣지케이스**:
- **마지막 페이지**: "다음" 버튼 비활성화
- **첫 페이지**: "이전" 버튼 비활성화

#### 단계 4: 카드 클릭
**입력**:
- 사용자가 검사 내역 카드 클릭

**처리**:
- 클라이언트 라우터가 `/saju/result/{analysisId}` 이동

**출력**:
- 분석 상세보기 페이지로 전환

#### 단계 5: 분석 상세보기 페이지
**입력**:
- 사용자가 `/saju/result/{analysisId}` 페이지 진입

**처리**:
1. Next.js Middleware가 인증 확인
2. 서버 컴포넌트에서 분석 데이터 조회:
   ```sql
   SELECT a.*, u.clerk_id
   FROM analyses a
   JOIN users u ON a.user_id = u.id
   WHERE a.id = 'uuid_analysis';
   ```
3. 권한 확인: `u.clerk_id`가 현재 사용자와 일치하는지 확인
4. 데이터 렌더링

**출력**:
- 페이지 제목: "{이름}님의 사주 분석 결과"
- 페이지 설명: "생년월일: {날짜}"
- 입력 정보 요약 패널:
  - 이름, 생년월일, 출생시간, 성별
  - 검사 일시: "2025년 10월 26일 오후 3시 30분"
  - 사용된 모델: "Gemini 2.5 Flash" 또는 "Gemini 2.5 Pro" 뱃지
- 분석 결과 섹션:
  - AI 생성 텍스트 전체 내용
  - 마크다운 스타일 적용 (제목, 단락, 강조 등)
- "목록으로 돌아가기" 버튼 (대시보드로 이동)

**엣지케이스**:
- **존재하지 않는 ID**: 404 페이지 표시, "분석을 찾을 수 없습니다"
- **권한 없음**: 403 페이지 표시, "접근 권한이 없습니다"
- **데이터 로딩 실패**: 에러 메시지 표시, "데이터를 불러올 수 없습니다. 새로고침 후 다시 시도해주세요"

### 7.3 API 호출

| 단계 | API/SDK | 메서드 | 엔드포인트 |
|------|---------|--------|-----------|
| 목록 조회 | Supabase | SELECT | `analyses` 테이블 |
| 검색 | Next.js | GET | `/api/saju/analyses?search={name}` |
| 상세 조회 | Supabase | SELECT | `analyses` 테이블 (JOIN users) |

---

## 8. 엣지케이스 및 에러 처리

### 8.1 인증 관련

#### 8.1.1 세션 만료
**시나리오**: 사용자가 브라우저를 오래 열어둔 채 방치

**처리**:
1. Next.js Middleware에서 세션 확인
2. 만료된 세션 감지 시 `/sign-in` 리다이렉트
3. 원래 접근하려던 URL을 쿼리 파라미터로 전달
4. 로그인 후 원래 페이지로 자동 리다이렉트

**UI**:
- Alert: "세션이 만료되었습니다. 다시 로그인해주세요."

#### 8.1.2 Webhook 지연
**시나리오**: Clerk Webhook이 처리되기 전에 사용자가 대시보드 접근

**처리**:
1. 대시보드 서버 컴포넌트에서 Supabase 조회 시도
2. 레코드 없으면 최대 5초 동안 1초마다 재시도
3. 5초 후에도 없으면 에러 페이지 표시

**UI**:
- 로딩 스피너: "계정 정보를 불러오는 중입니다..."
- 5초 후: "계정 설정 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요."

#### 8.1.3 중복 가입 시도
**시나리오**: 이미 가입한 Google 계정으로 회원가입 시도

**처리**:
1. Clerk SDK가 자동으로 로그인 처리
2. 대시보드로 리다이렉트

**UI**:
- Alert: "이미 가입된 계정입니다. 로그인되었습니다."

### 8.2 결제 관련

#### 8.2.1 카드 정보 오류
**시나리오**: 유효하지 않은 카드 정보 입력

**처리**:
1. 토스페이먼츠 SDK가 자동 검증
2. 에러 코드 반환
3. 사용자 친화적 메시지 표시

**UI**:
- "카드 번호가 유효하지 않습니다"
- "유효기간을 확인해주세요"
- "CVC 번호를 확인해주세요"

#### 8.2.2 한도초과/잔액부족
**시나리오**: 결제 시 카드 한도초과 또는 잔액부족

**처리**:
1. 토스페이먼츠 API 에러 코드 `REJECT_CARD_PAYMENT`
2. 사용자에게 안내 메시지 표시
3. 다른 카드 사용 권장

**UI**:
- Alert: "카드 승인이 거부되었습니다. 카드 한도 또는 잔액을 확인해주세요."
- "다른 카드로 시도하기" 버튼

#### 8.2.3 정기 결제 실패
**시나리오**: Cron 실행 중 자동결제 실패

**처리**:
1. 구독 상태를 `payment_failed`로 변경
2. 빌링키 삭제
3. Free tier로 다운그레이드
4. 사용자에게 이메일 통보 (선택사항)

**UI**:
- 로그인 시 Alert: "정기 결제에 실패했습니다. 구독이 해지되었습니다. 다시 구독하시려면 카드를 등록해주세요."

#### 8.2.4 빌링키 삭제 (사용자가 카드 삭제)
**시나리오**: 사용자가 토스페이먼츠 앱에서 카드 삭제

**처리**:
1. 토스페이먼츠 Webhook `BILLING_DELETED` 수신
2. Supabase `subscriptions` 테이블 업데이트:
   ```sql
   UPDATE subscriptions
   SET status = 'cancelled',
       billing_key_deleted_at = NOW()
   WHERE billing_key = 'BK_xxx';
   ```
3. 다음 결제일까지 Pro 혜택 유지

**UI**:
- 로그인 시 Alert: "결제 카드가 삭제되었습니다. 다음 결제일({날짜})까지 Pro 혜택을 이용하실 수 있습니다. 이후 자동으로 해지됩니다."

### 8.3 AI 분석 관련

#### 8.3.1 Gemini API Rate Limit
**시나리오**: 무료 tier 한도 초과 (15 RPM)

**처리**:
1. 백엔드에서 429 에러 수신
2. 사용자에게 안내 메시지 표시
3. 60초 후 재시도 권장

**UI**:
- Alert: "일시적으로 요청이 많아 분석을 시작할 수 없습니다. 잠시 후 다시 시도해주세요."
- 60초 카운트다운 타이머 표시

#### 8.3.2 스트리밍 중단
**시나리오**: 네트워크 끊김으로 스트리밍 중단

**처리**:
1. 클라이언트에서 연결 끊김 감지
2. 자동으로 재연결 시도 (최대 3회)
3. 3회 실패 시 에러 메시지 표시

**UI**:
- 재연결 중: "연결이 끊겼습니다. 재연결 중입니다..."
- 3회 실패 후: "네트워크 연결을 확인 후 다시 시도해주세요." + 재시도 버튼

#### 8.3.3 분석 완료 후 저장 실패
**시나리오**: AI 분석은 완료되었으나 DB 저장 실패

**처리**:
1. 백엔드에서 트랜잭션 롤백
2. 사용자에게 에러 메시지 표시
3. 잔여 횟수 복구

**UI**:
- Alert: "분석 결과 저장 중 오류가 발생했습니다. 다시 시도해주세요."
- 확인 클릭 시 새 검사 페이지로 복귀

#### 8.3.4 긴 응답 시간
**시나리오**: Gemini API 응답이 30초 이상 소요

**처리**:
1. Vercel Edge Runtime은 타임아웃 없음
2. 그러나 사용자 경험을 위해 30초 경과 시 안내 메시지 표시

**UI**:
- 30초 후: "분석이 평소보다 오래 걸리고 있습니다. 잠시만 기다려주세요."
- 60초 후: "분석이 지연되고 있습니다. 새로고침 후 다시 시도해주세요." + 재시도 버튼

### 8.4 데이터베이스 관련

#### 8.4.1 동시 요청 (잔여 횟수 차감)
**시나리오**: 사용자가 잔여 횟수 1회 상태에서 동시에 2개 검사 요청

**처리**:
1. Supabase에서 `FOR UPDATE` 락 사용:
   ```sql
   BEGIN;
   SELECT test_count FROM users WHERE id = 'uuid_user' FOR UPDATE;
   -- 횟수 확인 후 차감
   UPDATE users SET test_count = test_count - 1 WHERE id = 'uuid_user';
   COMMIT;
   ```
2. 첫 요청만 성공, 두 번째 요청은 403 에러

**UI**:
- 두 번째 요청: Alert "잔여 검사 횟수가 부족합니다."

#### 8.4.2 DB 연결 실패
**시나리오**: Supabase 서버 장애 또는 네트워크 오류

**처리**:
1. 백엔드에서 연결 실패 감지
2. 500 에러 반환
3. 에러 로그 기록
4. 관리자 알림

**UI**:
- Alert: "일시적인 서버 오류가 발생했습니다. 잠시 후 다시 시도해주세요."
- 재시도 버튼 제공

#### 8.4.3 트랜잭션 부분 실패
**시나리오**: 분석 저장은 성공했으나 횟수 차감 실패

**처리**:
1. 트랜잭션으로 원자성 보장
2. 전체 롤백 처리

**UI**:
- Alert: "분석 저장 중 오류가 발생했습니다. 다시 시도해주세요."

### 8.5 UI/UX 관련

#### 8.5.1 뒤로가기 버튼
**시나리오**: 사용자가 분석 진행 중 브라우저 뒤로가기 클릭

**처리**:
1. `beforeunload` 이벤트 리스너 등록
2. 확인 Dialog 표시: "분석을 중단하시겠습니까? 진행 중인 내용은 저장되지 않습니다."

**UI**:
- 브라우저 기본 확인 Dialog

#### 8.5.2 페이지 새로고침
**시나리오**: 사용자가 분석 진행 중 페이지 새로고침

**처리**:
1. 동일하게 `beforeunload` 이벤트로 확인

**UI**:
- "분석이 진행 중입니다. 페이지를 새로고침하시겠습니까?"

#### 8.5.3 모바일 환경
**시나리오**: 모바일에서 긴 분석 결과 표시

**처리**:
1. 반응형 디자인 적용
2. 모바일에서는 스크롤 최적화
3. 폰트 크기 자동 조절

**UI**:
- 모바일: 1 column 그리드
- 태블릿: 2 column 그리드
- 데스크톱: 3 column 그리드

#### 8.5.4 느린 네트워크
**시나리오**: 3G 등 느린 네트워크 환경

**처리**:
1. 스켈레톤 UI 표시
2. Progressive Loading (점진적 로딩)
3. 이미지 lazy loading

**UI**:
- 스켈레톤 UI로 레이아웃 미리 표시
- 데이터 로드 시 자연스럽게 전환

### 8.6 보안 관련

#### 8.6.1 CSRF 공격
**처리**:
1. Clerk SDK가 자동으로 CSRF 토큰 관리
2. Next.js Middleware에서 검증

#### 8.6.2 SQL Injection
**처리**:
1. Supabase Client가 자동으로 파라미터화된 쿼리 사용
2. 직접 SQL 작성 시 Prepared Statement 사용

#### 8.6.3 XSS 공격
**처리**:
1. React가 자동으로 이스케이프 처리
2. `dangerouslySetInnerHTML` 사용 금지
3. 마크다운 렌더링 시 sanitize 라이브러리 사용

#### 8.6.4 API 키 노출
**처리**:
1. 환경 변수로 관리
2. `.gitignore`에 `.env.local` 포함
3. 클라이언트 코드에 절대 포함 금지

---

## 9. 결론

### 9.1 주요 플로우 요약

| 플로우 | 핵심 단계 | 주요 API |
|--------|----------|---------|
| 신규 가입 | Google OAuth → Webhook → DB 생성 → 대시보드 | Clerk, Supabase |
| 무료 검사 | 입력 → 잔여 횟수 확인 → AI 분석 → 저장 → 상세보기 | Gemini, Supabase |
| Pro 전환 | 구독 안내 → 카드 등록 → 빌링키 → 첫 결제 → 활성화 | 토스페이먼츠, Supabase |
| 정기 결제 | Cron → 결제일 조회 → 자동결제 → 성공/실패 처리 | Supabase Cron, 토스 |
| 구독 관리 | 취소/재개/해지 → DB 업데이트 → 상태 변경 | Supabase |
| 이력 조회 | 목록 조회 → 검색/필터 → 상세보기 | Supabase |

### 9.2 엣지케이스 대응 원칙

1. **사용자 친화적 메시지**: 기술 용어 대신 이해하기 쉬운 안내
2. **재시도 옵션 제공**: 일시적 오류에 대한 재시도 버튼
3. **상태 복구**: 실패 시 이전 상태로 롤백
4. **트랜잭션 보장**: 중요 작업은 원자성 보장
5. **로그 및 모니터링**: 모든 에러를 로그로 기록하고 관리자 알림

### 9.3 개선 및 확장 계획

#### Phase 1: 현재 (MVP)
- 신규 가입 및 로그인
- 무료 3회 사주 분석
- Pro 구독 및 정기 결제
- 기본 구독 관리

#### Phase 2: 기능 확장
- 대화형 사주 상담 (useChat)
- PDF 다운로드
- 소셜 공유
- 이메일 알림

#### Phase 3: 고도화
- 다크 모드
- 다국어 지원
- 고급 필터링 및 정렬
- 통계 대시보드

---

**문서 끝**

**버전**: 1.0
**작성일**: 2025-10-26
**작성자**: Claude (AI Assistant)
**검토**: -
**승인**: -
