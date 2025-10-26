# 유스케이스: 분석 이력 조회

**UC-006**
**버전**: 1.0
**작성일**: 2025-10-26

---

## Primary Actor
로그인한 사용자 (Free tier 또는 Pro tier)

## Precondition
- 사용자가 Clerk를 통해 인증된 상태
- 사용자가 최소 1회 이상의 사주 검사를 완료한 이력이 있음 (선택사항)

## Trigger
- 사용자가 대시보드(`/dashboard`) 페이지에 진입
- 또는 Header/Sidebar 메뉴에서 "대시보드" 클릭

---

## Main Scenario

### 1. 대시보드 진입
**Actor**: 사용자
**Action**: `/dashboard` URL로 이동 또는 메뉴 클릭

**처리**:
1. Next.js Middleware가 세션 쿠키를 확인하여 인증 상태 검증
2. 서버 컴포넌트에서 Clerk `auth()`를 호출하여 userId 추출
3. Supabase에서 사용자의 분석 이력 조회:
   ```sql
   SELECT id, name, birth_date, birth_time, gender, created_at
   FROM analyses
   WHERE user_id = {userId}
   ORDER BY created_at DESC
   LIMIT 20 OFFSET 0;
   ```
4. 전체 검사 건수 조회:
   ```sql
   SELECT COUNT(*) FROM analyses WHERE user_id = {userId};
   ```

**출력**:
- 대시보드 페이지 렌더링
- 검사 내역 그리드 (3 column layout) 표시
- 각 카드에는 검사자 이름, 생년월일, 검사 일시, 사용된 모델 표시
- 검색 바 및 페이지네이션 UI 표시

### 2. 검사 이력 카드 클릭
**Actor**: 사용자
**Action**: 특정 검사 결과 카드 클릭

**처리**:
1. 클라이언트 라우터가 `/saju/result/{analysisId}` 페이지로 이동
2. Next.js Middleware가 인증 확인
3. 서버 컴포넌트에서 분석 데이터 조회:
   ```sql
   SELECT a.*, u.clerk_id
   FROM analyses a
   JOIN users u ON a.user_id = u.id
   WHERE a.id = {analysisId};
   ```
4. 권한 확인: `u.clerk_id`가 현재 사용자의 Clerk ID와 일치하는지 검증

**출력**:
- 분석 상세보기 페이지 렌더링
- 입력 정보 요약 패널 (이름, 생년월일, 출생시간, 성별, 검사 일시, 사용된 모델)
- AI 생성 분석 결과 전체 텍스트 (마크다운 스타일 적용)
- "목록으로 돌아가기" 버튼

### 3. 검색 기능 (선택사항)
**Actor**: 사용자
**Action**: 검색 바에 검사자 이름 입력

**처리**:
1. 입력값 debounce (500ms)
2. 클라이언트에서 API 호출:
   ```
   GET /api/saju/analyses?search={name}&limit=20&offset=0
   ```
3. 백엔드에서 Supabase 조회:
   ```sql
   SELECT id, name, birth_date, birth_time, gender, created_at
   FROM analyses
   WHERE user_id = {userId} AND name ILIKE '%{search}%'
   ORDER BY created_at DESC
   LIMIT 20;
   ```

**출력**:
- 검색 결과에 맞춰 그리드 업데이트
- "'{검색어}' 검색 결과 N건" 표시

### 4. 페이지네이션 (선택사항)
**Actor**: 사용자
**Action**: 페이지 번호 클릭

**처리**:
1. offset 계산: `(page - 1) * 20`
2. API 호출:
   ```
   GET /api/saju/analyses?limit=20&offset={offset}
   ```
3. Supabase 조회 (위와 동일한 쿼리, offset만 변경)

**출력**:
- 해당 페이지의 검사 내역 표시
- 페이지네이션 UI 업데이트

---

## Alternative Flow

### Alt-1: 검사 내역이 없는 경우
**조건**: 사용자가 아직 사주 검사를 수행한 적이 없음

**처리**:
- 빈 상태 UI 표시
  - 일러스트레이션
  - "아직 검사 내역이 없습니다" 메시지
  - "첫 사주 분석을 시작해보세요" CTA 버튼
- CTA 버튼 클릭 시 `/saju/new` 페이지로 이동

### Alt-2: 검색 결과가 없는 경우
**조건**: 검색어에 해당하는 검사 이력이 없음

**처리**:
- "검색 결과가 없습니다" 메시지 표시
- 빈 상태 일러스트 표시

---

## Exception Flow

### Exc-1: 인증 실패
**발생 조건**: 세션 쿠키가 없거나 만료됨

