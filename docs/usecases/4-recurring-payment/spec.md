# 유스케이스 ID: UC-004

## Pro 사용자 정기 결제 자동 처리

**버전**: 1.0
**작성일**: 2025-10-26
**프로젝트**: Saju맛피아 - 구독제 사주분석 웹서비스

---

## 1. 개요

### 1.1 목적
Pro 구독 사용자의 정기 결제를 자동으로 처리하여 지속적인 구독 서비스를 제공하고, 결제 실패 시 즉시 구독을 해지하여 시스템 무결성을 유지한다.

### 1.2 범위
- **포함**:
  - 매일 정기 결제일 도달 구독 탐색
  - 토스페이먼츠 자동결제 API 호출
  - 결제 성공 시 구독 연장 및 검사 횟수 리셋
  - 결제 실패 시 구독 해지 및 빌링키 삭제
  - 결제 결과 로깅 및 모니터링

- **제외**:
  - 사용자 수동 결제
  - 결제 취소/재개 기능 (별도 유스케이스)
  - 이메일 통보 (선택사항)

### 1.3 액터
- **주요 액터**: Supabase Cron Scheduler
- **부 액터**:
  - Next.js API (결제 처리 로직)
  - 토스페이먼츠 API (자동결제)
  - Supabase Database (구독 정보)

---

## 2. 선행 조건

- Supabase `pg_cron` 확장이 활성화되어 있어야 함
- 정기 결제 Cron Job이 등록되어 있어야 함 (매일 02:00 실행)
- 환경 변수 `CRON_SECRET`이 설정되어 있어야 함
- 토스페이먼츠 자동결제 계약이 완료되어 있어야 함
- 하나 이상의 활성 구독(`status = 'active'`)이 존재해야 함

---

## 3. 참여 컴포넌트

- **Supabase Cron**: 매일 02:00에 정기 작업 트리거
- **Next.js API (`/api/subscription/process`)**: 결제 처리 로직 실행
- **토스페이먼츠 API**: 자동결제 승인 수행
- **Supabase Database**:
  - `subscriptions` 테이블: 구독 정보 및 결제일 관리
  - `users` 테이블: 검사 횟수 및 tier 관리

---

## 4. 기본 플로우 (Basic Flow)

### 4.1 단계별 흐름

#### 1. Cron 스케줄러 실행
**트리거**: 매일 오전 2시 (KST) Supabase Cron 자동 실행

**처리**:
- `pg_cron` 확장이 스케줄에 따라 `process_subscription_payments()` 함수 호출
- 함수 내부에서 `pg_net`을 사용하여 Next.js API 호출

**출력**:
- Next.js API `/api/subscription/process` 엔드포인트 호출

---

#### 2. Cron Secret 검증
**입력**:
- HTTP 헤더 `X-Cron-Secret`
- 요청 본문 `{ date: "2025-10-26" }`

**처리**:
- Next.js API에서 헤더의 `X-Cron-Secret` 추출
- 환경 변수 `CRON_SECRET`과 비교
- 불일치 시 401 Unauthorized 반환

**출력**:
- 검증 성공: 다음 단계로 진행
- 검증 실패: `{ error: 'Unauthorized' }` 응답, 프로세스 종료

**Edge Case**: Secret 불일치 → 무단 접근 차단, 에러 로그 기록

---

#### 3. 오늘 결제일인 구독 조회
**입력**: 현재 날짜 (CURRENT_DATE)

**처리**:
```sql
SELECT s.*, u.clerk_id, u.email
FROM subscriptions s
JOIN users u ON s.user_id = u.id
WHERE s.status = 'active'
  AND DATE(s.next_billing_date) <= CURRENT_DATE;
```

**출력**:
- 결제 대상 구독 배열: `[{ id, billing_key, customer_key, user_id, ... }]`
- 대상 없음: 빈 배열, 정상 종료

**Edge Case**:
- 대상 없음 → "처리할 구독이 없습니다" 로그 기록, 200 OK 응답
- 다음 결제일이 과거인 경우 → 함께 처리 (결제 누락 방지)

---

#### 4. 각 구독에 대해 자동결제 시도
**입력**: 구독 정보 객체

**처리**:
1. 토스페이먼츠 자동결제 API 호출:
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

2. 응답 수신 및 성공/실패 분기

**출력**:
- 성공: `{ paymentKey, orderId, status: 'DONE', totalAmount }`
- 실패: 에러 코드 및 메시지

