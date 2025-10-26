# 유스케이스 3: Pro 구독 전환

## Primary Actor
- 무료 사용자 (Free tier, 잔여 검사 횟수 0회)

## Precondition
- 사용자가 로그인 상태
- 무료 3회 검사를 모두 소진하였거나, Pro 기능 사용을 원하는 상태
- 결제 가능한 국내 카드 보유

## Trigger
- 사용자가 잔여 횟수 0회 상태에서 "새 검사" 시도
- 또는 사용자가 Sidebar나 Header의 "구독 관리" 메뉴에서 "Pro로 업그레이드" 버튼 클릭

---

## Main Scenario

### 1. 잔여 횟수 소진 감지 및 안내
**Actor**: System
- 사용자가 "새 검사" 페이지(`/saju/new`) 진입 시, 서버에서 `test_count` 확인
- `test_count = 0` 감지 시, Alert 표시
  - 메시지: "무료 체험이 종료되었습니다. Pro 요금제로 업그레이드하시겠습니까?"
  - 버튼: "확인", "취소"
- 사용자가 "확인" 클릭

### 2. 구독 관리 페이지 진입
**Actor**: User
- 시스템이 `/subscription` 페이지로 리다이렉트
- 현재 구독 정보 조회 API 호출 (`GET /api/subscription/status`)
  - Request: `Authorization: Bearer {Clerk JWT}`
  - Response:
    ```json
    {
      "tier": "free",
      "testCount": 0,
      "maxTestCount": 3,
      "subscription": null
    }
    ```

### 3. 구독 정보 확인 및 업그레이드 의사 확정
**Actor**: User
- 페이지에 현재 구독 정보 표시:
  - 요금제: Free
  - 잔여 검사 횟수: 0/3회
  - 월 이용 횟수: 3회 (최초 제공, 리필 없음)
- Pricing 비교 섹션 표시 (Free vs Pro):
  - Free: 3회 무료, Gemini 2.5 Flash
  - Pro: 월 9,900원, 월 10회, Gemini 2.5 Pro
- 사용자가 "Pro로 업그레이드" 버튼 클릭

### 4. 최종 확인 다이얼로그
**Actor**: User
- 확인 Dialog 표시:
  - "Pro 요금제로 업그레이드하시겠습니까?"
  - "월 9,900원이 청구되며, 월 10회 검사 가능합니다."
  - "첫 결제는 카드 등록 즉시 진행됩니다."
  - 버튼: "확인", "취소"
- 사용자가 "확인" 클릭

### 5. 카드 등록 페이지 진입
**Actor**: User, Frontend
- 시스템이 `/subscription/register` 페이지로 이동
- Frontend에서 토스페이먼츠 SDK 초기화:
  ```typescript
  const tossPayments = await loadTossPayments(clientKey);
  const customerKey = uuidv4();
  const payment = tossPayments.payment({ customerKey });
  ```
- `customerKey`를 세션 스토리지에 임시 저장
- 페이지에 "카드 등록하기" 버튼 표시

### 6. 토스페이먼츠 결제창 호출
**Actor**: User, Frontend
- 사용자가 "카드 등록하기" 버튼 클릭
- Frontend에서 `requestBillingAuth()` 호출:
  ```typescript
  await payment.requestBillingAuth({
    method: 'CARD',
    successUrl: `${origin}/subscription/success`,
    failUrl: `${origin}/subscription/fail`,
    customerEmail: user.email,
    customerName: user.name,
  });
  ```
- 토스페이먼츠 결제창 팝업 표시

### 7. 카드 정보 입력 및 본인인증
**Actor**: User, TossPayments
- 사용자가 결제창에서 카드 정보 입력:
  - 카드번호, 유효기간, CVC, 비밀번호 앞 2자리, 생년월일
- 본인인증 진행 (SMS, ARS 등)
- 인증 완료 시 토스페이먼츠가 `successUrl`로 리다이렉트
  - URL 파라미터: `authKey`, `customerKey`

### 8. 빌링키 발급 요청
**Actor**: Frontend, Backend
- Frontend가 `/subscription/success` 페이지에서 파라미터 추출
- Backend API 호출 (`POST /api/subscription/confirm`)
  - Request:
    ```json
    {
      "authKey": "xxxxxxxx",
      "customerKey": "uuid-xxxx"
    }
    ```
