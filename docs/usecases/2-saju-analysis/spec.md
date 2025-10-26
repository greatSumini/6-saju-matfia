# UC-002: 사주 검사

**버전**: 1.0
**작성일**: 2025-10-26
**프로젝트**: Saju맛피아

---

## 개요

사용자가 생년월일 정보를 입력하여 AI 기반 사주 분석을 수행하고 결과를 확인하는 기능입니다.

---

## Primary Actor

- **사용자**: 인증된 사용자 (Free 또는 Pro tier)

---

## Preconditions

- 사용자가 로그인된 상태여야 함
- 사용자의 잔여 검사 횟수가 1회 이상이어야 함

---

## Trigger

- 사용자가 "새 검사" 메뉴를 클릭하거나 대시보드에서 "첫 사주 분석 시작하기" 버튼을 클릭

---

## Main Scenario

### 1. 새 검사 페이지 진입

**사용자**: 대시보드 또는 사이드바에서 "새 검사" 클릭

**시스템**:
- `/saju/new` 페이지로 라우팅
- 현재 사용자의 잔여 검사 횟수 조회 (DB: `users.test_count`)
- 잔여 횟수가 0회인 경우:
  - Alert 표시: "무료 체험이 종료되었습니다. 구독 페이지로 이동하시겠습니까?"
  - 확인 시 `/subscription` 페이지로 리다이렉트
- 잔여 횟수가 1회 이상인 경우:
  - 검사 정보 입력 폼 표시
  - 페이지 상단에 "잔여 검사 횟수: X회" 표시

### 2. 검사 정보 입력

**사용자**: 폼 필드 작성
- 이름 (필수, 1~100자)
- 생년월일 (필수, Date Picker)
- 출생시간 (필수, Time Picker - 시:분)
  - "출생시간을 모름" 체크박스 선택 가능 (체크 시 시간 입력 비활성화)
- 성별 (필수, Radio: 남성/여성)

**시스템**:
- React Hook Form으로 실시간 유효성 검증 (Zod 스키마)
- 입력값 오류 시 필드별 에러 메시지 표시
- 모든 필드가 유효한 경우 "사주 분석 시작" 버튼 활성화

### 3. 분석 시작

**사용자**: "사주 분석 시작" 버튼 클릭

**프론트엔드**:
- `useCompletion` 훅을 통해 `/api/saju/new` API 호출
- 요청 본문:
  ```json
  {
    "name": "홍길동",
    "birthDate": "1990-01-01",
    "birthTime": "12:00",
    "isTimeUnknown": false,
    "gender": "male"
  }
  ```
- 버튼 비활성화 및 로딩 스피너 표시
- 분석 진행 Dialog 표시 (모달 또는 전체 화면)

**백엔드** (`POST /api/saju/new`):
1. Clerk `auth()` 함수로 사용자 인증 확인
2. Supabase에서 사용자 정보 조회:
   ```sql
   SELECT test_count, tier FROM users WHERE clerk_id = $1 FOR UPDATE;
   ```
3. 잔여 횟수 검증:
   - `test_count = 0` → 403 Forbidden 응답 (에러 코드: `NO_CREDITS`)
   - `test_count > 0` → 계속 진행
4. 사용자 tier에 따른 AI 모델 선택:
   - Free tier → `gemini-2.5-flash`
   - Pro tier → `gemini-2.5-pro`
5. 시스템 프롬프트 구성:
   ```
   당신은 사주와 명리학에 정통한 전문가입니다.
   생년월일 정보를 바탕으로 전통 명리학 이론에 근거하여 분석하세요.
   긍정적이고 희망적인 관점에서 서술하며, 구체적인 근거와 함께 설명하세요.
   ```
6. 사용자 프롬프트 구성:
   ```
   이름: {name}
   생년월일: {birthDate}
   출생시간: {birthTime}
   성별: {gender}

   위 정보를 바탕으로 상세한 사주 분석을 부탁드립니다.
   ```
7. Vercel AI SDK `streamText()` 호출:
   ```typescript
   const result = streamText({
     model: google(modelName),
     system: systemPrompt,
     prompt: userPrompt,
     temperature: 0.7,
     maxTokens: 2000,
   });
   ```
8. UI Message Stream 프로토콜로 스트리밍 응답 반환:
   ```typescript
   return result.toUIMessageStreamResponse();
   ```

### 4. 실시간 스트리밍 표시