**Edge Case**:
- 일부 성공, 일부 실패 → 각각 독립적으로 처리
- 무한 루프 방지 → 한 번에 최대 100건까지만 처리

---

#### 5-A. 결제 성공 처리
**입력**: 토스페이먼츠 API 응답 `status: 'DONE'`

**처리**:
```sql
BEGIN;

-- 구독 정보 업데이트
UPDATE subscriptions
SET
  last_billing_date = NOW(),
  next_billing_date = NOW() + INTERVAL '30 days',
  updated_at = NOW()
WHERE id = 'sub_id';

-- 검사 횟수 리셋
UPDATE users
SET
  test_count = 10,
  updated_at = NOW()
WHERE id = 'user_id';

COMMIT;
```

**출력**:
- 구독 연장 완료
- 검사 횟수 리셋 완료
- 성공 로그 기록: `"결제 성공: subscription_id, payment_key"`

**Edge Case**:
- DB 업데이트 실패 → 트랜잭션 롤백, 다음날 재시도
- 부분 업데이트 → 트랜잭션으로 원자성 보장

---

#### 5-B. 결제 실패 처리
**입력**: 토스페이먼츠 API 에러 응답

**처리**:
1. 에러 코드 확인:
   - `REJECT_CARD_PAYMENT`: 한도초과/잔액부족
   - `INVALID_CARD_EXPIRATION`: 카드 만료
   - `INVALID_BILLING_KEY`: 빌링키 유효하지 않음

2. DB 업데이트:
```sql
BEGIN;

-- 구독 상태를 payment_failed로 변경
UPDATE subscriptions
SET
  status = 'payment_failed',
  billing_key_deleted_at = NOW(),
  updated_at = NOW()
WHERE id = 'sub_id';

-- 사용자를 Free tier로 다운그레이드
UPDATE users
SET
  tier = 'free',
  test_count = 0,
  updated_at = NOW()
WHERE id = 'user_id';

COMMIT;
```

3. 빌링키 삭제 API 호출 (선택사항):
```http
DELETE https://api.tosspayments.com/v1/billing/{billingKey}
Authorization: Basic {Base64(secretKey:)}
```

**출력**:
- 구독 해지 완료
- Free tier로 다운그레이드
- 에러 로그 기록: `"결제 실패: subscription_id, error_code, error_message"`

**Edge Case**:
- 빌링키 삭제 실패 → 로그 기록, 수동 삭제 필요
- 이메일 전송 실패 (선택사항) → 로그 기록, 사용자 로그인 시 Alert 표시

---

#### 6. 결과 집계 및 응답
**입력**: 모든 구독 처리 완료

**처리**:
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

**출력**:
- Supabase Cron에게 200 OK 응답
- 성공/실패 건수 로그 기록

**Edge Case**:
- 부분 실패 → 성공/실패 건수 모두 로그 기록
- 전체 실패 → 관리자 알림, 수동 확인 필요

---

### 4.2 시퀀스 다이어그램

```plantuml
@startuml
participant "Supabase Cron" as Cron
participant "Next.js API\n/api/subscription/process" as API
participant "Supabase DB" as DB
participant "TossPayments API" as Toss

== 매일 02:00 자동 실행 ==
Cron -> API: POST /api/subscription/process\nX-Cron-Secret: {secret}\n{ date: "2025-10-26" }

API -> API: Cron Secret 검증
alt Secret 불일치
  API --> Cron: 401 Unauthorized
else Secret 일치
  API -> DB: SELECT subscriptions\nWHERE status = 'active'\nAND next_billing_date <= TODAY
  DB --> API: 결제 대상 구독 배열

  alt 대상 없음
    API --> Cron: 200 OK (처리할 구독 없음)
  else 대상 있음
    loop 각 구독에 대해
      API -> Toss: POST /v1/billing/{billingKey}\n{ customerKey, amount: 9900, orderId, ... }

      alt 결제 성공
        Toss --> API: 200 OK\n{ paymentKey, status: "DONE" }
        API -> DB: UPDATE subscriptions\nSET next_billing_date = +30일
        API -> DB: UPDATE users\nSET test_count = 10
        DB --> API: OK
        API -> API: 로그 기록 (성공)

      else 결제 실패
        Toss --> API: 400/500 Error\n{ code, message }
        API -> DB: UPDATE subscriptions\nSET status = 'payment_failed'
        API -> DB: UPDATE users\nSET tier = 'free', test_count = 0
        DB --> API: OK
        API -> Toss: DELETE /v1/billing/{billingKey}
        Toss --> API: OK (optional)
        API -> API: 로그 기록 (실패)
      end
    end

    API -> API: 결과 집계
    API --> Cron: 200 OK\n{ processed: N, results: [...] }
  end
end

@enduml
```