- 로딩 스피너 표시: "카드 등록 처리 중..."

### 9. 빌링키 발급 (Backend)
**Actor**: Backend, TossPayments
- Backend에서 시크릿 키 Base64 인코딩
- 토스페이먼츠 빌링키 발급 API 호출:
  ```http
  POST https://api.tosspayments.com/v1/billing/authorizations/issue
  Authorization: Basic {Base64(secretKey:)}
  Content-Type: application/json

  {
    "authKey": "xxxxxxxx",
    "customerKey": "uuid-xxxx"
  }
  ```
- 응답 수신:
  ```json
  {
    "billingKey": "BK_xxxxxxxxxx",
    "cardCompany": "현대카드",
    "cardNumber": "433012******1234",
    "authenticatedAt": "2025-10-26T10:00:00+09:00"
  }
  ```

### 10. 빌링키 저장
**Actor**: Backend, Database
- Supabase `subscriptions` 테이블에 레코드 INSERT:
  ```sql
  INSERT INTO subscriptions (
    user_id, billing_key, customer_key, card_number,
    card_company, status, next_billing_date
  ) VALUES (
    $1, -- user_id (Clerk ID로 조회)
    $2, -- billingKey
    $3, -- customerKey
    $4, -- cardNumber (마스킹됨)
    $5, -- cardCompany
    'pending', -- 첫 결제 전 상태
    NOW() + INTERVAL '30 days'
  );
  ```

### 11. 첫 결제 수행
**Actor**: Backend, TossPayments
- 토스페이먼츠 자동결제 승인 API 호출:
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
- 응답 수신:
  ```json
  {
    "paymentKey": "PK_xxxxxxxxxx",
    "orderId": "ORDER_20251026_xxxx",
    "status": "DONE",
    "totalAmount": 9900,
    "approvedAt": "2025-10-26T10:01:00+09:00"
  }
  ```

### 12. Pro 구독 활성화
**Actor**: Backend, Database
- 트랜잭션으로 DB 업데이트:
  ```sql
  BEGIN;

  -- 구독 상태를 active로 변경
  UPDATE subscriptions
  SET status = 'active', last_billing_date = NOW()
  WHERE billing_key = $1;

  -- 사용자 tier를 Pro로 변경, 검사 횟수 10회 부여
  UPDATE users
  SET tier = 'pro', test_count = 10, updated_at = NOW()
  WHERE id = $2;

  COMMIT;
  ```

### 13. 성공 응답 및 리다이렉트
**Actor**: Backend, Frontend
- Backend가 성공 응답 반환:
  ```json
  {
    "success": true,
    "billingKey": "BK_xxx",
    "message": "구독이 성공적으로 등록되었습니다."
  }
  ```
- Frontend에서 Alert 표시:
  - "Pro 구독이 활성화되었습니다! 이제 월 10회 사주 분석을 이용하실 수 있습니다."
- 확인 클릭 시 `/subscription` 페이지로 리다이렉트

### 14. Pro 구독 상태 확인
**Actor**: User
- 구독 관리 페이지에 Pro 구독 정보 표시:
  - 요금제: Pro
  - 잔여 검사 횟수: 10/10회
  - 다음 결제일: 2025-11-25
  - 사용 중인 AI 모델: Gemini 2.5 Pro
  - 등록된 카드: 현대카드 (****1234)
- "구독 취소" 버튼 표시

---

## Alternative Flows

### A1: 사용자가 카드 등록 취소
- **분기 시점**: 6단계 (결제창 호출)
- **처리**:
  1. 사용자가 결제창 닫기 또는 뒤로가기
  2. SDK에서 `USER_CANCEL` 에러 발생
  3. 카드 등록 페이지에 "카드 등록이 취소되었습니다" 메시지 표시
  4. 사용자가 재시도 또는 구독 관리 페이지로 이동 가능

### A2: 이미 Pro 구독자
- **분기 시점**: 2단계 (구독 관리 페이지 진입)
- **처리**:
  1. API 응답에서 `tier = 'pro'` 확인
  2. 구독 관리 페이지에 "이미 Pro 요금제를 사용 중입니다" 메시지 표시
  3. "Pro로 업그레이드" 버튼 숨김 처리
  4. "구독 취소" 버튼 표시