**프론트엔드**:
- `useCompletion` 훅의 `completion` 상태가 실시간으로 업데이트됨
- Dialog 내부에 생성 중인 텍스트 렌더링
- 스크롤 자동으로 하단 이동
- `isLoading` 상태가 `true`인 동안:
  - 로딩 인디케이터 표시 ("분석 중입니다...")
  - 점 3개 애니메이션

**백엔드**:
- Gemini API가 Server-Sent Events (SSE) 형식으로 청크 단위 응답 전송
- SDK가 자동으로 스트림 파싱 및 클라이언트 전달

### 5. 분석 완료 및 저장

**백엔드**:
- Gemini API 스트리밍 종료 신호 감지
- Supabase 트랜잭션 시작:
  ```sql
  BEGIN;

  -- 분석 결과 저장
  INSERT INTO analyses (
    user_id, name, birth_date, birth_time, is_time_unknown,
    gender, result, created_at
  ) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
  RETURNING id;

  -- 잔여 횟수 차감
  UPDATE users
  SET test_count = test_count - 1, updated_at = NOW()
  WHERE clerk_id = $8;

  COMMIT;
  ```
- 생성된 분석 ID (`analysisId`) 반환

**프론트엔드**:
- `onFinish` 콜백 호출
- Alert 표시: "사주 분석이 완료되었습니다!"
- 확인 버튼 클릭 시 `/saju/result/{analysisId}` 페이지로 리다이렉트
- Dialog 닫기

### 6. 분석 상세보기 페이지

**사용자**: Alert 확인 버튼 클릭 (또는 5초 후 자동 리다이렉트)

**시스템**:
- `/saju/result/{analysisId}` 페이지로 이동
- Next.js Middleware가 인증 확인
- 서버 컴포넌트에서 Supabase 조회:
  ```sql
  SELECT a.*, u.clerk_id
  FROM analyses a
  JOIN users u ON a.user_id = u.id
  WHERE a.id = $1;
  ```
- 권한 확인: `u.clerk_id`가 현재 사용자와 일치하는지 검증
- 페이지 렌더링:
  - 페이지 제목: "{이름}님의 사주 분석 결과"
  - 입력 정보 요약 패널:
    - 이름, 생년월일, 출생시간, 성별
    - 검사 일시
    - 사용된 모델 (Flash/Pro)
  - 분석 결과 섹션:
    - AI 생성 텍스트 전체 내용
    - 마크다운 스타일 적용 (제목, 단락 구분)
  - "목록으로 돌아가기" 버튼 (대시보드로 이동)

---

## Alternative Flows

### AF-1: 출생시간을 모르는 경우

**분기점**: 단계 2 (검사 정보 입력)

**사용자**: "출생시간을 모름" 체크박스 선택

**시스템**:
- 출생시간 Time Picker 비활성화
- 폼 제출 시 `isTimeUnknown: true`, `birthTime: null` 전달
- 백엔드에서 대략적인 시간(12:00)으로 분석 수행
- 프롬프트에 "출생시간을 정확히 알 수 없으므로 일주 기준으로 분석" 명시

**결과**: 기본 플로우 계속 진행

### AF-2: 분석 중 브라우저 뒤로가기/새로고침 시도

**분기점**: 단계 4 (실시간 스트리밍 표시)

**사용자**: 브라우저 뒤로가기 버튼 클릭 또는 페이지 새로고침

**시스템**:
- `beforeunload` 이벤트 리스너 발생
- 브라우저 확인 Dialog 표시: "분석을 중단하시겠습니까? 진행 중인 내용은 저장되지 않습니다."
- 사용자가 "취소" 선택 시: 계속 진행
- 사용자가 "확인" 선택 시:
  - 스트리밍 중단
  - 백엔드에서 분석 저장 및 횟수 차감 없음
  - 이전 페이지로 이동

**결과**: 플로우 중단 또는 계속 진행

---

## Exception Flows

### EF-1: 잔여 검사 횟수 부족

**발생 조건**:
- 단계 3에서 백엔드가 `test_count = 0` 감지
- 또는 단계 1 진입 시 프론트엔드에서 사전 감지

**처리**:
1. 백엔드: 403 Forbidden 응답
   ```json
   {
     "error": "NO_CREDITS",
     "message": "잔여 검사 횟수가 부족합니다."
   }
   ```
2. 프론트엔드: Alert 표시
   - "무료 체험이 종료되었습니다. Pro 요금제로 업그레이드하시겠습니까?"
   - 확인 시 `/subscription` 페이지로 리다이렉트
   - 취소 시 대시보드로 복귀

