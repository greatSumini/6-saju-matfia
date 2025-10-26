# 유스케이스: 구독 관리

## 유스케이스 ID: UC-005

### 제목
Pro 구독 시작, 취소, 재개 및 자동 해지

---

## 1. 개요

### 1.1 목적
사용자가 Pro 구독을 시작, 취소, 재개할 수 있으며, 시스템이 정기 결제를 자동으로 처리하고 실패 시 구독을 해지하여 구독 생명주기를 완전히 관리한다.

### 1.2 범위
- **포함**: Pro 구독 시작, 구독 취소, 구독 재개, 정기 결제 자동 처리, 결제 실패 시 구독 해지
- **제외**: Free tier 관리, 환불 처리, 결제 수단 변경

### 1.3 액터
- **주요 액터**: 인증된 사용자 (Free tier 또는 Pro 구독자)
- **부 액터**:
  - 토스페이먼츠 결제 시스템
  - Supabase Cron (정기 결제 스케줄러)
  - Clerk 인증 시스템
  - Supabase Database

---

## 2. 선행 조건

### 2.1 Pro 구독 시작
- 사용자가 Clerk를 통해 로그인된 상태
- Supabase `users` 테이블에 사용자 레코드 존재
- 현재 tier가 'free' 또는 구독이 해지된 상태 ('inactive')

### 2.2 구독 취소
- 사용자가 Pro 활성 구독 상태 (`tier = 'pro'`, `subscriptions.status = 'active'`)
- 다음 결제일이 미래 날짜

### 2.3 구독 재개
- 사용자가 구독 취소 예정 상태 (`subscriptions.status = 'cancelled'`)
- 다음 결제일이 아직 도래하지 않음
- 빌링키가 유효한 상태

### 2.4 정기 결제
- Supabase Cron이 매일 오전 2시에 실행
- 활성 구독 중 오늘이 결제일인 구독 존재

---

## 3. 참여 컴포넌트

### 3.1 프론트엔드
- **구독 관리 페이지** (`/subscription`): 현재 구독 정보 표시 및 액션 버튼 제공
- **카드 등록 페이지** (`/subscription/register`): 토스페이먼츠 SDK 결제창
- **성공/실패 페이지** (`/subscription/success`, `/subscription/fail`): 카드 등록 결과 처리

### 3.2 백엔드 API
- **`POST /api/subscription/confirm`**: 빌링키 발급 및 첫 결제
- **`POST /api/subscription/cancel`**: 구독 취소 처리
- **`POST /api/subscription/resume`**: 구독 재개 처리
- **`POST /api/subscription/process`**: 정기 결제 자동 처리 (Cron 전용)

### 3.3 외부 서비스
- **토스페이먼츠 API**:
  - 빌링키 발급 API (`/v1/billing/authorizations/issue`)
  - 자동결제 승인 API (`/v1/billing/{billingKey}`)
  - 빌링키 삭제 API (`DELETE /v1/billing/{billingKey}`)
- **Clerk API**: 사용자 인증 및 세션 관리
- **Supabase Database**: `users`, `subscriptions` 테이블
- **Supabase Cron**: 매일 오전 2시 정기 결제 트리거

---

## 4. 기본 플로우

### 4.1 시나리오 1: Pro 구독 시작

#### 단계별 흐름

1. **사용자**: 구독 관리 페이지 진입
   - 입력: 없음
   - 처리: 서버에서 현재 구독 상태 조회 (`GET /api/subscription/status`)
   - 출력: 현재 구독 정보 카드 및 "Pro로 업그레이드" 버튼 표시

2. **사용자**: "Pro로 업그레이드" 버튼 클릭
   - 입력: 버튼 클릭
   - 처리: 확인 Dialog 표시 ("월 9,900원이 청구되며, 첫 결제는 카드 등록 즉시 진행됩니다.")
   - 출력: 확인/취소 버튼

3. **사용자**: 확인 클릭
   - 입력: 확인
   - 처리: 카드 등록 페이지로 라우팅 (`/subscription/register`)
   - 출력: 카드 등록 페이지 렌더링