---

## 5. 대안 플로우 (Alternative Flows)

### 5.1 대안 플로우 1: 취소 예정 구독 해지

**시작 조건**: `subscriptions.status = 'cancelled'` AND `next_billing_date` 도달

**단계**:
1. Cron 실행 시 취소 예정 구독도 함께 조회
2. 결제를 시도하지 않고 즉시 해지 처리
3. 빌링키 삭제 API 호출
4. 사용자를 Free tier로 전환

**결과**: 구독 상태가 `inactive`로 변경, 빌링키 삭제 완료

---

### 5.2 대안 플로우 2: 결제일 지난 구독 처리

**시작 조건**: `next_billing_date`가 오늘보다 과거 (결제 누락)

**단계**:
1. 조회 쿼리에서 `<=` 연산자로 과거 날짜 포함
2. 정상 결제 플로우와 동일하게 처리
3. 결제 성공 시 다음 결제일을 오늘 기준 +30일로 설정

**결과**: 누락된 결제 처리 완료

---

## 6. 예외 플로우 (Exception Flows)

### 6.1 예외 상황 1: Cron 실행 실패

**발생 조건**: Supabase Cron 시스템 장애 또는 네트워크 오류

**처리 방법**:
1. Supabase 로그에 에러 기록
2. 재시도 로직 없음 (다음날 자동 재실행)
3. 관리자 알림 발송 (선택사항)

**에러 코드**: N/A (시스템 레벨 에러)

**사용자 메시지**: 사용자에게 직접 영향 없음 (다음날 처리됨)

---

### 6.2 예외 상황 2: Next.js API 타임아웃

**발생 조건**: 처리 시간이 60초 초과

**처리 방법**:
1. Supabase Cron에서 타임아웃 에러 발생
2. 부분 처리된 구독은 유지
3. 다음날 Cron 실행 시 나머지 구독 처리

**에러 코드**: `TIMEOUT`

**사용자 메시지**: 사용자에게 직접 영향 없음

---

### 6.3 예외 상황 3: 토스페이먼츠 API Rate Limit

**발생 조건**: 짧은 시간 내 과도한 API 호출

**처리 방법**:
1. 429 에러 수신
2. 실패한 구독을 임시 리스트에 저장
3. 60초 대기 후 재시도 (최대 3회)
4. 3회 실패 시 다음날 재시도

**에러 코드**: `RATE_LIMIT_EXCEEDED` (HTTP 429)

**사용자 메시지**: 사용자에게 직접 영향 없음 (재시도 자동 처리)

---

### 6.4 예외 상황 4: 동시 처리 충돌

**발생 조건**: 동일 구독에 대해 중복 결제 시도

**처리 방법**:
1. Supabase에서 `FOR UPDATE` 락 사용
2. 첫 요청만 처리, 두 번째 요청은 대기
3. 락 해제 후 두 번째 요청은 `next_billing_date` 재확인
4. 이미 처리된 경우 건너뛰기

**에러 코드**: N/A

**사용자 메시지**: N/A

---

## 7. 후행 조건 (Post-conditions)

### 7.1 성공 시

**데이터베이스 변경**:
- `subscriptions` 테이블:
  - `last_billing_date` = NOW()
  - `next_billing_date` = NOW() + 30일
  - `updated_at` = NOW()
- `users` 테이블:
  - `test_count` = 10
  - `updated_at` = NOW()

**시스템 상태**:
- 구독 연장 완료
- Pro 혜택 계속 이용 가능
- 다음 결제일 30일 후로 설정

**외부 시스템**:
- 토스페이먼츠에 결제 내역 생성
- `paymentKey` 발급

---

### 7.2 실패 시

**데이터 변경**:
- `subscriptions` 테이블:
  - `status` = 'payment_failed'
  - `billing_key_deleted_at` = NOW()
- `users` 테이블:
  - `tier` = 'free'
  - `test_count` = 0

**시스템 상태**:
- 구독 해지 완료
- Free tier로 다운그레이드
- 검사 불가능 상태

**외부 시스템**:
- 토스페이먼츠에서 빌링키 삭제 (선택사항)

---

## 8. 비기능 요구사항