**처리**:
1. Next.js Middleware가 `/sign-in` 페이지로 리다이렉트
2. 원래 접근하려던 URL을 쿼리 파라미터로 전달 (`?redirect_url=/dashboard`)
3. 로그인 후 원래 페이지로 자동 리다이렉트

**사용자 메시지**: "세션이 만료되었습니다. 다시 로그인해주세요."

### Exc-2: 권한 없음 (타인의 분석 결과 접근 시도)
**발생 조건**: URL에 다른 사용자의 `analysisId`를 직접 입력

**처리**:
1. 서버에서 권한 확인 시 `403 Forbidden` 에러 발생
2. 403 에러 페이지로 리다이렉트

**사용자 메시지**: "접근 권한이 없습니다."

### Exc-3: 존재하지 않는 분석 ID
**발생 조건**: URL에 존재하지 않는 `analysisId`를 입력

**처리**:
1. 서버에서 데이터 조회 시 null 반환
2. 404 에러 페이지로 리다이렉트

**사용자 메시지**: "분석을 찾을 수 없습니다."

### Exc-4: 데이터베이스 연결 실패
**발생 조건**: Supabase 서버 장애 또는 네트워크 오류

**처리**:
1. 백엔드에서 `500 Internal Server Error` 반환
2. 에러 페이지 표시 또는 Alert
3. "잠시 후 다시 시도해주세요" 안내 및 재시도 버튼 제공

**사용자 메시지**: "일시적인 서버 오류가 발생했습니다. 잠시 후 다시 시도해주세요."

---

## Postcondition

### 성공 시
- 사용자의 분석 이력이 대시보드에 표시됨
- 특정 분석 결과를 클릭하면 상세 내용을 확인할 수 있음
- 데이터베이스에는 변경사항 없음 (읽기 전용 작업)

### 실패 시
- 에러 메시지 표시
- 시스템 상태 변화 없음

---

## Business Rules

### BR-1: 접근 권한
- 사용자는 본인의 분석 결과만 조회 가능
- 다른 사용자의 분석 결과는 절대 접근 불가

### BR-2: 데이터 정렬
- 기본 정렬: 최신 검사 순 (`created_at DESC`)
- 페이지당 기본 20개 항목 표시

### BR-3: 검색 기능
- 검색 대상: 검사자 이름 (`name` 컬럼)
- 대소문자 구분 없음 (PostgreSQL `ILIKE`)
- 부분 일치 검색 지원

### BR-4: 페이지네이션
- 페이지당 20개 항목
- 총 페이지 수는 전체 검사 건수 / 20 (올림)

### BR-5: UI 반응형
- 데스크톱: 3 column 그리드
- 태블릿: 2 column 그리드
- 모바일: 1 column 그리드

---

## Non-functional Requirements

### 성능
- 대시보드 로딩 시간: 2초 이내
- 검색 결과 표시: 500ms 이내
- 페이지네이션 전환: 300ms 이내

### 보안
- Clerk 인증 필수
- 서버 사이드에서 권한 검증 (클라이언트 검증만으로는 불충분)
- SQL Injection 방지 (Supabase Client의 파라미터화된 쿼리 사용)

### 가용성
- 99.9% 가동률 (Vercel, Supabase SLA 기준)
- 데이터베이스 장애 시 graceful degradation (캐시된 데이터 표시)

---

## UI/UX Requirements

### 대시보드 페이지 (`/dashboard`)
**필수 요소**:
- 페이지 제목: "사주 분석 내역"
- 페이지 설명: "과거에 수행한 사주 분석 결과를 확인하세요"
- 검색 바 (placeholder: "검사자 이름으로 검색")
- 검사 내역 그리드 (3 column, 반응형)

**카드 UI**:
- 검사자 이름 (제목, 강조)
- 생년월일 (부제목)
- 검사 일시 (상대 시간: "3일 전")
- 사용된 모델 뱃지 ("Free" | "Pro")

**빈 상태 UI**:
- 일러스트레이션
- "아직 검사 내역이 없습니다" 메시지
- "첫 사주 분석을 시작해보세요" CTA 버튼

### 분석 상세보기 페이지 (`/saju/result/[id]`)
**필수 요소**:
- 페이지 제목: "{이름}님의 사주 분석 결과"
- 입력 정보 요약 패널 (카드 형태)
  - 이름, 생년월일, 출생시간, 성별
  - 검사 일시 (절대 시간: "2025년 10월 26일 오후 3시 30분")
  - 사용된 모델 뱃지
- 분석 결과 섹션
  - AI 생성 텍스트 전체
  - 마크다운 스타일 (제목, 단락, 강조)
- "목록으로 돌아가기" 버튼

---

## Test Scenarios