4. **프론트엔드**: 토스페이먼츠 SDK 초기화
   - 입력: `NEXT_PUBLIC_TOSS_CLIENT_KEY`, UUID 생성 (`customerKey`)
   - 처리: `loadTossPayments()` 및 `payment({ customerKey })` 호출
   - 출력: Payment 객체 생성, "카드 등록하기" 버튼 활성화

5. **사용자**: "카드 등록하기" 버튼 클릭
   - 입력: 버튼 클릭
   - 처리: `payment.requestBillingAuth()` 호출
   - 출력: 토스페이먼츠 결제창 팝업 표시

6. **사용자**: 카드 정보 입력 및 본인인증
   - 입력: 카드번호, 유효기간, CVC, 비밀번호 앞 2자리, 생년월일, 본인인증
   - 처리: 토스페이먼츠가 카드 유효성 검증 및 본인인증 진행
   - 출력: 성공 시 `successUrl`로 리다이렉트, 실패 시 `failUrl`로 리다이렉트

7. **프론트엔드**: 성공 페이지 진입 (`/subscription/success`)
   - 입력: URL 파라미터 (`authKey`, `customerKey`)
   - 처리: `POST /api/subscription/confirm` API 호출
   - 출력: 로딩 스피너 표시 ("카드 등록 처리 중...")

8. **백엔드**: 빌링키 발급
   - 입력: `authKey`, `customerKey`
   - 처리:
     1. Clerk `auth()` 로 사용자 인증
     2. 토스페이먼츠 빌링키 발급 API 호출
     3. 응답에서 `billingKey`, `cardNumber`, `cardCompany` 추출
     4. Supabase `subscriptions` 테이블에 INSERT
        - `user_id`: 현재 사용자 ID
        - `billing_key`: 발급받은 빌링키
        - `customer_key`: customerKey
        - `card_number`: 마스킹된 카드번호
        - `card_company`: 카드사
        - `status`: 'pending'
        - `next_billing_date`: NOW() + 30일
   - 출력: `{ success: true, billingKey }`

9. **백엔드**: 첫 결제 수행
   - 입력: 발급받은 `billingKey`, `customerKey`
   - 처리:
     1. 토스페이먼츠 자동결제 승인 API 호출 (`POST /v1/billing/{billingKey}`)
        - `amount`: 9900
        - `orderId`: `ORDER_${timestamp}_${uuid}`
        - `orderName`: "Saju맛피아 Pro 구독"
     2. 결제 성공 시:
        - `subscriptions.status = 'active'`
        - `subscriptions.last_billing_date = NOW()`
        - `users.tier = 'pro'`
        - `users.test_count = 10`
   - 출력: `{ success: true, paymentKey, orderId }`

10. **프론트엔드**: 성공 처리
    - 입력: 백엔드 성공 응답
    - 처리: Alert 표시 ("Pro 구독이 활성화되었습니다!")
    - 출력: 구독 관리 페이지로 리다이렉트, Pro 구독 정보 표시

### 4.2 시나리오 2: 구독 취소

#### 단계별 흐름

1. **사용자**: 구독 관리 페이지에서 "구독 취소" 버튼 클릭
   - 입력: 버튼 클릭
   - 처리: 확인 Dialog 표시 ("다음 결제일까지 Pro 혜택을 계속 이용하실 수 있습니다.")
   - 출력: 확인/취소 버튼

2. **사용자**: 확인 클릭
   - 입력: 확인
   - 처리: `POST /api/subscription/cancel` API 호출
   - 출력: 로딩 스피너 표시

3. **백엔드**: 구독 취소 처리
   - 입력: 없음 (인증된 사용자 정보 사용)
   - 처리:
     1. Clerk `auth()` 로 사용자 인증
     2. 현재 활성 구독 조회 (`subscriptions.status = 'active'`)
     3. Supabase 업데이트:
        ```sql
        UPDATE subscriptions
        SET status = 'cancelled', updated_at = NOW()
        WHERE user_id = {userId} AND status = 'active';
        ```
     4. 빌링키는 유지 (재개 가능)
     5. 검사 횟수는 유지 (다음 결제일까지 사용 가능)
   - 출력: `{ success: true, message: "구독이 취소되었습니다. {next_billing_date}까지 이용 가능합니다." }`

