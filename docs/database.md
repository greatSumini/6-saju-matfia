# Saju맛피아 데이터베이스 설계 문서

**버전**: 1.0
**작성일**: 2025-10-26
**프로젝트**: 구독제 사주분석 웹서비스
**데이터베이스**: PostgreSQL (Supabase)

---

## 목차

1. [데이터베이스 개요](#1-데이터베이스-개요)
2. [데이터 플로우](#2-데이터-플로우)
3. [ERD (Entity Relationship Diagram)](#3-erd-entity-relationship-diagram)
4. [테이블 스키마 정의](#4-테이블-스키마-정의)
5. [인덱스 전략](#5-인덱스-전략)
6. [샘플 쿼리](#6-샘플-쿼리)
7. [마이그레이션 전략](#7-마이그레이션-전략)

---

## 1. 데이터베이스 개요

### 1.1 기술 스택

- **DBMS**: PostgreSQL 15+
- **호스팅**: Supabase
- **ORM/Client**: Supabase JS Client
- **마이그레이션**: SQL 마이그레이션 파일

### 1.2 설계 원칙

1. **RLS 비활성화**: Supabase RLS를 사용하지 않고 애플리케이션 레벨에서 접근 제어
2. **명시적 타입**: 모든 컬럼은 명시적 타입 지정
3. **Snake Case**: 모든 테이블/컬럼명은 snake_case 사용
4. **Updated At 트리거**: 모든 테이블에 updated_at 자동 업데이트 트리거 설정
5. **외래키 제약**: 참조 무결성 보장을 위한 외래키 제약 설정
6. **인덱스 최적화**: 자주 조회되는 컬럼에 인덱스 생성

### 1.3 데이터 모델 개요

| 테이블명 | 역할 | 주요 관계 |
|---------|------|----------|
| `users` | Clerk 사용자 정보 동기화, 구독 상태 관리 | - |
| `subscriptions` | 구독 정보, 빌링키, 결제일 관리 | users (1:1) |
| `saju_analyses` | 사주 검사 정보 및 분석 결과 저장 | users (1:N) |
| `payment_transactions` | 결제 내역 (성공/실패) | subscriptions (N:1) |

---

## 2. 데이터 플로우

### 2.1 신규 가입 플로우

```
[Clerk: 사용자 회원가입]
    ↓
[Clerk Webhook: user.created]
    ↓
[Next.js API: /api/webhooks/clerk]
    ↓
[DB INSERT: users 테이블]
    - clerk_id: Clerk 사용자 ID
    - email: 이메일
    - tier: 'free'
    - test_count: 3
    - model: 'gemini-2.5-flash'
```

### 2.2 사주 검사 플로우

```
[사용자: 검사 정보 입력]
    ↓
[Next.js API: POST /api/saju/new]
    ↓
[DB SELECT: users 테이블에서 test_count 확인]
    ↓
    [test_count = 0] → 403 Forbidden
    [test_count > 0] → 계속 진행
    ↓
[Gemini API: 사주 분석 수행]
    ↓
[DB INSERT: saju_analyses 테이블]
    ↓
[DB UPDATE: users.test_count - 1]
```

### 2.3 Pro 구독 시작 플로우

```
[사용자: 카드 등록 요청]
    ↓
[토스페이먼츠 SDK: requestBillingAuth()]
    ↓
[토스페이먼츠: 본인인증 완료]
    ↓
[Next.js API: POST /api/subscription/confirm]
    ↓
[토스 API: 빌링키 발급]
    ↓
[DB INSERT: subscriptions 테이블]
    - billing_key: 빌링키
    - customer_key: UUID
    - status: 'active'
    - next_billing_date: NOW() + 30일
    ↓
[토스 API: 첫 결제 수행 (9,900원)]
    ↓
[DB UPDATE: users]
    - tier: 'pro'
    - test_count: 10
    - model: 'gemini-2.5-pro'
```

### 2.4 정기 결제 플로우

```
[Supabase Cron: 매일 02:00 실행]
    ↓
[DB SELECT: 오늘이 결제일인 구독 조회]
    - subscriptions.status = 'active'
    - DATE(next_billing_date) <= CURRENT_DATE
    ↓
[각 구독에 대해 반복]
    ↓
    [토스 API: 자동결제 승인]
        ↓
        [결제 성공]
            ↓
            [DB INSERT: payment_transactions (성공)]
            ↓
            [DB UPDATE: subscriptions]
                - next_billing_date: +30일
                - last_billing_date: NOW()
            ↓
            [DB UPDATE: users.test_count = 10]
        ↓
        [결제 실패]
            ↓
            [DB INSERT: payment_transactions (실패)]
            ↓
            [DB UPDATE: subscriptions]
                - status: 'payment_failed'
                - billing_key_deleted_at: NOW()
            ↓
            [DB UPDATE: users]
                - tier: 'free'
                - test_count: 0
                - model: 'gemini-2.5-flash'
```

### 2.5 구독 취소 플로우

```
[사용자: 구독 취소 버튼 클릭]
    ↓
[Next.js API: POST /api/subscription/cancel]
    ↓
[DB UPDATE: subscriptions]
    - status: 'cancelled'
    (빌링키 유지, 다음 결제일까지 Pro 혜택 유지)
    ↓
[다음 결제일 도달 시 Cron]
    ↓
    [토스 API: 빌링키 삭제]
    ↓
    [DB UPDATE: subscriptions]
        - status: 'inactive'
        - billing_key_deleted_at: NOW()
    ↓
    [DB UPDATE: users]
        - tier: 'free'
        - test_count: 0
```

---

## 3. ERD (Entity Relationship Diagram)

```
┌─────────────────────────────────────────┐
│              users                      │
├─────────────────────────────────────────┤
│ id (PK)                    UUID         │
│ clerk_id (UNIQUE)          VARCHAR(300) │
│ email                      VARCHAR(300) │
│ tier                       VARCHAR(20)  │
│ test_count                 INTEGER      │
│ model                      VARCHAR(50)  │
│ created_at                 TIMESTAMPTZ  │
│ updated_at                 TIMESTAMPTZ  │
└─────────────────────────────────────────┘
         │                       │
         │ 1                     │ 1
         │                       │
         │ N                     │ N
         ↓                       ↓
┌─────────────────────┐  ┌─────────────────────────────────────────┐
│ saju_analyses       │  │         subscriptions                   │
├─────────────────────┤  ├─────────────────────────────────────────┤
│ id (PK)     UUID    │  │ id (PK)                    UUID         │
│ user_id (FK) UUID   │  │ user_id (FK)               UUID         │
│ name        VARCHAR │  │ billing_key                VARCHAR(500) │
│ birth_date  DATE    │  │ customer_key               VARCHAR(300) │
│ birth_time  TIME    │  │ card_number                VARCHAR(20)  │
│ is_time_unk BOOLEAN │  │ card_type                  VARCHAR(20)  │
│ gender      VARCHAR │  │ card_company               VARCHAR(50)  │
│ result      TEXT    │  │ status                     VARCHAR(20)  │
│ model       VARCHAR │  │ next_billing_date          TIMESTAMPTZ  │
│ created_at  TMSTPTZ │  │ last_billing_date          TIMESTAMPTZ  │
└─────────────────────┘  │ billing_key_deleted_at     TIMESTAMPTZ  │
                         │ created_at                 TIMESTAMPTZ  │
                         │ updated_at                 TIMESTAMPTZ  │
                         └─────────────────────────────────────────┘
                                         │
                                         │ 1
                                         │
                                         │ N
                                         ↓
                         ┌─────────────────────────────────────────┐
                         │     payment_transactions                │
                         ├─────────────────────────────────────────┤
                         │ id (PK)                    UUID         │
                         │ subscription_id (FK)       UUID         │
                         │ order_id                   VARCHAR(100) │
                         │ payment_key                VARCHAR(200) │
                         │ amount                     INTEGER      │
                         │ status                     VARCHAR(20)  │
                         │ error_code                 VARCHAR(50)  │
                         │ error_message              TEXT         │
                         │ approved_at                TIMESTAMPTZ  │
                         │ created_at                 TIMESTAMPTZ  │
                         └─────────────────────────────────────────┘
```

---

## 4. 테이블 스키마 정의

### 4.1 users 테이블

Clerk에서 동기화된 사용자 정보와 구독 상태를 관리합니다.

```sql
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Clerk 연동
  clerk_id VARCHAR(300) UNIQUE NOT NULL,
  email VARCHAR(300) NOT NULL,

  -- 구독 상태
  tier VARCHAR(20) NOT NULL DEFAULT 'free',
  -- 'free': 무료 (최초 3회)
  -- 'pro': Pro 구독 (월 10회)

  test_count INTEGER NOT NULL DEFAULT 3,
  -- 잔여 검사 횟수

  model VARCHAR(50) DEFAULT 'gemini-2.5-flash',
  -- 'gemini-2.5-flash': Free tier
  -- 'gemini-2.5-pro': Pro tier

  -- 타임스탬프
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

COMMENT ON TABLE users IS '사용자 정보 및 구독 상태 관리';
COMMENT ON COLUMN users.clerk_id IS 'Clerk 사용자 고유 ID';
COMMENT ON COLUMN users.tier IS '구독 tier (free/pro)';
COMMENT ON COLUMN users.test_count IS '잔여 검사 횟수';
COMMENT ON COLUMN users.model IS '사용 중인 AI 모델';
```

**제약 조건**:
- `clerk_id`: UNIQUE, NOT NULL (Clerk 사용자와 1:1 매핑)
- `email`: NOT NULL
- `tier`: 'free' 또는 'pro'만 허용 (애플리케이션 레벨 검증)
- `test_count`: 0 이상 (애플리케이션 레벨 검증)

**RLS**: 비활성화

### 4.2 subscriptions 테이블

Pro 구독 정보, 빌링키, 결제 일정을 관리합니다.

```sql
CREATE TABLE IF NOT EXISTS subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- 사용자 참조
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,

  -- 토스페이먼츠 빌링키 정보
  billing_key VARCHAR(500) NOT NULL,
  customer_key VARCHAR(300) NOT NULL,

  -- 카드 정보 (마스킹됨)
  card_number VARCHAR(20),
  card_type VARCHAR(20),
  card_company VARCHAR(50),

  -- 구독 상태
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  -- 'active': 활성 구독
  -- 'cancelled': 취소 예정 (다음 결제일까지 유지)
  -- 'inactive': 해지됨
  -- 'payment_failed': 결제 실패로 인한 해지

  -- 결제 일정
  next_billing_date TIMESTAMP WITH TIME ZONE NOT NULL,
  last_billing_date TIMESTAMP WITH TIME ZONE,

  -- 빌링키 삭제 정보
  billing_key_deleted_at TIMESTAMP WITH TIME ZONE,

  -- 타임스탬프
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

COMMENT ON TABLE subscriptions IS 'Pro 구독 정보 및 빌링키 관리';
COMMENT ON COLUMN subscriptions.billing_key IS '토스페이먼츠 빌링키';
COMMENT ON COLUMN subscriptions.status IS '구독 상태 (active/cancelled/inactive/payment_failed)';
COMMENT ON COLUMN subscriptions.next_billing_date IS '다음 결제 예정일';
```

**제약 조건**:
- `user_id`: FOREIGN KEY → users(id) ON DELETE CASCADE
- `billing_key`: NOT NULL
- `customer_key`: NOT NULL
- `status`: 'active', 'cancelled', 'inactive', 'payment_failed' 중 하나 (애플리케이션 레벨 검증)
- `next_billing_date`: NOT NULL

**RLS**: 비활성화

### 4.3 saju_analyses 테이블

사주 검사 입력 정보와 AI 분석 결과를 저장합니다.

```sql
CREATE TABLE IF NOT EXISTS saju_analyses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- 사용자 참조
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,

  -- 검사 대상 정보
  name VARCHAR(100) NOT NULL,
  birth_date DATE NOT NULL,
  birth_time TIME,
  is_time_unknown BOOLEAN DEFAULT FALSE,
  gender VARCHAR(10) NOT NULL,
  -- 'male' 또는 'female'

  -- 분석 결과
  result TEXT NOT NULL,
  -- AI 생성 텍스트 전체

  model VARCHAR(50) NOT NULL,
  -- 사용된 AI 모델 ('gemini-2.5-flash' 또는 'gemini-2.5-pro')

  -- 타임스탬프
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

COMMENT ON TABLE saju_analyses IS '사주 검사 정보 및 분석 결과';
COMMENT ON COLUMN saju_analyses.name IS '검사 대상자 이름';
COMMENT ON COLUMN saju_analyses.result IS 'AI 생성 분석 결과 전문';
COMMENT ON COLUMN saju_analyses.model IS '사용된 AI 모델';
```

**제약 조건**:
- `user_id`: FOREIGN KEY → users(id) ON DELETE CASCADE
- `name`: NOT NULL
- `birth_date`: NOT NULL
- `gender`: 'male' 또는 'female' (애플리케이션 레벨 검증)
- `result`: NOT NULL
- `model`: NOT NULL

**RLS**: 비활성화

**주의**: `updated_at` 컬럼 없음 (분석 결과는 수정하지 않음)

### 4.4 payment_transactions 테이블

모든 결제 시도의 내역을 저장합니다 (성공/실패 모두).

```sql
CREATE TABLE IF NOT EXISTS payment_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- 구독 참조
  subscription_id UUID NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,

  -- 토스페이먼츠 주문 정보
  order_id VARCHAR(100) NOT NULL UNIQUE,
  payment_key VARCHAR(200),

  -- 결제 금액
  amount INTEGER NOT NULL,
  -- 단위: 원 (예: 9900)

  -- 결제 상태
  status VARCHAR(20) NOT NULL,
  -- 'done': 결제 성공
  -- 'failed': 결제 실패
  -- 'canceled': 결제 취소

  -- 에러 정보 (결제 실패 시)
  error_code VARCHAR(50),
  error_message TEXT,

  -- 결제 승인 시각
  approved_at TIMESTAMP WITH TIME ZONE,

  -- 타임스탬프
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

COMMENT ON TABLE payment_transactions IS '결제 내역 (성공/실패)';
COMMENT ON COLUMN payment_transactions.order_id IS '토스페이먼츠 주문 ID (고유값)';
COMMENT ON COLUMN payment_transactions.status IS '결제 상태 (done/failed/canceled)';
COMMENT ON COLUMN payment_transactions.error_code IS '결제 실패 시 에러 코드';
```

**제약 조건**:
- `subscription_id`: FOREIGN KEY → subscriptions(id) ON DELETE CASCADE
- `order_id`: UNIQUE, NOT NULL
- `amount`: NOT NULL
- `status`: 'done', 'failed', 'canceled' 중 하나 (애플리케이션 레벨 검증)

**RLS**: 비활성화

**주의**: `updated_at` 컬럼 없음 (트랜잭션은 수정하지 않음)

---

## 5. 인덱스 전략

### 5.1 users 테이블 인덱스

```sql
-- clerk_id로 사용자 조회 (매우 빈번)
CREATE INDEX IF NOT EXISTS idx_users_clerk_id
ON users(clerk_id);

-- tier별 사용자 조회 (통계/관리)
CREATE INDEX IF NOT EXISTS idx_users_tier
ON users(tier);

-- 이메일로 검색 (관리자 기능)
CREATE INDEX IF NOT EXISTS idx_users_email
ON users(email);
```

### 5.2 subscriptions 테이블 인덱스

```sql
-- 사용자별 구독 조회
CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id
ON subscriptions(user_id);

-- 상태별 구독 조회 (활성 구독 목록)
CREATE INDEX IF NOT EXISTS idx_subscriptions_status
ON subscriptions(status);

-- 결제일 기준 조회 (Cron 작업)
CREATE INDEX IF NOT EXISTS idx_subscriptions_next_billing
ON subscriptions(next_billing_date);

-- Cron 작업 최적화: 복합 인덱스
CREATE INDEX IF NOT EXISTS idx_subscriptions_active_billing
ON subscriptions(status, next_billing_date)
WHERE status = 'active';
```

### 5.3 saju_analyses 테이블 인덱스

```sql
-- 사용자별 검사 내역 조회 (대시보드)
CREATE INDEX IF NOT EXISTS idx_analyses_user_id
ON saju_analyses(user_id);

-- 이름으로 검색 (검색 기능)
CREATE INDEX IF NOT EXISTS idx_analyses_name
ON saju_analyses(name);

-- 생성일 기준 정렬 (최신순)
CREATE INDEX IF NOT EXISTS idx_analyses_created_at
ON saju_analyses(created_at DESC);

-- 사용자별 최신 검사 조회 최적화: 복합 인덱스
CREATE INDEX IF NOT EXISTS idx_analyses_user_created
ON saju_analyses(user_id, created_at DESC);
```

### 5.4 payment_transactions 테이블 인덱스

```sql
-- 구독별 결제 내역 조회
CREATE INDEX IF NOT EXISTS idx_transactions_subscription_id
ON payment_transactions(subscription_id);

-- 주문 ID로 조회 (중복 방지)
CREATE UNIQUE INDEX IF NOT EXISTS idx_transactions_order_id
ON payment_transactions(order_id);

-- 결제 상태별 조회
CREATE INDEX IF NOT EXISTS idx_transactions_status
ON payment_transactions(status);

-- 결제 승인 시각 기준 정렬
CREATE INDEX IF NOT EXISTS idx_transactions_approved_at
ON payment_transactions(approved_at DESC);
```

---

## 6. 샘플 쿼리

### 6.1 사용자 관련 쿼리

#### 6.1.1 Clerk ID로 사용자 조회

```sql
SELECT
  id,
  clerk_id,
  email,
  tier,
  test_count,
  model
FROM users
WHERE clerk_id = 'user_2xxxxxxxxxxxxx';
```

#### 6.1.2 Pro 구독자 목록 조회

```sql
SELECT
  u.id,
  u.email,
  u.test_count,
  s.next_billing_date,
  s.status
FROM users u
JOIN subscriptions s ON u.id = s.user_id
WHERE u.tier = 'pro'
  AND s.status = 'active'
ORDER BY s.next_billing_date ASC;
```

### 6.2 사주 검사 관련 쿼리

#### 6.2.1 사용자별 검사 내역 조회 (페이지네이션)

```sql
SELECT
  id,
  name,
  birth_date,
  birth_time,
  is_time_unknown,
  gender,
  model,
  created_at
FROM saju_analyses
WHERE user_id = 'uuid-user-id'
ORDER BY created_at DESC
LIMIT 20 OFFSET 0;
```

#### 6.2.2 이름으로 검사 내역 검색

```sql
SELECT
  id,
  name,
  birth_date,
  gender,
  created_at
FROM saju_analyses
WHERE user_id = 'uuid-user-id'
  AND name ILIKE '%홍길동%'
ORDER BY created_at DESC;
```

#### 6.2.3 검사 상세 정보 조회

```sql
SELECT
  a.id,
  a.name,
  a.birth_date,
  a.birth_time,
  a.is_time_unknown,
  a.gender,
  a.result,
  a.model,
  a.created_at,
  u.clerk_id
FROM saju_analyses a
JOIN users u ON a.user_id = u.id
WHERE a.id = 'uuid-analysis-id';
```

### 6.3 구독 관련 쿼리

#### 6.3.1 사용자의 현재 구독 정보 조회

```sql
SELECT
  s.id,
  s.billing_key,
  s.customer_key,
  s.card_number,
  s.card_company,
  s.status,
  s.next_billing_date,
  s.last_billing_date
FROM subscriptions s
WHERE s.user_id = 'uuid-user-id'
  AND s.status IN ('active', 'cancelled')
ORDER BY s.created_at DESC
LIMIT 1;
```

#### 6.3.2 오늘 결제일인 활성 구독 조회 (Cron)

```sql
SELECT
  s.id,
  s.user_id,
  s.billing_key,
  s.customer_key,
  s.next_billing_date,
  u.email,
  u.clerk_id
FROM subscriptions s
JOIN users u ON s.user_id = u.id
WHERE s.status = 'active'
  AND DATE(s.next_billing_date) <= CURRENT_DATE;
```

#### 6.3.3 취소 예정 구독 중 결제일 지난 건 조회 (해지 대상)

```sql
SELECT
  s.id,
  s.user_id,
  s.billing_key,
  s.next_billing_date
FROM subscriptions s
WHERE s.status = 'cancelled'
  AND DATE(s.next_billing_date) <= CURRENT_DATE;
```

### 6.4 결제 내역 관련 쿼리

#### 6.4.1 구독별 결제 내역 조회

```sql
SELECT
  pt.id,
  pt.order_id,
  pt.amount,
  pt.status,
  pt.approved_at,
  pt.error_code,
  pt.error_message
FROM payment_transactions pt
WHERE pt.subscription_id = 'uuid-subscription-id'
ORDER BY pt.created_at DESC;
```

#### 6.4.2 결제 실패 내역 조회 (관리자)

```sql
SELECT
  pt.id,
  pt.order_id,
  pt.amount,
  pt.status,
  pt.error_code,
  pt.error_message,
  pt.created_at,
  u.email
FROM payment_transactions pt
JOIN subscriptions s ON pt.subscription_id = s.id
JOIN users u ON s.user_id = u.id
WHERE pt.status = 'failed'
ORDER BY pt.created_at DESC
LIMIT 50;
```

### 6.5 복합 쿼리

#### 6.5.1 사용자 대시보드 정보 조회

```sql
SELECT
  u.id,
  u.email,
  u.tier,
  u.test_count,
  u.model,
  s.status AS subscription_status,
  s.next_billing_date,
  COUNT(a.id) AS total_analyses
FROM users u
LEFT JOIN subscriptions s ON u.id = s.user_id AND s.status IN ('active', 'cancelled')
LEFT JOIN saju_analyses a ON u.id = a.user_id
WHERE u.clerk_id = 'user_2xxxxxxxxxxxxx'
GROUP BY u.id, s.status, s.next_billing_date;
```

#### 6.5.2 통계: 전체 구독 현황

```sql
SELECT
  COUNT(DISTINCT CASE WHEN u.tier = 'free' THEN u.id END) AS free_users,
  COUNT(DISTINCT CASE WHEN u.tier = 'pro' THEN u.id END) AS pro_users,
  COUNT(DISTINCT CASE WHEN s.status = 'active' THEN s.id END) AS active_subscriptions,
  COUNT(DISTINCT CASE WHEN s.status = 'cancelled' THEN s.id END) AS cancelled_subscriptions,
  SUM(CASE WHEN pt.status = 'done' AND pt.created_at >= CURRENT_DATE - INTERVAL '30 days' THEN pt.amount ELSE 0 END) AS revenue_last_30_days
FROM users u
LEFT JOIN subscriptions s ON u.id = s.user_id
LEFT JOIN payment_transactions pt ON s.id = pt.subscription_id;
```

---

## 7. 마이그레이션 전략

### 7.1 마이그레이션 파일 네이밍 규칙

```
supabase/migrations/{번호}_{설명}.sql
```

예시:
- `0002_create_users_table.sql`
- `0003_create_subscriptions_table.sql`
- `0004_create_saju_analyses_table.sql`
- `0005_create_payment_transactions_table.sql`

### 7.2 필수 마이그레이션 순서

1. **Extension 활성화**: `pgcrypto` (UUID 생성용)
2. **users 테이블 생성**
3. **subscriptions 테이블 생성** (users FK 참조)
4. **saju_analyses 테이블 생성** (users FK 참조)
5. **payment_transactions 테이블 생성** (subscriptions FK 참조)
6. **인덱스 생성**
7. **updated_at 트리거 생성**
8. **Cron Job 설정** (Supabase pg_cron)

### 7.3 마이그레이션 파일 예시

#### 7.3.1 Extension 및 Helper 함수

`supabase/migrations/0002_setup_extensions.sql`:

```sql
-- Enable pgcrypto for gen_random_uuid
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Create updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE 'plpgsql';

COMMENT ON FUNCTION update_updated_at_column() IS 'Automatically updates updated_at column to NOW()';
```

#### 7.3.2 users 테이블

`supabase/migrations/0003_create_users_table.sql`:

```sql
-- Create users table
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clerk_id VARCHAR(300) UNIQUE NOT NULL,
  email VARCHAR(300) NOT NULL,
  tier VARCHAR(20) NOT NULL DEFAULT 'free',
  test_count INTEGER NOT NULL DEFAULT 3,
  model VARCHAR(50) DEFAULT 'gemini-2.5-flash',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

COMMENT ON TABLE users IS '사용자 정보 및 구독 상태 관리';
COMMENT ON COLUMN users.clerk_id IS 'Clerk 사용자 고유 ID';
COMMENT ON COLUMN users.tier IS '구독 tier (free/pro)';
COMMENT ON COLUMN users.test_count IS '잔여 검사 횟수';

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_users_clerk_id ON users(clerk_id);
CREATE INDEX IF NOT EXISTS idx_users_tier ON users(tier);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

-- Create updated_at trigger
CREATE TRIGGER update_users_updated_at
BEFORE UPDATE ON users
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();

-- Disable RLS
ALTER TABLE users DISABLE ROW LEVEL SECURITY;
```

#### 7.3.3 subscriptions 테이블

`supabase/migrations/0004_create_subscriptions_table.sql`:

```sql
-- Create subscriptions table
CREATE TABLE IF NOT EXISTS subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  billing_key VARCHAR(500) NOT NULL,
  customer_key VARCHAR(300) NOT NULL,
  card_number VARCHAR(20),
  card_type VARCHAR(20),
  card_company VARCHAR(50),
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  next_billing_date TIMESTAMP WITH TIME ZONE NOT NULL,
  last_billing_date TIMESTAMP WITH TIME ZONE,
  billing_key_deleted_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

COMMENT ON TABLE subscriptions IS 'Pro 구독 정보 및 빌링키 관리';
COMMENT ON COLUMN subscriptions.status IS '구독 상태 (active/cancelled/inactive/payment_failed)';

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id ON subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON subscriptions(status);
CREATE INDEX IF NOT EXISTS idx_subscriptions_next_billing ON subscriptions(next_billing_date);
CREATE INDEX IF NOT EXISTS idx_subscriptions_active_billing
  ON subscriptions(status, next_billing_date)
  WHERE status = 'active';

-- Create updated_at trigger
CREATE TRIGGER update_subscriptions_updated_at
BEFORE UPDATE ON subscriptions
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();

-- Disable RLS
ALTER TABLE subscriptions DISABLE ROW LEVEL SECURITY;
```

#### 7.3.4 saju_analyses 테이블

`supabase/migrations/0005_create_saju_analyses_table.sql`:

```sql
-- Create saju_analyses table
CREATE TABLE IF NOT EXISTS saju_analyses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  birth_date DATE NOT NULL,
  birth_time TIME,
  is_time_unknown BOOLEAN DEFAULT FALSE,
  gender VARCHAR(10) NOT NULL,
  result TEXT NOT NULL,
  model VARCHAR(50) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

COMMENT ON TABLE saju_analyses IS '사주 검사 정보 및 분석 결과';
COMMENT ON COLUMN saju_analyses.result IS 'AI 생성 분석 결과 전문';

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_analyses_user_id ON saju_analyses(user_id);
CREATE INDEX IF NOT EXISTS idx_analyses_name ON saju_analyses(name);
CREATE INDEX IF NOT EXISTS idx_analyses_created_at ON saju_analyses(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analyses_user_created
  ON saju_analyses(user_id, created_at DESC);

-- Disable RLS
ALTER TABLE saju_analyses DISABLE ROW LEVEL SECURITY;
```

#### 7.3.5 payment_transactions 테이블

`supabase/migrations/0006_create_payment_transactions_table.sql`:

```sql
-- Create payment_transactions table
CREATE TABLE IF NOT EXISTS payment_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id UUID NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
  order_id VARCHAR(100) NOT NULL UNIQUE,
  payment_key VARCHAR(200),
  amount INTEGER NOT NULL,
  status VARCHAR(20) NOT NULL,
  error_code VARCHAR(50),
  error_message TEXT,
  approved_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

COMMENT ON TABLE payment_transactions IS '결제 내역 (성공/실패)';
COMMENT ON COLUMN payment_transactions.status IS '결제 상태 (done/failed/canceled)';

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_transactions_subscription_id ON payment_transactions(subscription_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_transactions_order_id ON payment_transactions(order_id);
CREATE INDEX IF NOT EXISTS idx_transactions_status ON payment_transactions(status);
CREATE INDEX IF NOT EXISTS idx_transactions_approved_at ON payment_transactions(approved_at DESC);

-- Disable RLS
ALTER TABLE payment_transactions DISABLE ROW LEVEL SECURITY;
```

#### 7.3.6 Supabase Cron 설정

`supabase/migrations/0007_setup_cron.sql`:

```sql
-- Enable pg_cron extension
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Store Cron secret in Vault
INSERT INTO vault.secrets (name, secret, description)
VALUES (
  'cron_secret',
  'your-secure-random-string',  -- 실제 환경에서는 안전한 값으로 교체
  'Secret for authenticating cron jobs'
) ON CONFLICT (name) DO NOTHING;

-- Create Cron Job function
CREATE OR REPLACE FUNCTION process_subscription_payments()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Next.js API 호출
  PERFORM
    net.http_post(
      url := 'https://your-domain.com/api/subscription/process',  -- 실제 도메인으로 교체
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'X-Cron-Secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'cron_secret')
      ),
      body := jsonb_build_object(
        'date', CURRENT_DATE::text
      )
    );
END;
$$;

-- Schedule Cron Job (매일 오전 2시)
SELECT cron.schedule(
  'process-subscription-payments',
  '0 2 * * *',
  'SELECT process_subscription_payments();'
);
```

### 7.4 마이그레이션 실행 방법

#### 로컬 개발 환경

```bash
# Supabase CLI로 마이그레이션 적용 (만약 로컬 Supabase를 사용한다면)
supabase migration up
```

#### Supabase 대시보드

1. Supabase 대시보드 → SQL Editor 메뉴
2. 각 마이그레이션 파일의 내용을 복사
3. SQL 에디터에 붙여넣기
4. **Run** 버튼 클릭
5. 순서대로 모든 마이그레이션 실행

### 7.5 마이그레이션 체크리스트

#### 실행 전 확인

- [ ] 기존 마이그레이션 파일(`0001_create_example_table.sql`)과 번호 충돌 없음
- [ ] 모든 SQL 파일이 멱등성 보장 (`IF NOT EXISTS` 사용)
- [ ] 외래키 참조 순서 확인 (부모 테이블 먼저 생성)
- [ ] 인덱스 이름 중복 확인

#### 실행 후 확인

```sql
-- 모든 테이블이 생성되었는지 확인
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name IN ('users', 'subscriptions', 'saju_analyses', 'payment_transactions');

-- 모든 인덱스가 생성되었는지 확인
SELECT indexname
FROM pg_indexes
WHERE schemaname = 'public'
  AND tablename IN ('users', 'subscriptions', 'saju_analyses', 'payment_transactions');

-- Cron Job이 등록되었는지 확인
SELECT * FROM cron.job WHERE jobname = 'process-subscription-payments';
```

---

## 부록: 데이터베이스 관리 베스트 프랙티스

### A. 백업 전략

- **자동 백업**: Supabase는 자동으로 일일 백업 수행
- **수동 백업**: 중요한 변경 전 수동 백업 권장

```bash
# Supabase CLI로 백업 생성
supabase db dump -f backup.sql
```

### B. 쿼리 성능 모니터링

```sql
-- 느린 쿼리 확인
SELECT
  query,
  calls,
  total_time,
  mean_time
FROM pg_stat_statements
ORDER BY mean_time DESC
LIMIT 10;
```

### C. 테이블 크기 모니터링

```sql
-- 테이블별 디스크 사용량 확인
SELECT
  schemaname,
  tablename,
  pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) AS size
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;
```

### D. 데이터 정리 전략

```sql
-- 오래된 분석 결과 삭제 (예: 1년 이상)
DELETE FROM saju_analyses
WHERE created_at < NOW() - INTERVAL '1 year';

-- 오래된 결제 트랜잭션 아카이빙 (선택사항)
-- 실제 환경에서는 별도 아카이브 테이블로 이동 권장
```

---

**문서 작성**: Claude (AI Assistant)
**검토**: -
**승인**: -
**다음 업데이트**: 스키마 변경 시