### A3: 구독 취소 예정 상태에서 재시도
- **분기 시점**: 2단계 (구독 관리 페이지 진입)
- **처리**:
  1. API 응답에서 `subscription.status = 'cancelled'` 확인
  2. 다음 결제일 전까지 Pro 혜택 유지 중임을 표시
  3. "구독 재개" 버튼 표시 (카드 재등록 불필요)

---

## Exception Flows

### E1: 카드사 승인 거부
- **발생 조건**: 7단계 (본인인증) 중 카드사가 승인 거부
- **에러 코드**: 토스페이먼츠 에러 코드 반환
- **처리**:
  1. 토스페이먼츠가 `failUrl`로 리다이렉트
  2. `/subscription/fail` 페이지 표시
  3. 에러 메시지: "카드 승인이 거부되었습니다. 카드 정보를 확인하거나 다른 카드를 사용해주세요."
  4. "다시 시도하기" 버튼 제공 (카드 등록 페이지로 이동)

### E2: 빌링키 발급 실패
- **발생 조건**: 9단계 (빌링키 발급) 중 토스 API 에러
- **에러 코드**:
  - `UNAUTHORIZED_KEY`: API 키 오류
  - `INVALID_BILLING_AUTH`: authKey 유효하지 않음
  - `NOT_SUPPORTED_METHOD`: 자동결제 미계약
- **처리**:
  1. Backend에서 500 에러 응답
  2. Frontend에서 Alert 표시: "카드 등록 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요."
  3. 로그 기록 및 관리자 알림
  4. 사용자를 구독 관리 페이지로 리다이렉트

### E3: 첫 결제 실패 (한도초과/잔액부족)
- **발생 조건**: 11단계 (첫 결제) 중 카드 한도초과 또는 잔액부족
- **에러 코드**: `REJECT_CARD_PAYMENT`
- **처리**:
  1. Backend에서 빌링키 삭제 API 호출
  2. Supabase `subscriptions` 레코드 삭제
  3. Frontend에 Alert 표시: "카드 한도 또는 잔액을 확인해주세요. 다른 카드로 시도하시겠습니까?"
  4. "다른 카드로 시도하기" 버튼 제공

### E4: DB 저장 실패
- **발생 조건**: 10단계 (빌링키 저장) 또는 12단계 (Pro 활성화) 중 DB 에러
- **에러 코드**: Supabase 에러
- **처리**:
  1. 트랜잭션 롤백
  2. 빌링키 발급된 경우, 토스페이먼츠 빌링키 삭제 API 호출
  3. Backend 에러 로그 기록
  4. Frontend에 Alert 표시: "구독 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요."
  5. 관리자 알림

### E5: 네트워크 에러
- **발생 조건**: 모든 API 호출 단계
- **처리**:
  1. Frontend에서 타임아웃 또는 연결 실패 감지
  2. Alert 표시: "네트워크 연결을 확인해주세요."
  3. 재시도 버튼 제공
  4. 3회 재시도 실패 시 고객센터 안내

---

## Business Rules

### BR1: 구독 정책
- 무료 사용자는 최초 3회만 테스트 가능 (리필 없음)
- Pro 요금제는 월 9,900원, 월 10회 검사 가능
- 카드 등록 즉시 첫 결제 수행 (환불 불가)
- 다음 결제일은 첫 결제일 기준 30일 후

### BR2: 빌링키 관리
- `customerKey`는 UUID v4로 생성 (유추 불가능)
- 빌링키는 안전하게 암호화하여 저장
- 한 번 발급된 빌링키는 재조회 불가
- 사용자당 1개의 활성 구독만 허용 (1:1 관계)

### BR3: 결제 수단
- 국내 카드만 지원 (간편결제 미지원)
- 테스트 환경에서는 실제 결제 없음
- 라이브 환경에서는 자동결제 계약 필수

### BR4: 데이터 정합성
- 빌링키 발급, 첫 결제, Pro 활성화는 트랜잭션으로 원자성 보장
- 일부 단계 실패 시 전체 롤백
- 결제 성공 시에만 `test_count` 부여