4. **프론트엔드**: 성공 처리
   - 입력: 백엔드 성공 응답
   - 처리: Alert 표시, 페이지 새로고침
   - 출력: "취소 예정 (YYYY-MM-DD까지 이용 가능)" 상태 표시, "구독 재개" 버튼 표시

### 4.3 시나리오 3: 구독 재개

#### 단계별 흐름

1. **사용자**: "구독 재개" 버튼 클릭
   - 입력: 버튼 클릭
   - 처리: 확인 Dialog 표시 ("다음 결제일부터 정상적으로 결제됩니다.")
   - 출력: 확인/취소 버튼

2. **사용자**: 확인 클릭
   - 입력: 확인
   - 처리: `POST /api/subscription/resume` API 호출
   - 출력: 로딩 스피너 표시

3. **백엔드**: 구독 재개 처리
   - 입력: 없음 (인증된 사용자 정보 사용)
   - 처리:
     1. 현재 구독 조회 (`subscriptions.status = 'cancelled'`)
     2. 다음 결제일 검증 (`next_billing_date > NOW()`)
     3. 빌링키 유효성 확인
     4. Supabase 업데이트:
        ```sql
        UPDATE subscriptions
        SET status = 'active', updated_at = NOW()
        WHERE user_id = {userId} AND status = 'cancelled';
        ```
   - 출력: `{ success: true, message: "구독이 재개되었습니다." }`

4. **프론트엔드**: 성공 처리
   - 입력: 백엔드 성공 응답
   - 처리: Alert 표시, 페이지 새로고침
   - 출력: "활성" 상태 표시, "구독 취소" 버튼 표시

### 4.4 시나리오 4: 정기 결제 (자동)

#### 단계별 흐름

1. **Supabase Cron**: 매일 오전 2시 실행
   - 입력: Cron 스케줄 (`0 2 * * *`)
   - 처리: `process_subscription_payments()` 함수 호출
   - 출력: Next.js API 호출 (`POST /api/subscription/process`)

2. **백엔드**: Cron Secret 검증
   - 입력: HTTP 헤더 `X-Cron-Secret`
   - 처리: 환경 변수 `CRON_SECRET`과 비교
   - 출력: 일치하면 계속 진행, 불일치하면 401 Unauthorized 반환

3. **백엔드**: 결제 대상 구독 조회
   - 입력: 현재 날짜
   - 처리: Supabase 쿼리
     ```sql
     SELECT s.*, u.email
     FROM subscriptions s
     JOIN users u ON s.user_id = u.id
     WHERE s.status = 'active'
       AND DATE(s.next_billing_date) <= CURRENT_DATE;
     ```
   - 출력: 결제 대상 구독 배열

4. **백엔드**: 각 구독에 대해 자동결제
   - 입력: 구독 객체 (`billing_key`, `customer_key`, `user_id`)
   - 처리:
     1. 토스페이먼츠 자동결제 API 호출
        - `amount`: 9900
        - `orderId`: `ORDER_{date}_{uuid}`
     2. **결제 성공 시**:
        ```sql
        UPDATE subscriptions
        SET last_billing_date = NOW(),
            next_billing_date = NOW() + INTERVAL '30 days',
            updated_at = NOW()
        WHERE id = {subscriptionId};

        UPDATE users
        SET test_count = 10, updated_at = NOW()
        WHERE id = {userId};
        ```
     3. **결제 실패 시**:
        ```sql
        UPDATE subscriptions
        SET status = 'payment_failed', updated_at = NOW()
        WHERE id = {subscriptionId};

        UPDATE users
        SET tier = 'free', test_count = 0, updated_at = NOW()
        WHERE id = {userId};
        ```
     4. 빌링키 삭제 API 호출 (`DELETE /v1/billing/{billingKey}`)
   - 출력: 각 구독별 결과 객체 (`{ subscriptionId, success, error? }`)