### 8.1 성능
- **처리 시간**: 구독 1건당 평균 2초 이내
- **전체 처리 시간**: 100건 기준 5분 이내
- **타임아웃**: 60초 (Supabase Cron 제한)
- **동시 처리**: 순차 처리 (동시성 제어 필요)

### 8.2 보안
- **인증**: Cron Secret 검증 필수
- **암호화**: 빌링키 안전하게 저장
- **로깅**: 민감 정보 마스킹 (카드번호, 빌링키)
- **접근 제어**: 애플리케이션 레벨 접근 제어 (RLS 비활성화)

### 8.3 가용성
- **실행 빈도**: 매일 1회 (오전 2시)
- **재시도**: 실패 시 다음날 자동 재시도
- **모니터링**: 에러 로그 기록 및 관리자 알림
- **복구**: 수동 재실행 API 제공 (관리자 전용)

### 8.4 신뢰성
- **트랜잭션**: 원자성 보장 (DB 업데이트는 all-or-nothing)
- **멱등성**: 동일 구독에 대한 중복 처리 방지
- **일관성**: 결제 상태와 DB 상태 일치 보장
- **로그**: 모든 결제 시도 및 결과 기록

---

## 9. 비즈니스 규칙

### 9.1 결제 주기
- 정기 결제는 30일 주기로 진행
- 최초 결제일 기준으로 30일 단위 계산
- 예: 2025-01-26 구독 시작 → 다음 결제일 2025-02-25

### 9.2 결제 금액
- Pro 요금제 금액: 9,900원 (고정)
- 부가세 포함 금액
- 부분 결제 불가

### 9.3 검사 횟수
- 결제 성공 시 월 10회 리셋
- 기존 잔여 횟수는 무시 (덮어쓰기)
- 결제 실패 시 즉시 0회로 변경

### 9.4 구독 상태
- 결제 성공: `status = 'active'` 유지
- 결제 실패: `status = 'payment_failed'`로 변경
- 취소 예정 + 결제일 도달: `status = 'inactive'`로 변경

### 9.5 빌링키 관리
- 결제 실패 시 빌링키 삭제 권장 (보안)
- 삭제 실패 시 수동 삭제 필요
- 빌링키 삭제 후 재구독 시 카드 재등록 필요

---

## 10. 에러 처리 전략

### 10.1 에러 분류

| 에러 유형 | 처리 방법 | 사용자 영향 |
|----------|----------|-----------|
| Cron 실행 실패 | 다음날 재시도 | 없음 (1일 지연) |
| API 타임아웃 | 다음날 재시도 | 없음 (1일 지연) |
| 결제 실패 (한도초과) | 즉시 해지 | 즉시 구독 종료 |
| 결제 실패 (카드 만료) | 즉시 해지 | 즉시 구독 종료 |
| DB 연결 실패 | 재시도 3회, 다음날 재시도 | 없음 (1일 지연) |
| 빌링키 삭제 실패 | 수동 삭제 필요 | 없음 (보안 이슈) |

### 10.2 로깅 전략

**성공 로그**:
```
[INFO] 정기 결제 처리 완료: subscription_id=xxx, payment_key=yyy, amount=9900
```

**실패 로그**:
```
[ERROR] 정기 결제 실패: subscription_id=xxx, error_code=REJECT_CARD_PAYMENT, error_message=한도초과
```

**모니터링 지표**:
- 전체 처리 건수
- 성공 건수 / 실패 건수
- 평균 처리 시간
- 에러 발생률

---

## 11. 테스트 시나리오

### 11.1 성공 케이스

| 테스트 케이스 ID | 입력값 | 기대 결과 |
|----------------|--------|----------|
| TC-004-01 | 결제일 도달한 활성 구독 1건 | 결제 성공, 구독 연장, 검사 횟수 10회 리셋 |
| TC-004-02 | 결제일 도달한 활성 구독 10건 | 모든 구독 결제 성공, 각각 연장 |
| TC-004-03 | 결제일 1일 지난 구독 1건 | 결제 성공, 다음 결제일 = 오늘 + 30일 |
| TC-004-04 | 결제 대상 없음 | "처리할 구독 없음" 로그, 200 OK |

### 11.2 실패 케이스