**에러 코드**: `NO_CREDITS` (HTTP 403)

**사용자 메시지**: "잔여 검사 횟수가 부족합니다. 구독 페이지로 이동하시겠습니까?"

### EF-2: Gemini API Rate Limit 초과

**발생 조건**:
- 단계 3에서 Gemini API가 429 Too Many Requests 응답
- 무료 tier 한도 초과 (gemini-2.5-flash: 15 RPM)

**처리**:
1. 백엔드: 에러 감지 및 로깅
2. 프론트엔드: Alert 표시
   - "일시적으로 요청이 많아 분석을 시작할 수 없습니다."
   - "잠시 후 다시 시도해주세요."
   - 60초 카운트다운 타이머 표시

**에러 코드**: `RATE_LIMIT_EXCEEDED` (HTTP 429)

**사용자 메시지**: "일시적으로 요청이 많아 분석을 시작할 수 없습니다. 잠시 후 다시 시도해주세요."

### EF-3: 네트워크 연결 실패 (스트리밍 중단)

**발생 조건**:
- 단계 4에서 네트워크 끊김으로 스트리밍 중단

**처리**:
1. 프론트엔드: 연결 끊김 감지
2. 자동 재연결 시도 (최대 3회)
3. 재연결 중 UI: "연결이 끊겼습니다. 재연결 중입니다..."
4. 3회 실패 후:
   - Alert 표시: "네트워크 연결을 확인 후 다시 시도해주세요."
   - "재시도" 버튼 제공

**에러 코드**: `NETWORK_ERROR` (클라이언트)

**사용자 메시지**: "네트워크 연결을 확인 후 다시 시도해주세요."

### EF-4: 분석 결과 저장 실패

**발생 조건**:
- 단계 5에서 Supabase 트랜잭션 실패 (DB 연결 오류, 제약 조건 위반 등)

**처리**:
1. 백엔드: 트랜잭션 롤백 처리
   - 분석 레코드 삭제
   - 잔여 횟수 복구 (`test_count` 증가시키지 않음)
2. 에러 로깅 및 관리자 알림
3. 프론트엔드: Alert 표시
   - "분석 결과 저장 중 오류가 발생했습니다."
   - "다시 시도해주세요."
   - 확인 클릭 시 새 검사 페이지로 복귀

**에러 코드**: `SAVE_FAILED` (HTTP 500)

**사용자 메시지**: "분석 결과 저장 중 오류가 발생했습니다. 다시 시도해주세요."

### EF-5: 권한 없는 분석 결과 접근

**발생 조건**:
- 단계 6에서 다른 사용자의 `analysisId`로 접근 시도

**처리**:
1. 서버 컴포넌트: 권한 확인 실패 감지
2. 403 Forbidden 페이지 표시
   - "접근 권한이 없습니다."
   - "목록으로 돌아가기" 버튼

**에러 코드**: `FORBIDDEN` (HTTP 403)

**사용자 메시지**: "접근 권한이 없습니다."

### EF-6: 존재하지 않는 분석 ID 접근

**발생 조건**:
- 단계 6에서 잘못된 `analysisId`로 접근

**처리**:
1. 서버 컴포넌트: Supabase 조회 결과 없음
2. 404 Not Found 페이지 표시
   - "분석을 찾을 수 없습니다."
   - "목록으로 돌아가기" 버튼

**에러 코드**: `NOT_FOUND` (HTTP 404)

**사용자 메시지**: "분석을 찾을 수 없습니다."

### EF-7: 동시 검사 요청 (잔여 횟수 1회)

**발생 조건**:
- 사용자가 잔여 횟수 1회 상태에서 동시에 2개 이상의 검사 요청

**처리**:
1. 백엔드: Supabase `FOR UPDATE` 락 사용
   ```sql
   BEGIN;
   SELECT test_count FROM users WHERE id = $1 FOR UPDATE;
   -- 첫 요청만 성공, 나머지는 대기 후 test_count 확인 시 0으로 실패
   COMMIT;
   ```
2. 첫 번째 요청: 정상 처리
3. 두 번째 요청: 403 Forbidden 응답 (EF-1과 동일 처리)

**에러 코드**: `NO_CREDITS` (HTTP 403)

**사용자 메시지**: "잔여 검사 횟수가 부족합니다."

---

## Business Rules

### BR-1: 잔여 검사 횟수 정책