5. **백엔드**: 결과 집계 및 반환
   - 입력: 모든 구독 처리 결과
   - 처리: 성공/실패 건수 로그 기록
   - 출력: `{ success: true, processed: N, results: [...] }`

### 4.5 시나리오 5: 구독 해지 (결제일 도달)

#### 단계별 흐름

1. **Supabase Cron**: 매일 오전 2시 실행
   - 입력: Cron 스케줄
   - 처리: 취소 예정 + 결제일 도달 구독 조회
     ```sql
     SELECT * FROM subscriptions
     WHERE status = 'cancelled'
       AND DATE(next_billing_date) <= CURRENT_DATE;
     ```
   - 출력: 해지 대상 구독 배열

2. **백엔드**: 빌링키 삭제
   - 입력: `billing_key`
   - 처리: 토스페이먼츠 빌링키 삭제 API 호출 (`DELETE /v1/billing/{billingKey}`)
   - 출력: 삭제 성공 (또는 404 무시)

3. **백엔드**: 구독 해지 처리
   - 입력: 해지 대상 구독
   - 처리:
     ```sql
     UPDATE subscriptions
     SET status = 'inactive', updated_at = NOW()
     WHERE id = {subscriptionId};

     UPDATE users
     SET tier = 'free', test_count = 0, updated_at = NOW()
     WHERE id = {userId};
     ```
   - 출력: 해지 완료

4. **사용자**: 로그인 시 안내
   - 입력: 사용자 로그인 후 구독 관리 페이지 진입
   - 처리: 서버에서 `status = 'inactive'` 감지
   - 출력: Alert 표시 ("구독이 해지되었습니다. 다시 구독하시려면 카드를 등록해주세요."), "다시 구독하기" 버튼 표시

### 4.6 시퀀스 다이어그램

#### Pro 구독 시작

```plantuml
@startuml
actor User
participant FE as "Frontend"
participant BE as "Backend API"
participant Toss as "TossPayments"
participant DB as "Supabase"

User -> FE: "Pro로 업그레이드" 클릭
FE -> FE: 확인 Dialog 표시
User -> FE: 확인 클릭
FE -> FE: /subscription/register 이동

FE -> FE: SDK 초기화 (customerKey 생성)
User -> FE: "카드 등록하기" 클릭
FE -> Toss: requestBillingAuth()
Toss -> User: 결제창 표시

User -> Toss: 카드 정보 입력 + 본인인증
Toss -> FE: successUrl 리다이렉트 (authKey, customerKey)

FE -> BE: POST /api/subscription/confirm
BE -> BE: 인증 확인
BE -> Toss: POST /v1/billing/authorizations/issue
Toss -> BE: { billingKey, cardNumber, cardCompany }

BE -> DB: INSERT subscriptions (status: 'pending')
BE -> Toss: POST /v1/billing/{billingKey} (첫 결제)
Toss -> BE: { paymentKey, orderId, status: 'DONE' }

BE -> DB: UPDATE subscriptions (status: 'active')
BE -> DB: UPDATE users (tier: 'pro', test_count: 10)
BE -> FE: { success: true }

FE -> User: Alert "Pro 구독 활성화!"
FE -> FE: /subscription 이동
@enduml
```

#### 정기 결제

```plantuml
@startuml
participant Cron as "Supabase Cron"
participant BE as "Backend API"
participant Toss as "TossPayments"
participant DB as "Supabase"

Cron -> BE: POST /api/subscription/process (매일 02:00)
BE -> BE: Cron Secret 검증

BE -> DB: SELECT 결제일 도달 구독
DB -> BE: [ { billingKey, customerKey, userId }, ... ]

loop 각 구독
  BE -> Toss: POST /v1/billing/{billingKey}
  alt 결제 성공
    Toss -> BE: { status: 'DONE' }
    BE -> DB: UPDATE subscriptions (next_billing_date +30일)
    BE -> DB: UPDATE users (test_count = 10)
  else 결제 실패
    Toss -> BE: { error: 'REJECT_CARD_PAYMENT' }
    BE -> DB: UPDATE subscriptions (status: 'payment_failed')
    BE -> DB: UPDATE users (tier: 'free', test_count: 0)
    BE -> Toss: DELETE /v1/billing/{billingKey}
  end
end

BE -> Cron: { success: true, processed: N, results }
@enduml
```