### BR5: 보안
- 시크릿 키는 서버에서만 사용
- 클라이언트에 빌링키 노출 금지
- authKey는 10분 이내 사용해야 유효
- 모든 금액은 서버에서 검증

---

## Sequence Diagram

```plantuml
@startuml
actor User
participant FE as "Frontend"
participant BE as "Backend"
participant DB as "Database"
participant Toss as "TossPayments"

== 1. 잔여 횟수 확인 ==
User -> FE: "새 검사" 클릭
FE -> BE: GET /saju/new (인증 토큰)
BE -> DB: SELECT test_count FROM users WHERE clerk_id = ?
DB --> BE: test_count = 0
BE --> FE: 403 Forbidden (NO_CREDITS)
FE --> User: Alert "무료 체험 종료. 업그레이드하시겠습니까?"
User -> FE: "확인" 클릭

== 2. 구독 정보 확인 ==
FE -> BE: GET /api/subscription/status
BE -> DB: SELECT tier, test_count FROM users WHERE id = ?
DB --> BE: tier='free', test_count=0
BE --> FE: { tier: 'free', testCount: 0 }
FE --> User: 구독 관리 페이지 표시\n(Free vs Pro 비교)
User -> FE: "Pro로 업그레이드" 클릭

== 3. 최종 확인 ==
FE --> User: 확인 Dialog\n"월 9,900원, 첫 결제 즉시"
User -> FE: "확인" 클릭

== 4. 카드 등록 ==
FE -> FE: 토스 SDK 초기화\ncustomerKey = uuid()
FE --> User: 카드 등록 페이지 표시
User -> FE: "카드 등록하기" 클릭
FE -> Toss: requestBillingAuth(customerKey)
Toss --> User: 결제창 표시
User -> Toss: 카드 정보 입력 + 본인인증
Toss -> FE: Redirect to successUrl\n(authKey, customerKey)

== 5. 빌링키 발급 ==
FE -> BE: POST /api/subscription/confirm\n{ authKey, customerKey }
BE -> Toss: POST /v1/billing/authorizations/issue\n{ authKey, customerKey }
Toss --> BE: { billingKey, cardCompany, cardNumber }

== 6. 빌링키 저장 ==
BE -> DB: INSERT INTO subscriptions\n(user_id, billing_key, status='pending')
DB --> BE: OK

== 7. 첫 결제 ==
BE -> Toss: POST /v1/billing/{billingKey}\n{ amount: 9900, orderId, orderName }
Toss --> BE: { paymentKey, status: 'DONE' }

== 8. Pro 활성화 ==
BE -> DB: BEGIN TRANSACTION
BE -> DB: UPDATE subscriptions SET status='active'
BE -> DB: UPDATE users SET tier='pro', test_count=10
BE -> DB: COMMIT
DB --> BE: OK

== 9. 성공 응답 ==
BE --> FE: { success: true, billingKey }
FE --> User: Alert "Pro 구독 활성화 완료!"
User -> FE: "확인" 클릭
FE -> FE: Redirect to /subscription

== 10. Pro 구독 상태 확인 ==
FE -> BE: GET /api/subscription/status
BE -> DB: SELECT * FROM users u\nLEFT JOIN subscriptions s\nWHERE u.id = ?
DB --> BE: tier='pro', test_count=10,\nnext_billing_date='2025-11-25'
BE --> FE: { tier: 'pro', testCount: 10, ... }
FE --> User: Pro 구독 정보 표시\n(10/10회, 다음 결제일)

@enduml
```

---

## Non-Functional Requirements

### NFR1: 성능
- 빌링키 발급 API 응답 시간: 5초 이내
- 첫 결제 처리 시간: 3초 이내
- 전체 구독 프로세스 완료: 15초 이내

### NFR2: 보안
- 시크릿 키는 환경 변수로 관리, 절대 클라이언트 노출 금지
- 빌링키는 Supabase에 암호화하여 저장
- HTTPS 강제 사용 (Vercel 기본 제공)
- customerKey는 UUID로 생성 (이메일, 전화번호 사용 금지)