- **Free tier**: 최초 가입 시 3회 제공, 리필 없음
- **Pro tier**: 매월 1일 또는 정기 결제일에 10회로 리셋
- 검사 횟수는 음수가 될 수 없음
- 검사 횟수 차감은 분석 완료 및 저장 성공 시에만 수행

### BR-2: AI 모델 선택 규칙

- **Free tier** → `gemini-2.5-flash` (빠른 속도, 비용 효율적)
- **Pro tier** → `gemini-2.5-pro` (최고 성능, 복잡한 추론)
- 사용자는 모델을 직접 선택할 수 없음 (tier에 따라 자동 결정)

### BR-3: 입력 데이터 검증 규칙

- **이름**: 1~100자, 필수
- **생년월일**: 과거 날짜만 허용, 필수
- **출생시간**: HH:MM 형식, "모름" 체크 시 선택사항
- **성별**: "male" 또는 "female", 필수

### BR-4: 분석 결과 소유권

- 분석 결과는 분석을 요청한 사용자만 조회 가능
- 타인의 분석 결과 접근 시도 시 403 Forbidden
- 사용자 삭제 시 해당 사용자의 모든 분석 결과도 함께 삭제 (CASCADE)

### BR-5: 트랜잭션 일관성

- 분석 결과 저장과 잔여 횟수 차감은 트랜잭션으로 원자성 보장
- 저장 실패 시 트랜잭션 롤백하고 횟수 차감하지 않음
- 동시 요청은 `FOR UPDATE` 락으로 직렬화

### BR-6: 응답 길이 제한

- 최대 생성 토큰: 2000 토큰
- 초과 시 Gemini API가 자동으로 응답 종료
- 클라이언트에서 별도 처리 불필요

---

## Sequence Diagram

```plantuml
@startuml
actor User
participant FE as "Frontend\n(React)"
participant BE as "Backend\n(Next.js API)"
participant DB as "Database\n(Supabase)"
participant AI as "Gemini API"

User -> FE: 1. "새 검사" 클릭
FE -> BE: GET /saju/new
BE -> DB: SELECT test_count FROM users
DB --> BE: test_count: 3
BE --> FE: 페이지 렌더링 (잔여: 3회)
FE --> User: 검사 정보 입력 폼 표시

User -> FE: 2. 폼 작성 및 "분석 시작" 클릭
FE -> FE: 입력값 검증 (Zod)
FE -> BE: POST /api/saju/new\n{name, birthDate, birthTime, gender}

BE -> BE: Clerk auth() 인증 확인
BE -> DB: SELECT test_count, tier\nFROM users FOR UPDATE
DB --> BE: test_count: 3, tier: 'free'

alt test_count = 0
    BE --> FE: 403 Forbidden\n{"error": "NO_CREDITS"}
    FE --> User: Alert: "잔여 횟수 부족"
else test_count > 0
    BE -> BE: 모델 선택 (tier → gemini-2.5-flash)
    BE -> BE: 프롬프트 구성

    BE -> AI: streamText()\n{model, system, prompt}
    AI --> BE: SSE Stream 시작
    BE --> FE: UI Message Stream

    loop 실시간 스트리밍
        AI --> BE: 청크 데이터
        BE --> FE: 청크 전달
        FE --> User: 생성 중인 텍스트 표시
    end

    AI --> BE: 스트리밍 종료

    BE -> DB: BEGIN TRANSACTION
    BE -> DB: INSERT INTO analyses\n{user_id, name, ..., result}
    DB --> BE: analysisId
    BE -> DB: UPDATE users\nSET test_count = test_count - 1
    DB --> BE: OK
    BE -> DB: COMMIT

    BE --> FE: {success: true, analysisId}
    FE --> User: Alert: "분석 완료"

    User -> FE: 3. Alert 확인 클릭
    FE -> BE: GET /saju/result/{analysisId}
    BE -> DB: SELECT * FROM analyses\nWHERE id = analysisId
    DB --> BE: analysis data
    BE --> FE: 페이지 렌더링
    FE --> User: 분석 결과 표시
end

@enduml
```

---

## Non-Functional Requirements

### NFR-1: 성능

- **첫 응답 시간** (Time to First Token): 2초 이내
- **전체 분석 완료 시간**: 30초 이내 (2000 토큰 기준)
- **페이지 로딩 시간**: 3초 이내 (Lighthouse Performance Score 90+)
- **동시 접속자 처리**: 100명 (Vercel Edge Runtime 자동 스케일링)