---

## 5. 대안 플로우

### 5.1 대안 플로우 1: 카드 등록 취소

**시작 조건**: 토스페이먼츠 결제창에서 사용자가 팝업을 닫거나 취소 버튼 클릭

**단계**:
1. 토스페이먼츠 SDK가 에러 throw (`error.code = 'USER_CANCEL'`)
2. 프론트엔드에서 에러 캐치
3. 사용자에게 메시지 표시: "카드 등록이 취소되었습니다."
4. 카드 등록 페이지 유지

**결과**: 구독 시작 중단, 사용자는 Free tier 유지

### 5.2 대안 플로우 2: 빌링키 발급 후 첫 결제 실패

**시작 조건**: 빌링키는 발급되었으나 첫 결제 시 카드사 거절 (한도초과, 잔액부족 등)

**단계**:
1. 토스페이먼츠 자동결제 API가 에러 반환 (`error.code = 'REJECT_CARD_PAYMENT'`)
2. 백엔드에서 에러 캐치
3. Supabase 업데이트:
   ```sql
   DELETE FROM subscriptions WHERE billing_key = {billingKey};
   ```
4. 토스페이먼츠 빌링키 삭제 API 호출
5. 프론트엔드에 에러 응답 반환
6. 사용자에게 Alert 표시: "카드 승인이 거부되었습니다. 카드 한도 또는 잔액을 확인해주세요."
7. 카드 등록 페이지로 다시 이동

**결과**: 구독 시작 실패, 사용자는 Free tier 유지

### 5.3 대안 플로우 3: 구독 재개 시 결제일이 지난 경우

**시작 조건**: 사용자가 구독 재개를 시도했으나 이미 결제일이 지나 빌링키가 삭제됨

**단계**:
1. 백엔드에서 `next_billing_date < NOW()` 검증
2. 400 Bad Request 반환 (`{ error: "구독 기간이 만료되었습니다. 카드를 다시 등록해주세요." }`)
3. 프론트엔드에서 Alert 표시
4. "다시 구독하기" 버튼으로 전환 (카드 재등록 필요)

**결과**: 구독 재개 불가, 카드 재등록 유도

---

## 6. 예외 플로우

### 6.1 예외 상황 1: Cron Secret 불일치

**발생 조건**: 무단 접근 시도 또는 환경 변수 설정 오류

**처리 방법**:
1. 백엔드에서 헤더 `X-Cron-Secret` 검증
2. 불일치 시 즉시 401 Unauthorized 반환
3. 에러 로그 기록 ("Unauthorized cron access attempt")

**에러 코드**: `401 Unauthorized`

**사용자 메시지**: 없음 (서버 측 에러)

### 6.2 예외 상황 2: 토스페이먼츠 API 에러

**발생 조건**: 토스페이먼츠 서버 장애, 네트워크 오류, 잘못된 API 키

**처리 방법**:
1. 백엔드에서 `fetch()` 에러 캐치
2. 에러 코드별 분기 처리:
   - `UNAUTHORIZED_KEY`: 관리자 알림, API 키 재확인
   - `NOT_SUPPORTED_METHOD`: 자동결제 계약 확인
   - `INVALID_BILLING_KEY`: 빌링키 무효화, 사용자에게 카드 재등록 안내
3. 에러 로그 기록 및 모니터링 알림

**에러 코드**: `500 Internal Server Error`

**사용자 메시지**: "결제 시스템 연결에 실패했습니다. 잠시 후 다시 시도해주세요."

### 6.3 예외 상황 3: DB 트랜잭션 실패

**발생 조건**: Supabase 연결 실패, 제약 조건 위반, 동시성 문제