| 테스트 케이스 ID | 입력값 | 기대 결과 |
|----------------|--------|----------|
| TC-004-05 | Cron Secret 불일치 | 401 Unauthorized, 처리 중단 |
| TC-004-06 | 결제 실패 (한도초과) | 구독 해지, Free tier 전환, 빌링키 삭제 |
| TC-004-07 | 결제 실패 (카드 만료) | 구독 해지, Free tier 전환, 빌링키 삭제 |
| TC-004-08 | DB 업데이트 실패 | 트랜잭션 롤백, 다음날 재시도 |
| TC-004-09 | 토스 API Rate Limit | 60초 대기 후 재시도, 3회 실패 시 다음날 처리 |
| TC-004-10 | 일부 성공, 일부 실패 | 성공/실패 각각 독립 처리, 결과 집계 |

### 11.3 경계값 테스트

| 테스트 케이스 ID | 입력값 | 기대 결과 |
|----------------|--------|----------|
| TC-004-11 | 결제일 = 오늘 00:00:00 | 처리 대상 포함 |
| TC-004-12 | 결제일 = 내일 00:00:00 | 처리 대상 제외 |
| TC-004-13 | 구독 100건 (최대치) | 모두 처리, 60초 이내 완료 |
| TC-004-14 | 구독 101건 (초과) | 100건만 처리, 나머지는 다음날 |

---

## 12. 관련 유스케이스

- **선행 유스케이스**:
  - UC-003: Pro 구독 시작 (빌링키 발급)
- **후행 유스케이스**:
  - UC-005: 구독 취소 (사용자 수동)
  - UC-006: 구독 재개
- **연관 유스케이스**:
  - UC-002: 사주 검사 수행 (검사 횟수 차감)
  - UC-007: 결제 실패 안내 (사용자 로그인 시)

---

## 13. 모니터링 및 알림

### 13.1 모니터링 항목
- Cron Job 실행 로그 (Supabase 대시보드)
- API 응답 시간 (Vercel Functions 로그)
- 결제 성공률 (토스페이먼츠 대시보드)
- 에러 발생 건수 (Sentry 또는 로그 집계)

### 13.2 알림 조건
- 전체 결제 실패 (100% 실패율)
- Cron 실행 실패 (2회 연속)
- API 타임아웃 (5건 이상)
- 결제 성공률 50% 미만

### 13.3 대응 절차
1. 알림 수신 시 즉시 Supabase 로그 확인
2. Next.js API 로그 확인 (Vercel Functions)
3. 토스페이먼츠 대시보드에서 결제 내역 확인
4. 필요 시 수동 재실행 API 호출
5. 이슈 해결 후 모니터링 재개

---

## 14. 변경 이력

| 버전 | 날짜 | 작성자 | 변경 내용 |
|------|------|--------|-----------|
| 1.0  | 2025-10-26 | Claude | 초기 작성 |

---

## 부록

### A. 용어 정의

| 용어 | 설명 |
|------|------|
| **빌링키** | 정기 결제를 위해 발급받는 고유 식별자 (카드 정보 대체) |
| **Cron Job** | 정기적으로 작업을 실행하는 스케줄러 |
| **Supabase Vault** | 민감한 정보를 안전하게 저장하는 Supabase 기능 |
| **멱등성** | 동일한 요청을 여러 번 수행해도 결과가 같음 |
| **트랜잭션** | 여러 DB 작업을 하나의 원자적 단위로 묶는 것 |

### B. 참고 자료

- [토스페이먼츠 자동결제 가이드](/docs/external/tosspayments.md)
- [Supabase pg_cron 공식 문서](https://supabase.com/docs/guides/database/extensions/pg_cron)
- [Supabase pg_net 공식 문서](https://supabase.com/docs/guides/database/extensions/pg_net)
- [토스페이먼츠 API 레퍼런스](https://docs.tosspayments.com/reference)
- [토스페이먼츠 에러 코드](https://docs.tosspayments.com/reference/error-codes)

### C. Supabase Cron 설정 예시

```sql
-- 매일 오전 2시 실행
SELECT cron.schedule(
  'process-subscription-payments',
  '0 2 * * *',
  'SELECT process_subscription_payments();'
);

-- Cron Job 확인
SELECT * FROM cron.job WHERE jobname = 'process-subscription-payments';

-- Cron Job 삭제 (필요 시)
SELECT cron.unschedule('process-subscription-payments');
```

### D. 수동 재실행 API (관리자 전용)

```typescript
// POST /api/admin/retry-payments
// Authorization: Bearer {admin_token}
// Body: { date: "2025-10-26" }

// 특정 날짜의 결제를 수동으로 재시도
```

---

**문서 종료**