### 성공 케이스

| 테스트 케이스 ID | 입력값 | 기대 결과 |
|----------------|--------|----------|
| TC-006-01 | 로그인 후 대시보드 진입 | 검사 내역 목록 표시 |
| TC-006-02 | 특정 카드 클릭 | 해당 분석 상세보기 페이지로 이동 |
| TC-006-03 | 검색 바에 "홍길동" 입력 | "홍길동"이 포함된 검사만 표시 |
| TC-006-04 | 페이지 2 클릭 | 21~40번째 검사 내역 표시 |

### 실패 케이스

| 테스트 케이스 ID | 입력값 | 기대 결과 |
|----------------|--------|----------|
| TC-006-05 | 비로그인 상태로 대시보드 진입 | `/sign-in` 페이지로 리다이렉트 |
| TC-006-06 | 다른 사용자의 분석 ID 직접 입력 | 403 에러 페이지 표시 |
| TC-006-07 | 존재하지 않는 분석 ID 입력 | 404 에러 페이지 표시 |
| TC-006-08 | 검색어에 해당하는 결과 없음 | "검색 결과가 없습니다" 메시지 표시 |

---

## Sequence Diagram

```plantuml
@startuml
actor User
participant FE as "Frontend\n(Next.js)"
participant BE as "Backend\n(Hono API)"
database DB as "Supabase"

== 대시보드 진입 ==
User -> FE: 대시보드 페이지 접속\n(/dashboard)
FE -> FE: Middleware 인증 확인
FE -> BE: GET /api/saju/analyses\n(Authorization: Bearer token)
BE -> BE: Clerk auth() 호출\nuserId 추출
BE -> DB: SELECT analyses\nWHERE user_id = {userId}\nLIMIT 20
DB --> BE: 분석 목록 반환
BE --> FE: 200 OK\n{ analyses: [...], total: N }
FE -> FE: 검사 내역 그리드 렌더링
FE --> User: 대시보드 페이지 표시

== 검색 기능 ==
User -> FE: 검색 바에 이름 입력
FE -> FE: debounce 500ms 대기
FE -> BE: GET /api/saju/analyses?search={name}
BE -> DB: SELECT analyses\nWHERE user_id = {userId}\nAND name ILIKE '%{name}%'
DB --> BE: 검색 결과 반환
BE --> FE: 200 OK\n{ analyses: [...] }
FE -> FE: 그리드 업데이트
FE --> User: 검색 결과 표시

== 분석 상세보기 ==
User -> FE: 검사 카드 클릭
FE -> FE: /saju/result/{id}로 이동
FE -> FE: Middleware 인증 확인
FE -> BE: GET /api/saju/analyses/{id}
BE -> DB: SELECT analyses\nJOIN users\nWHERE id = {id}
DB --> BE: 분석 데이터 반환
BE -> BE: 권한 확인\n(user_id == current_user)
BE --> FE: 200 OK\n{ analysis: {...} }
FE -> FE: 분석 결과 렌더링
FE --> User: 상세보기 페이지 표시

== 권한 없음 예외 ==
User -> FE: 타인의 분석 URL 직접 입력
FE -> BE: GET /api/saju/analyses/{other_id}
BE -> DB: SELECT analyses WHERE id = {other_id}
DB --> BE: 분석 데이터 반환
BE -> BE: 권한 확인 실패\n(user_id != current_user)
BE --> FE: 403 Forbidden\n{ error: "권한 없음" }
FE -> FE: 403 에러 페이지 렌더링
FE --> User: "접근 권한이 없습니다" 표시

@enduml
```

---

## Related Use Cases

### 선행 유스케이스
- **UC-001**: 회원가입 및 로그인 (Clerk 인증)
- **UC-004**: 새 사주 검사 수행 (검사 이력이 있어야 조회 가능)

### 후행 유스케이스
- **UC-005**: 구독 관리 (대시보드 Sidebar에서 접근 가능)

### 연관 유스케이스
- **UC-004**: 새 사주 검사 수행 (대시보드에서 "새 검사" 버튼으로 이동)

---

## 용어 정의

- **분석 이력**: 사용자가 과거에 수행한 사주 검사 결과 목록
- **검사 내역 그리드**: 분석 이력을 카드 형태로 나열한 UI
- **빈 상태 UI**: 데이터가 없을 때 표시되는 안내 화면
- **Clerk**: 인증 및 사용자 관리 SaaS
- **Supabase**: PostgreSQL 기반 BaaS

---

## 변경 이력

| 버전 | 날짜 | 작성자 | 변경 내용 |
|------|------|--------|-----------|
| 1.0  | 2025-10-26 | Claude | 초기 작성 |
