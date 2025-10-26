# UC-001: 신규 사용자 가입

**버전**: 1.0
**작성일**: 2025-10-26
**프로젝트**: Saju맛피아

---

## Primary Actor

- **사용자**: 서비스에 처음 방문하여 회원가입을 원하는 방문자

## Precondition

- 사용자가 웹 브라우저로 홈페이지에 접속 가능한 환경
- Google 계정 보유 (Google OAuth 인증 방식 사용)
- 인터넷 연결 상태

## Trigger

사용자가 홈페이지(`/`)의 "무료로 시작하기" 또는 "시작하기" CTA 버튼을 클릭

---

## Main Scenario

### 1. 홈페이지 진입
- 사용자가 브라우저에서 `/` 경로로 서비스에 접속
- 랜딩페이지(Hero, Features, Pricing, FAQ) 렌더링

### 2. CTA 클릭
- 사용자가 "무료로 시작하기" 버튼 클릭
- `/sign-up` 페이지로 이동

### 3. 회원가입 페이지 표시
- Clerk SDK가 회원가입 UI 렌더링
- "Google로 계속하기" 버튼 표시

### 4. Google OAuth 진행
- 사용자가 "Google로 계속하기" 클릭
- Google 로그인 팝업 또는 리다이렉트 표시
- 사용자가 Google 계정 선택 및 권한 승인
- Clerk가 OAuth 토큰 수신 및 세션 생성

### 5. Clerk Webhook 전송
- Clerk가 `user.created` 이벤트를 `/api/webhooks/clerk`로 전송
- Next.js API Route가 Webhook 수신
- Svix 라이브러리로 서명 검증

### 6. 데이터베이스 사용자 생성
- 검증 통과 시 Supabase `users` 테이블에 신규 레코드 INSERT:
  - `clerk_id`: Clerk 사용자 고유 ID
  - `email`: 사용자 이메일
  - `tier`: `'free'`
  - `test_count`: `3` (무료 3회 제공)
- 200 OK 응답 반환 (10초 이내)

### 7. 대시보드 리다이렉트
- Clerk SDK가 OAuth 완료 후 환경 변수 `NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL` 확인
- 클라이언트 라우터가 `/dashboard` 이동
- Next.js Middleware가 인증 상태 확인
- Supabase에서 사용자 데이터 조회

### 8. 대시보드 페이지 표시
- 대시보드 페이지 렌더링
- 빈 상태 UI 표시 (검사 내역 없음)
- Sidebar에 "3/3회 남음" 표시
- "첫 사주 분석 시작하기" CTA 버튼 표시

---

## Edge Cases

### 1. OAuth 취소
- **조건**: 사용자가 Google 로그인 팝업을 닫음
- **처리**: 회원가입 페이지로 복귀, 재시도 가능

### 2. OAuth 실패
- **조건**: Google API 오류 또는 네트워크 문제
- **처리**: "계정 연동 실패" 에러 메시지 표시, 재시도 안내

### 3. 이미 가입된 계정
- **조건**: 동일한 Google 계정으로 이전에 가입
- **처리**: Clerk가 자동으로 로그인 처리, 대시보드로 리다이렉트, "이미 가입된 계정입니다. 로그인되었습니다." Alert 표시

### 4. Webhook 검증 실패
- **조건**: Svix 서명이 유효하지 않음
- **처리**: 400 Bad Request 반환, Clerk가 자동으로 재전송 시도

### 5. 데이터베이스 저장 실패
- **조건**: Supabase 연결 오류 또는 제약 조건 위반
- **처리**: 에러 로그 기록, 200 OK 반환 (재전송 방지), 관리자 알림, 사용자는 로그인 가능하나 DB 레코드 없음

### 6. Webhook 처리 지연
- **조건**: Webhook 처리가 지연되어 대시보드 접근 시 Supabase 레코드 미생성
- **처리**: 로딩 스피너 표시, 최대 5초 동안 1초마다 재시도, 5초 후에도 없으면 "계정 설정 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요." 메시지 표시

### 7. 세션 만료 (가입 후)
- **조건**: 사용자가 브라우저를 장시간 방치
- **처리**: Next.js Middleware가 세션 만료 감지, `/sign-in` 리다이렉트, 원래 접근 URL을 쿼리 파라미터로 전달