**처리 방법**:
1. 트랜잭션 시작 시 `BEGIN` 사용
2. 에러 발생 시 `ROLLBACK` 처리
3. 관련 외부 API 호출도 롤백 (빌링키 삭제 등)
4. 에러 로그 기록
5. 사용자에게 일반적인 에러 메시지 반환

**에러 코드**: `500 Internal Server Error`

**사용자 메시지**: "처리 중 오류가 발생했습니다. 다시 시도해주세요."

### 6.4 예외 상황 4: 정기 결제 시 빌링키 무효

**발생 조건**: 사용자가 카드를 삭제했거나, 카드가 만료되어 빌링키가 무효화됨

**처리 방법**:
1. 토스페이먼츠 API 에러 반환 (`error.code = 'INVALID_BILLING_KEY'`)
2. 백엔드에서 구독 해지 처리:
   ```sql
   UPDATE subscriptions
   SET status = 'payment_failed', updated_at = NOW()
   WHERE id = {subscriptionId};

   UPDATE users
   SET tier = 'free', test_count = 0, updated_at = NOW()
   WHERE id = {userId};
   ```
3. 사용자에게 이메일 통보 (선택사항)
4. 로그인 시 Alert 표시: "결제 카드가 무효화되어 구독이 해지되었습니다."

**에러 코드**: 없음 (정상 처리)

**사용자 메시지**: "결제 카드가 무효화되어 구독이 해지되었습니다. 다시 구독하시려면 카드를 등록해주세요."

### 6.5 예외 상황 5: 웹훅 수신 지연

**발생 조건**: 토스페이먼츠 웹훅 처리 시간이 10초 초과

**처리 방법**:
1. 웹훅 엔드포인트에서 비동기 처리 (큐 시스템 활용 권장)
2. 10초 이내 200 OK 응답 반환 (재전송 방지)
3. 백그라운드에서 실제 처리 수행
4. 멱등성 보장 (중복 웹훅 처리 대비)

**에러 코드**: 없음 (200 OK 반환)

**사용자 메시지**: 없음

---

## 7. 후행 조건

### 7.1 성공 시

#### Pro 구독 시작 성공
- **데이터베이스 변경**:
  - `subscriptions` 테이블에 레코드 생성 (`status = 'active'`)
  - `users.tier = 'pro'`
  - `users.test_count = 10`
- **시스템 상태**: 사용자가 Pro 구독자로 전환, 월 10회 검사 가능
- **외부 시스템**: 토스페이먼츠에 빌링키 저장, 첫 결제 완료

#### 구독 취소 성공
- **데이터베이스 변경**:
  - `subscriptions.status = 'cancelled'`
  - 빌링키, 검사 횟수는 유지
- **시스템 상태**: 다음 결제일까지 Pro 혜택 유지, 이후 자동 해지 예정
- **외부 시스템**: 토스페이먼츠 빌링키는 유지

#### 정기 결제 성공
- **데이터베이스 변경**:
  - `subscriptions.next_billing_date` 30일 연장
  - `subscriptions.last_billing_date = NOW()`
  - `users.test_count = 10` (리셋)
- **시스템 상태**: 구독 연장, 검사 횟수 복구
- **외부 시스템**: 토스페이먼츠에 결제 내역 저장

### 7.2 실패 시

#### Pro 구독 시작 실패
- **데이터 롤백**: 생성된 `subscriptions` 레코드 삭제, 빌링키 삭제
- **시스템 상태**: Free tier 유지

#### 정기 결제 실패
- **데이터베이스 변경**:
  - `subscriptions.status = 'payment_failed'`
  - `users.tier = 'free'`
  - `users.test_count = 0`
- **시스템 상태**: 구독 해지, 검사 불가
- **외부 시스템**: 토스페이먼츠 빌링키 삭제

---

## 8. 비기능 요구사항

### 8.1 성능
- **빌링키 발급**: 3초 이내 완료
- **첫 결제**: 5초 이내 완료
- **정기 결제 Cron**: 구독 100건 기준 5분 이내 완료
- **구독 취소/재개**: 1초 이내 완료