### NFR3: 가용성
- 토스페이먼츠 API 장애 시 재시도 로직
- DB 저장 실패 시 롤백 보장
- 에러 발생 시 명확한 안내 메시지 제공

### NFR4: 감사 추적
- 모든 결제 시도는 로그 기록
- 빌링키 발급/삭제 이벤트 로그
- 에러 발생 시 스택 트레이스 저장

---

## UI Requirements

### 구독 관리 페이지 (`/subscription`)
- 현재 구독 정보 카드:
  - 요금제명 (Free/Pro)
  - 잔여 검사 횟수 (예: "0/3회" 또는 "10/10회")
  - 사용 중인 AI 모델 (Gemini 2.5 Flash/Pro)
  - 다음 결제일 (Pro인 경우)
  - 등록된 카드 정보 (마스킹, Pro인 경우)
- Pricing 비교 섹션 (Free vs Pro)
- 상태별 액션 버튼:
  - Free: "Pro로 업그레이드"
  - Pro Active: "구독 취소"
  - Pro Cancelled: "구독 재개"

### 카드 등록 페이지 (`/subscription/register`)
- 페이지 제목: "결제 카드 등록"
- 설명: "구독 결제에 사용할 카드를 등록해주세요. 카드 정보는 안전하게 보호됩니다."
- "카드 등록하기" 버튼 (토스 SDK 호출)
- 취소 버튼 (구독 관리 페이지로 복귀)

### 카드 등록 성공 페이지 (`/subscription/success`)
- 로딩 스피너
- 메시지: "카드 등록 처리 중입니다. 잠시만 기다려주세요."

### 카드 등록 실패 페이지 (`/subscription/fail`)
- 에러 아이콘
- 에러 메시지 (상황에 따라 다름)
- "다시 시도하기" 버튼
- "나중에 하기" 버튼 (대시보드로 이동)

---

## Test Scenarios

### Success Case
| Step | Input | Expected Output |
|------|-------|-----------------|
| 1 | 잔여 횟수 0회 상태에서 "새 검사" 클릭 | Alert "무료 체험 종료" 표시 |
| 2 | Alert에서 "확인" 클릭 | `/subscription` 페이지로 이동 |
| 3 | "Pro로 업그레이드" 클릭 | 확인 Dialog 표시 |
| 4 | Dialog에서 "확인" 클릭 | `/subscription/register` 페이지로 이동 |
| 5 | "카드 등록하기" 클릭 | 토스 결제창 팝업 표시 |
| 6 | 카드 정보 입력 및 본인인증 완료 | `successUrl`로 리다이렉트 |
| 7 | 빌링키 발급 및 첫 결제 성공 | Alert "Pro 구독 활성화 완료!" |
| 8 | Alert에서 "확인" 클릭 | `/subscription` 페이지, Pro 정보 표시 |
| 9 | Sidebar 확인 | "10/10회 남음" 표시 |

### Failure Cases
| Case | Input | Expected Output |
|------|-------|-----------------|
| 카드사 승인 거부 | 유효하지 않은 카드 정보 입력 | `/subscription/fail`, "카드 승인 거부" 메시지 |
| 한도초과 | 한도 초과된 카드 등록 | 첫 결제 실패, "카드 한도 확인" Alert |
| 네트워크 에러 | API 호출 중 연결 끊김 | "네트워크 연결 확인" Alert, 재시도 버튼 |
| 빌링키 발급 실패 | authKey 만료 (10분 초과) | "카드 등록 처리 오류" Alert |
| DB 저장 실패 | Supabase 연결 실패 | 롤백 처리, "구독 처리 오류" Alert |

---

## Related Use Cases

- **선행 유스케이스**:
  - UC-001: 신규 사용자 가입 (Clerk Google 로그인)
  - UC-002: 무료 사주 검사 수행 (3회 소진)

- **후행 유스케이스**:
  - UC-004: Pro 구독자 정기 결제 (Cron)
  - UC-005: 구독 취소 및 재개

- **연관 유스케이스**:
  - UC-006: 분석 이력 조회 (Pro 모델 뱃지 표시)
  - UC-007: Pro 구독자 검사 수행 (Gemini 2.5 Pro 사용)

---

## Changelog

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2025-10-26 | Claude | 초기 작성 |