### 8. 중복 Webhook 수신
- **조건**: Clerk가 동일 이벤트를 재전송
- **처리**: `clerk_id` UNIQUE 제약조건으로 중복 방지, ON CONFLICT 처리로 무시

---

## Business Rules

### 1. 인증 방식
- Google OAuth 단일 인증 방식만 지원
- 이메일/패스워드 가입 미지원

### 2. 무료 Tier 기본 제공
- 신규 가입 시 자동으로 Free tier 부여
- 검사 횟수 3회 제공 (리필 없음)
- AI 모델: `gemini-2.5-flash` 사용

### 3. Webhook 필수 처리
- 사용자 데이터는 반드시 Webhook을 통해 생성
- Backend API를 통한 직접 생성 금지

### 4. 세션 유지
- Clerk SDK가 자동으로 세션 토큰 관리
- 60초마다 토큰 자동 갱신

### 5. 데이터 동기화
- Clerk가 Primary Source of Truth
- Supabase는 앱 전용 데이터 저장
- 사용자 이메일, 이름 등은 Clerk에서 조회

### 6. 보안
- 환경 변수로 Secret Key 관리
- Webhook 서명 검증 필수
- 미들웨어를 통한 인증 상태 확인

---

## Sequence Diagram

```plantuml
@startuml
actor User
participant FE as "Frontend\n(Next.js)"
participant BE as "Backend\n(API Route)"
participant Clerk
participant Webhook as "Webhook\nHandler"
participant DB as "Supabase"

User -> FE: 홈페이지 접속 (/)
FE --> User: 랜딩페이지 표시

User -> FE: "무료로 시작하기" 클릭
FE -> FE: /sign-up 이동
FE --> User: Clerk 회원가입 UI 표시

User -> FE: "Google로 계속하기" 클릭
FE -> Clerk: Google OAuth 요청
Clerk -> Clerk: Google 로그인 팝업
User -> Clerk: Google 계정 선택 및 승인
Clerk -> Clerk: OAuth 토큰 수신
Clerk -> Clerk: 세션 생성

Clerk -> Webhook: POST /api/webhooks/clerk\n(user.created 이벤트)
Webhook -> Webhook: Svix 서명 검증
Webhook -> DB: INSERT INTO users\n(clerk_id, email, tier='free', test_count=3)
DB --> Webhook: 생성 완료
Webhook --> Clerk: 200 OK

Clerk -> FE: OAuth 완료 콜백
FE -> FE: /dashboard 리다이렉트
FE -> BE: GET /dashboard\n(인증 확인)
BE -> Clerk: auth() 호출
Clerk --> BE: userId 반환
BE -> DB: SELECT * FROM users\nWHERE clerk_id = userId
DB --> BE: 사용자 데이터 반환
BE --> FE: 대시보드 페이지 렌더링

FE --> User: 대시보드 표시\n(빈 상태 UI, 3/3회 남음)

@enduml
```

---

## Post-conditions

### 성공 시
- Clerk에 사용자 계정 생성됨
- Supabase `users` 테이블에 레코드 생성됨:
  - `tier`: `'free'`
  - `test_count`: `3`
- 세션 쿠키 생성됨
- 사용자가 대시보드 페이지에 위치
- 사용자가 인증된 상태로 서비스 이용 가능

### 실패 시
- Clerk 계정은 생성되었으나 Supabase 레코드 미생성 (Webhook 실패 시)
- 사용자는 로그인 가능하나 일부 기능 사용 불가
- 관리자 알림 발생, 수동 데이터 복구 필요

---

## Related Use Cases

- **후행 유스케이스**: UC-002 무료 사용자 검사 수행
- **연관 유스케이스**: UC-003 로그인, UC-004 로그아웃

---

## References

- `/docs/requirement.md` - 요구사항 문서
- `/docs/prd.md` - PRD 문서
- `/docs/userflow.md` - 2. 신규 사용자 가입 플로우
- `/docs/database.md` - 데이터베이스 스키마
- `/docs/external/clerk.md` - Clerk 연동 가이드