### 8.2 보안
- **customerKey**: UUID 사용, 유추 불가능
- **빌링키**: 암호화 저장 (Supabase RLS 비활성화하되 애플리케이션 레벨 접근 제어)
- **시크릿 키**: 서버에서만 사용, 환경 변수 관리, GitHub 커밋 금지
- **Cron Secret**: 환경 변수 또는 Supabase Vault 저장, 요청마다 검증
- **HTTPS 강제**: 모든 API 호출은 HTTPS

### 8.3 가용성
- **빌링키 발급**: 99.9% 가용성 (토스페이먼츠 SLA 의존)
- **정기 결제**: Cron 실행 실패 시 다음날 재시도
- **웹훅**: 10초 이내 200 OK 응답, 재전송 대비 멱등성 보장

### 8.4 확장성
- **동시 결제**: 100건 동시 처리 가능
- **DB 확장**: Supabase PostgreSQL 자동 스케일링

---

## 9. UI/UX 요구사항

### 9.1 구독 관리 페이지 (`/subscription`)

#### 화면 구성
- **페이지 제목**: "구독 관리"
- **현재 구독 정보 카드**:
  - 요금제명 (Free/Pro)
  - 월 이용 횟수
  - 잔여 검사 횟수 (X/Y회 남음)
  - 사용 중인 AI 모델 (Gemini 2.5 Flash/Pro)
  - 다음 결제일 (Pro인 경우)
  - 구독 상태 뱃지 (활성/취소 예정/해지됨)
- **구독 상태별 액션 버튼**:
  - **Free 사용자**: "Pro로 업그레이드" (Primary 버튼)
  - **Pro 활성**: "구독 취소" (Secondary 버튼)
  - **Pro 취소 예정**: "구독 재개" (Primary 버튼)
  - **해지됨**: "다시 구독하기" (Primary 버튼)

#### 사용자 경험
- 카드 정보는 마스킹된 형태로 표시 (예: "1234-****-****-5678")
- 중요한 액션 전에는 확인 Dialog 필수
- 로딩 상태 명확하게 표시
- 에러 발생 시 명확한 메시지와 다음 액션 안내

### 9.2 카드 등록 페이지 (`/subscription/register`)

#### 화면 구성
- **페이지 제목**: "결제 카드 등록"
- **설명**: "구독 결제에 사용할 카드를 등록해주세요. 카드 정보는 안전하게 보호됩니다."
- **"카드 등록하기" 버튼** (Primary)
- **"취소" 버튼** (대시보드로 복귀)

#### 사용자 경험
- 버튼 클릭 시 토스페이먼츠 팝업 표시
- 로딩 중에는 버튼 비활성화
- 카드 등록 처리 중 로딩 스피너 및 메시지 표시
- 성공 시 자동으로 구독 관리 페이지로 이동

### 9.3 모바일 대응
- 반응형 디자인 적용
- 토스페이먼츠 결제창은 모바일에서 전체 화면 표시
- 버튼 크기 및 간격 터치 친화적으로 조정

---

## 10. 테스트 시나리오

### 10.1 성공 케이스

| 테스트 케이스 ID | 시나리오 | 입력값 | 기대 결과 |
|----------------|----------|--------|----------|
| TC-005-01 | Pro 구독 시작 (신규) | Free tier 사용자, 유효한 카드 | 빌링키 발급 성공, 첫 결제 완료, tier = 'pro', test_count = 10 |
| TC-005-02 | 구독 취소 | Pro 활성 구독자 | subscriptions.status = 'cancelled', tier 및 test_count 유지 |
| TC-005-03 | 구독 재개 | 취소 예정 상태, 결제일 전 | subscriptions.status = 'active' |
| TC-005-04 | 정기 결제 성공 | 활성 구독, 유효한 빌링키, 결제일 도달 | next_billing_date +30일, test_count = 10 리셋 |
| TC-005-05 | 구독 해지 (결제일 도달) | 취소 예정 상태, 결제일 도달 | subscriptions.status = 'inactive', tier = 'free', test_count = 0, 빌링키 삭제 |