### NFR-2: 보안

- **인증**: Clerk SDK를 통한 안전한 세션 관리
- **API 인증**: Next.js Middleware + API Route에서 이중 검증
- **환경 변수**: Gemini API 키는 서버 전용 환경 변수로 관리 (`GOOGLE_GENERATIVE_AI_API_KEY`)
- **데이터 접근 제어**: 사용자는 본인의 분석 결과만 조회 가능
- **SQL Injection 방지**: Supabase Client의 파라미터화된 쿼리 사용
- **XSS 방지**: React 자동 이스케이프 처리

### NFR-3: 가용성

- **서비스 가동률**: 99.9% (Vercel 인프라 기준)
- **에러 복구**: 스트리밍 중단 시 자동 재연결 (최대 3회)
- **Graceful Degradation**: Gemini API 장애 시 사용자 친화적 에러 메시지 표시

### NFR-4: 사용성

- **모바일 반응형**: 모든 화면 크기에서 최적화된 UI (모바일, 태블릿, 데스크톱)
- **접근성**: WCAG 2.1 AA 준수 (키보드 내비게이션, 스크린 리더 지원)
- **로딩 상태**: 스켈레톤 UI 또는 로딩 인디케이터로 사용자 피드백 제공
- **에러 메시지**: 기술 용어 대신 이해하기 쉬운 안내 제공

---

## UI/UX Requirements

### 새 검사 페이지 (`/saju/new`)

**레이아웃**:
- 페이지 제목: "새로운 사주 검사"
- 페이지 설명: "생년월일 정보를 입력하여 사주 분석을 시작하세요"
- 잔여 횟수 표시: "잔여 검사 횟수: X회" (상단 배지 또는 카드)

**폼 필드** (2열 그리드):
- 이름 (텍스트 입력, 필수 표시)
- 성별 (셀렉트 박스, 필수 표시)
- 생년월일 (Date Picker, 필수 표시)
- 출생시간 (Time Picker, 필수 표시)
- "출생시간을 모름" 체크박스 (선택)

**버튼**:
- "사주 분석 시작" (Primary 버튼, 전체 너비)
- 로딩 중: 스피너 + "분석 중..." 텍스트
- 비활성화 상태: 회색 배경, 커서 금지

**분석 진행 Dialog**:
- 배경 흐림 처리 (Backdrop)
- 중앙 모달 또는 전체 화면
- 생성 중인 텍스트 실시간 표시
- 스크롤 자동 하단 이동
- 로딩 인디케이터: 점 3개 애니메이션 + "분석 중입니다..."

**에러 상태**:
- 필드 오류: 입력 필드 하단에 빨간색 에러 메시지
- API 오류: 페이지 상단에 Alert 배너 (빨간색 배경)

### 분석 상세보기 페이지 (`/saju/result/[id]`)

**레이아웃**:
- 페이지 제목: "{이름}님의 사주 분석 결과"
- 페이지 설명: "생년월일: {날짜}"

**입력 정보 요약 패널** (카드 형태):
- 이름, 생년월일, 출생시간, 성별
- 검사 일시 (예: "2025년 10월 26일 오후 3시 30분")
- 사용된 모델 (뱃지: "Gemini 2.5 Flash" 또는 "Gemini 2.5 Pro")

**분석 결과 섹션**:
- AI 생성 텍스트 전체 내용
- 마크다운 스타일 적용:
  - 제목 (H2, H3)
  - 단락 구분
  - 강조 (Bold)
  - 목록 (Bullet, Numbered)
- 읽기 편한 폰트 및 줄 간격

**액션 버튼**:
- "목록으로 돌아가기" (Secondary 버튼, `/dashboard`로 이동)

---

## Test Scenarios

### 성공 케이스

| Test ID | 입력값 | 기대 결과 |
|---------|--------|----------|
| TC-002-01 | 이름: "홍길동", 생년월일: "1990-01-01", 출생시간: "12:00", 성별: "남성", 잔여: 3회 | 분석 성공, DB 저장 완료, 잔여 2회로 차감, 상세보기 페이지 이동 |
| TC-002-02 | 이름: "김영희", 생년월일: "1995-05-15", "출생시간 모름" 체크, 성별: "여성", 잔여: 1회 | `isTimeUnknown: true`로 분석 성공, 잔여 0회로 차감 |
| TC-002-03 | Pro tier 사용자, 잔여: 10회 | `gemini-2.5-pro` 모델 사용, 분석 성공 |
| TC-002-04 | 스트리밍 진행 중 네트워크 일시 중단 → 재연결 성공 (1회 재시도) | 스트리밍 자동 재개, 분석 정상 완료 |