### 10.2 실패 케이스

| 테스트 케이스 ID | 시나리오 | 입력값 | 기대 결과 |
|----------------|----------|--------|----------|
| TC-005-06 | 카드 등록 취소 | 사용자가 결제창 닫기 | Alert "카드 등록이 취소되었습니다.", Free tier 유지 |
| TC-005-07 | 첫 결제 실패 (한도초과) | 빌링키 발급 성공, 카드 한도초과 | 구독 레코드 삭제, 빌링키 삭제, Alert "카드 승인이 거부되었습니다." |
| TC-005-08 | 구독 재개 실패 (결제일 지남) | 취소 예정 상태, 결제일 이미 지남 | 400 Bad Request, Alert "구독 기간이 만료되었습니다." |
| TC-005-09 | 정기 결제 실패 (카드 만료) | 활성 구독, 카드 만료 | subscriptions.status = 'payment_failed', tier = 'free', 빌링키 삭제 |
| TC-005-10 | Cron Secret 불일치 | 잘못된 X-Cron-Secret 헤더 | 401 Unauthorized |

### 10.3 엣지 케이스

| 테스트 케이스 ID | 시나리오 | 입력값 | 기대 결과 |
|----------------|----------|--------|----------|
| TC-005-11 | 이미 Pro 구독자가 구독 시도 | Pro 활성 구독자 | Alert "이미 Pro 요금제를 사용 중입니다." |
| TC-005-12 | Free 사용자가 구독 재개 시도 | Free tier 사용자 | 404 Not Found 또는 "활성 구독이 없습니다." |
| TC-005-13 | 정기 결제 시 구독 0건 | 결제일 도달 구독 없음 | { processed: 0, results: [] }, 에러 없이 정상 종료 |
| TC-005-14 | 동일 시간에 구독 시작 + 취소 | 거의 동시에 두 요청 전송 | 트랜잭션 락으로 순차 처리, 일관성 유지 |

---

## 11. 관련 유스케이스

### 11.1 선행 유스케이스
- **UC-001: 회원가입 및 로그인**: 사용자가 인증되어 있어야 구독 관리 가능
- **UC-003: 무료 사주 검사**: 잔여 횟수 소진 후 구독 시작 유도

### 11.2 후행 유스케이스
- **UC-004: Pro 사주 검사**: 구독 시작 후 Gemini 2.5 Pro 모델 사용

### 11.3 연관 유스케이스
- **UC-006: 검사 이력 조회**: 구독 상태에 따라 검사 이력 필터링 가능 (Free/Pro 뱃지 표시)

---

## 12. 변경 이력

| 버전 | 날짜 | 작성자 | 변경 내용 |
|------|------|--------|-----------|
| 1.0  | 2025-10-26 | Claude | 초기 작성 |

---

## 부록

### A. 용어 정의

| 용어 | 설명 |
|------|------|
| **빌링키 (Billing Key)** | 정기 결제를 위해 발급받는 고유 식별자, 카드 정보 대체 |
| **customerKey** | 사용자별 고유 키, UUID 사용 권장 |
| **authKey** | 빌링키 발급에 사용되는 일회성 인증 키, 10분 유효 |
| **구독 상태 (status)** | active (활성), cancelled (취소 예정), inactive (해지), payment_failed (결제 실패) |
| **Cron** | 정기적으로 작업을 실행하는 스케줄러 |
| **멱등성 (Idempotency)** | 동일한 요청을 여러 번 수행해도 결과가 동일함 |

### B. 참고 자료

- [토스페이먼츠 연동 가이드](/docs/external/tosspayments.md)
- [토스페이먼츠 공식 문서](https://docs.tosspayments.com/guides/v2/billing)
- [Supabase Cron 문서](https://supabase.com/docs/guides/database/extensions/pg_cron)
- [Clerk 인증 문서](/docs/external/clerk.md)
- [Saju맛피아 PRD](/docs/prd.md)
- [Saju맛피아 Userflow](/docs/userflow.md)
- [Saju맛피아 Database 설계](/docs/database.md)