### 실패 케이스

| Test ID | 입력값 | 기대 결과 |
|---------|--------|----------|
| TC-002-05 | 잔여 횟수: 0회 | 403 Forbidden, Alert: "잔여 횟수 부족", 구독 페이지 이동 안내 |
| TC-002-06 | 이름 빈 값 제출 | 클라이언트 검증 실패, 에러 메시지: "이름을 입력해주세요" |
| TC-002-07 | 생년월일: 미래 날짜 (예: "2030-01-01") | 클라이언트 검증 실패, 에러 메시지: "생년월일은 과거 날짜여야 합니다" |
| TC-002-08 | Gemini API Rate Limit 초과 (429) | Alert: "일시적으로 요청이 많습니다", 60초 대기 안내 |
| TC-002-09 | DB 저장 실패 (Supabase 장애) | 트랜잭션 롤백, Alert: "저장 중 오류 발생", 잔여 횟수 유지 |
| TC-002-10 | 다른 사용자의 `analysisId`로 접근 | 403 Forbidden 페이지, "접근 권한이 없습니다" |
| TC-002-11 | 존재하지 않는 `analysisId`로 접근 | 404 Not Found 페이지, "분석을 찾을 수 없습니다" |
| TC-002-12 | 스트리밍 중 3회 재연결 실패 | Alert: "네트워크 연결 확인", "재시도" 버튼 제공 |

### Edge Cases

| Test ID | 시나리오 | 기대 결과 |
|---------|---------|----------|
| TC-002-13 | 동시에 2개의 검사 요청 (잔여: 1회) | 첫 요청만 성공, 두 번째 요청은 403 Forbidden |
| TC-002-14 | 분석 진행 중 브라우저 뒤로가기 클릭 | 확인 Dialog 표시, 취소 시 계속 진행, 확인 시 중단 |
| TC-002-15 | 분석 결과가 2000 토큰 초과 | Gemini API가 자동으로 응답 종료, 정상 저장 |
| TC-002-16 | 특수문자가 포함된 이름 (예: "박○○") | 정상 처리, 특수문자 그대로 저장 |
| TC-002-17 | 매우 긴 이름 (101자) | 클라이언트 검증 실패, 에러 메시지: "이름은 100자 이내로 입력해주세요" |

---

## Related Use Cases

### 선행 유스케이스
- **UC-001: 사용자 인증 및 가입**: 사용자가 로그인된 상태여야 검사 수행 가능

### 후행 유스케이스
- **UC-003: 분석 이력 조회**: 완료된 분석은 대시보드 목록에서 재조회 가능
- **UC-004: 구독 관리**: 잔여 횟수 소진 시 Pro 구독으로 전환 가능

### 연관 유스케이스
- **UC-005: 구독 결제**: 잔여 횟수 0회 시 구독 페이지로 안내

---

## Change History

| 버전 | 날짜 | 작성자 | 변경 내용 |
|------|------|--------|-----------|
| 1.0 | 2025-10-26 | Claude | 초기 작성 |

---

## Appendix

### A. 참고 자료

- [PRD 문서](/docs/prd.md)
- [Userflow 문서](/docs/userflow.md) - 3. 무료 사용자 검사 플로우
- [Database 설계](/docs/database.md)
- [Gemini API 연동 가이드](/docs/external/gemini.md)
- [Vercel AI SDK 공식 문서](https://ai-sdk.dev/docs)

### B. 용어 정의

- **SSE** (Server-Sent Events): 서버에서 클라이언트로 실시간 이벤트를 푸시하는 HTTP 스트리밍 프로토콜
- **토큰** (Token): AI 모델이 처리하는 텍스트의 최소 단위 (대략 단어의 3/4 길이)
- **RPM** (Requests Per Minute): 분당 요청 수
- **트랜잭션** (Transaction): 데이터베이스의 여러 작업을 하나의 원자적 단위로 묶는 것
- **FOR UPDATE**: SQL 락 방식, 트랜잭션 중 특정 행을 다른 트랜잭션이 수정하지 못하도록 잠금
- **Graceful Degradation**: 시스템 일부가 실패해도 전체 서비스는 제한적으로나마 작동하도록 설계하는 방식
