# Saju맛피아 데이터베이스 설계 문서

**버전**: 2.0
**작성일**: 2025-10-26
**프로젝트**: 구독제 사주분석 웹서비스
**데이터베이스**: PostgreSQL (Supabase)

---

## 목차

1. [설계 원칙](#1-설계-원칙)
2. [데이터 플로우](#2-데이터-플로우)
3. [ERD (Entity Relationship Diagram)](#3-erd-entity-relationship-diagram)
4. [테이블 스키마](#4-테이블-스키마)
5. [인덱스 전략](#5-인덱스-전략)
6. [주요 쿼리](#6-주요-쿼리)
7. [마이그레이션](#7-마이그레이션)

---

## 1. 설계 원칙

### 1.1 핵심 원칙

- **최소주의**: 요구사항에 명시된 데이터만 포함
- **간결성**: 테이블 3개로 모든 기능 구현
- **정규화**: 중복 데이터 최소화, 단일 진실 공급원 유지
- **확장성**: 향후 기능 추가 시 쉽게 확장 가능한 구조
- **성능**: 자주 사용되는 쿼리 패턴에 최적화

### 1.2 기술 스택

- **DBMS**: PostgreSQL 15+
- **호스팅**: Supabase
- **ORM/Client**: Supabase JS Client
- **마이그레이션**: SQL 마이그레이션 파일
- **RLS**: 비활성화 (애플리케이션 레벨 접근 제어)

### 1.3 데이터 모델

| 테이블 | 역할 | 관계 |
|--------|------|------|
| `users` | 사용자 정보, 구독 상태 | - |
| `subscriptions` | 빌링키, 결제일 관리 | users (1:1) |
| `analyses` | 사주 검사 결과 | users (1:N) |

---

## 2. 데이터 플로우

### 2.1 신규 가입

```
[Clerk Webhook] → [users INSERT]
  - tier: 'free'
  - test_count: 3
```

### 2.2 검사 수행

```
[검사 요청] → [users SELECT test_count]
  ↓ (test_count > 0)
[Gemini API] → [analyses INSERT] + [users UPDATE test_count - 1]
```

### 2.3 구독 시작

```
[빌링키 발급] → [subscriptions INSERT]
  - status: 'active'
  - next_billing_date: NOW() + 30일
  ↓
[첫 결제] → [users UPDATE]
  - tier: 'pro'
  - test_count: 10
```

### 2.4 정기 결제

```
[Cron: 매일 02:00]
  ↓
[subscriptions SELECT (결제일 도달)]
  ↓
[토스 API 자동결제]
  ↓ 성공
  [subscriptions UPDATE next_billing_date + 30일]
  [users UPDATE test_count = 10]
  ↓ 실패
  [subscriptions UPDATE status = 'payment_failed']
  [users UPDATE tier = 'free', test_count = 0]
```

---

## 3. ERD (Entity Relationship Diagram)

```
┌─────────────────────────────────────┐
│              users                  │
├─────────────────────────────────────┤
│ id (PK)                    UUID     │
│ clerk_id (UNIQUE)          TEXT     │
│ email                      TEXT     │
│ tier                       TEXT     │
│ test_count                 INTEGER  │
│ created_at                 TIMESTAMPTZ │
│ updated_at                 TIMESTAMPTZ │
└─────────────────────────────────────┘
         │                     │
         │ 1:1                 │ 1:N
         ↓                     ↓
┌──────────────────────┐  ┌───────────────────────┐
│   subscriptions      │  │      analyses         │
├──────────────────────┤  ├───────────────────────┤
│ id (PK)       UUID   │  │ id (PK)       UUID    │
│ user_id (FK)  UUID   │  │ user_id (FK)  UUID    │
│ billing_key   TEXT   │  │ name          TEXT    │
│ customer_key  TEXT   │  │ birth_date    DATE    │
│ card_number   TEXT   │  │ birth_time    TIME    │
│ card_company  TEXT   │  │ is_time_unknown BOOL  │
│ status        TEXT   │  │ gender        TEXT    │
│ next_billing  TSTZ   │  │ result        TEXT    │
│ last_billing  TSTZ   │  │ created_at    TSTZ    │
│ created_at    TSTZ   │  └───────────────────────┘
│ updated_at    TSTZ   │
└──────────────────────┘
```

---

## 4. 테이블 스키마

### 4.1 users

사용자 정보 및 구독 상태를 관리합니다.

```sql
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Clerk 연동
  clerk_id TEXT UNIQUE NOT NULL,
  email TEXT NOT NULL,

  -- 구독 상태
  tier TEXT NOT NULL DEFAULT 'free',
  -- 'free': 무료 (최초 3회)
  -- 'pro': Pro 구독 (월 10회)

  test_count INTEGER NOT NULL DEFAULT 3,
  -- 잔여 검사 횟수

  -- 타임스탬프
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

COMMENT ON TABLE users IS '사용자 정보 및 구독 상태';
COMMENT ON COLUMN users.clerk_id IS 'Clerk 사용자 ID';
COMMENT ON COLUMN users.tier IS '구독 tier (free/pro)';
COMMENT ON COLUMN users.test_count IS '잔여 검사 횟수';
```

**제약 조건**:
- `clerk_id`: UNIQUE, NOT NULL
- `tier`: 'free' | 'pro' (애플리케이션 검증)
- `test_count`: >= 0 (애플리케이션 검증)

### 4.2 subscriptions

Pro 구독 정보 및 빌링키를 관리합니다.

```sql
CREATE TABLE IF NOT EXISTS subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- 사용자 참조
  user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,

  -- 토스페이먼츠 빌링키
  billing_key TEXT NOT NULL,
  customer_key TEXT NOT NULL,

  -- 카드 정보 (마스킹됨)
  card_number TEXT,
  card_company TEXT,

  -- 구독 상태
  status TEXT NOT NULL DEFAULT 'active',
  -- 'active': 활성 구독
  -- 'cancelled': 취소 예정 (다음 결제일까지 유지)
  -- 'inactive': 해지됨
  -- 'payment_failed': 결제 실패로 해지

  -- 결제 일정
  next_billing_date TIMESTAMP WITH TIME ZONE NOT NULL,
  last_billing_date TIMESTAMP WITH TIME ZONE,

  -- 타임스탬프
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

COMMENT ON TABLE subscriptions IS 'Pro 구독 정보';
COMMENT ON COLUMN subscriptions.billing_key IS '토스페이먼츠 빌링키';
COMMENT ON COLUMN subscriptions.status IS '구독 상태';
COMMENT ON COLUMN subscriptions.next_billing_date IS '다음 결제일';
```

**제약 조건**:
- `user_id`: UNIQUE (1명당 1개 구독), FOREIGN KEY → users(id) ON DELETE CASCADE
- `billing_key`: NOT NULL
- `status`: 'active' | 'cancelled' | 'inactive' | 'payment_failed' (애플리케이션 검증)

### 4.3 analyses

사주 검사 정보 및 AI 분석 결과를 저장합니다.

```sql
CREATE TABLE IF NOT EXISTS analyses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- 사용자 참조
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,

  -- 검사 대상 정보
  name TEXT NOT NULL,
  birth_date DATE NOT NULL,
  birth_time TIME,
  is_time_unknown BOOLEAN DEFAULT FALSE,
  gender TEXT NOT NULL,
  -- 'male' | 'female'

  -- AI 분석 결과
  result TEXT NOT NULL,
  -- AI 생성 텍스트 전체

  -- 타임스탬프
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

COMMENT ON TABLE analyses IS '사주 검사 정보 및 분석 결과';
COMMENT ON COLUMN analyses.name IS '검사 대상자 이름';
COMMENT ON COLUMN analyses.result IS 'AI 생성 분석 결과';
```

**제약 조건**:
- `user_id`: FOREIGN KEY → users(id) ON DELETE CASCADE
- `name`: NOT NULL
- `birth_date`: NOT NULL
- `gender`: 'male' | 'female' (애플리케이션 검증)
- `result`: NOT NULL

**특징**: `updated_at` 없음 (분석 결과는 수정하지 않음)

---

## 5. 인덱스 전략

### 5.1 users 테이블

```sql
-- Clerk ID로 사용자 조회 (매우 빈번)
CREATE INDEX IF NOT EXISTS idx_users_clerk_id ON users(clerk_id);

-- tier별 조회 (통계)
CREATE INDEX IF NOT EXISTS idx_users_tier ON users(tier);
```

### 5.2 subscriptions 테이블

```sql
-- 사용자별 구독 조회
CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id ON subscriptions(user_id);

-- Cron: 결제일 도달 구독 조회
CREATE INDEX IF NOT EXISTS idx_subscriptions_billing_date
ON subscriptions(next_billing_date) WHERE status = 'active';
```

### 5.3 analyses 테이블

```sql
-- 사용자별 검사 내역 조회
CREATE INDEX IF NOT EXISTS idx_analyses_user_id ON analyses(user_id);

-- 이름 검색 (ILIKE)
CREATE INDEX IF NOT EXISTS idx_analyses_name ON analyses(name);

-- 최신순 정렬 최적화
CREATE INDEX IF NOT EXISTS idx_analyses_user_created
ON analyses(user_id, created_at DESC);
```

---

## 6. 주요 쿼리

### 6.1 사용자 조회

```sql
-- Clerk ID로 사용자 정보 조회
SELECT id, clerk_id, email, tier, test_count
FROM users
WHERE clerk_id = $1;
```

### 6.2 검사 수행

```sql
-- 잔여 횟수 확인 (트랜잭션)
BEGIN;

SELECT test_count
FROM users
WHERE id = $1
FOR UPDATE;

-- test_count > 0 확인 후

INSERT INTO analyses (user_id, name, birth_date, birth_time, is_time_unknown, gender, result)
VALUES ($1, $2, $3, $4, $5, $6, $7)
RETURNING id;

UPDATE users
SET test_count = test_count - 1, updated_at = NOW()
WHERE id = $1;

COMMIT;
```

### 6.3 검사 목록 조회

```sql
-- 사용자별 검사 내역 (페이지네이션)
SELECT id, name, birth_date, gender, created_at
FROM analyses
WHERE user_id = $1
ORDER BY created_at DESC
LIMIT 20 OFFSET 0;

-- 이름 검색
SELECT id, name, birth_date, gender, created_at
FROM analyses
WHERE user_id = $1 AND name ILIKE '%' || $2 || '%'
ORDER BY created_at DESC;
```

### 6.4 구독 조회

```sql
-- 사용자의 현재 구독 정보
SELECT
  u.tier,
  u.test_count,
  s.status,
  s.next_billing_date,
  s.card_number,
  s.card_company
FROM users u
LEFT JOIN subscriptions s ON u.id = s.user_id
WHERE u.id = $1;
```

### 6.5 정기 결제 (Cron)

```sql
-- 오늘 결제일인 활성 구독 조회
SELECT
  s.id,
  s.user_id,
  s.billing_key,
  s.customer_key,
  u.email,
  u.clerk_id
FROM subscriptions s
JOIN users u ON s.user_id = u.id
WHERE s.status = 'active'
  AND DATE(s.next_billing_date) <= CURRENT_DATE;
```

---

## 7. 마이그레이션

### 7.1 마이그레이션 파일 구조

```
supabase/migrations/
├── 0002_setup_extensions.sql
├── 0003_create_users_table.sql
├── 0004_create_subscriptions_table.sql
├── 0005_create_analyses_table.sql
└── 0006_setup_cron.sql
```

### 7.2 Extension 및 Helper

`supabase/migrations/0002_setup_extensions.sql`:

```sql
-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION update_updated_at_column() IS 'Auto-update updated_at to NOW()';
```

### 7.3 users 테이블

`supabase/migrations/0003_create_users_table.sql`:

```sql
-- Create users table
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clerk_id TEXT UNIQUE NOT NULL,
  email TEXT NOT NULL,
  tier TEXT NOT NULL DEFAULT 'free',
  test_count INTEGER NOT NULL DEFAULT 3,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

COMMENT ON TABLE users IS '사용자 정보 및 구독 상태';
COMMENT ON COLUMN users.clerk_id IS 'Clerk 사용자 ID';
COMMENT ON COLUMN users.tier IS '구독 tier (free/pro)';
COMMENT ON COLUMN users.test_count IS '잔여 검사 횟수';

-- Indexes
CREATE INDEX IF NOT EXISTS idx_users_clerk_id ON users(clerk_id);
CREATE INDEX IF NOT EXISTS idx_users_tier ON users(tier);

-- Trigger
CREATE TRIGGER update_users_updated_at
BEFORE UPDATE ON users
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();

-- Disable RLS
ALTER TABLE users DISABLE ROW LEVEL SECURITY;
```

### 7.4 subscriptions 테이블

`supabase/migrations/0004_create_subscriptions_table.sql`:

```sql
-- Create subscriptions table
CREATE TABLE IF NOT EXISTS subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  billing_key TEXT NOT NULL,
  customer_key TEXT NOT NULL,
  card_number TEXT,
  card_company TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  next_billing_date TIMESTAMP WITH TIME ZONE NOT NULL,
  last_billing_date TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

COMMENT ON TABLE subscriptions IS 'Pro 구독 정보';
COMMENT ON COLUMN subscriptions.billing_key IS '토스페이먼츠 빌링키';
COMMENT ON COLUMN subscriptions.status IS '구독 상태';
COMMENT ON COLUMN subscriptions.next_billing_date IS '다음 결제일';

-- Indexes
CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id ON subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_billing_date
ON subscriptions(next_billing_date) WHERE status = 'active';

-- Trigger
CREATE TRIGGER update_subscriptions_updated_at
BEFORE UPDATE ON subscriptions
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();

-- Disable RLS
ALTER TABLE subscriptions DISABLE ROW LEVEL SECURITY;
```

### 7.5 analyses 테이블

`supabase/migrations/0005_create_analyses_table.sql`:

```sql
-- Create analyses table
CREATE TABLE IF NOT EXISTS analyses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  birth_date DATE NOT NULL,
  birth_time TIME,
  is_time_unknown BOOLEAN DEFAULT FALSE,
  gender TEXT NOT NULL,
  result TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

COMMENT ON TABLE analyses IS '사주 검사 정보 및 분석 결과';
COMMENT ON COLUMN analyses.name IS '검사 대상자 이름';
COMMENT ON COLUMN analyses.result IS 'AI 생성 분석 결과';

-- Indexes
CREATE INDEX IF NOT EXISTS idx_analyses_user_id ON analyses(user_id);
CREATE INDEX IF NOT EXISTS idx_analyses_name ON analyses(name);
CREATE INDEX IF NOT EXISTS idx_analyses_user_created
ON analyses(user_id, created_at DESC);

-- Disable RLS
ALTER TABLE analyses DISABLE ROW LEVEL SECURITY;
```

### 7.6 Cron 설정

`supabase/migrations/0006_setup_cron.sql`:

```sql
-- Enable extensions
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Store Cron secret in Vault
INSERT INTO vault.secrets (name, secret, description)
VALUES (
  'cron_secret',
  'CHANGE-THIS-TO-SECURE-RANDOM-STRING',
  'Secret for authenticating cron jobs'
) ON CONFLICT (name) DO NOTHING;

-- Cron function
CREATE OR REPLACE FUNCTION process_subscription_payments()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  PERFORM net.http_post(
    url := 'https://your-domain.com/api/subscription/process',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'X-Cron-Secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'cron_secret')
    ),
    body := jsonb_build_object('date', CURRENT_DATE::text)
  );
END;
$$;

-- Schedule: 매일 02:00 (KST)
SELECT cron.schedule(
  'process-subscription-payments',
  '0 2 * * *',
  'SELECT process_subscription_payments();'
);
```

### 7.7 실행 순서

**Supabase 대시보드**:
1. SQL Editor 메뉴로 이동
2. 파일 순서대로 SQL 복사 후 실행:
   - `0002_setup_extensions.sql`
   - `0003_create_users_table.sql`
   - `0004_create_subscriptions_table.sql`
   - `0005_create_analyses_table.sql`
   - `0006_setup_cron.sql`
3. Cron secret과 도메인을 실제 값으로 교체

### 7.8 검증

```sql
-- 테이블 확인
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name IN ('users', 'subscriptions', 'analyses');

-- 인덱스 확인
SELECT tablename, indexname
FROM pg_indexes
WHERE schemaname = 'public'
  AND tablename IN ('users', 'subscriptions', 'analyses');

-- Cron Job 확인
SELECT * FROM cron.job WHERE jobname = 'process-subscription-payments';
```

---

## 변경 사항 요약

### v1.0 → v2.0

**제거**:
- `payment_transactions` 테이블 (MVP 요구사항에 없음)
- `users.model` 컬럼 (tier로 결정 가능)
- `subscriptions.card_type` 컬럼 (사용하지 않음)
- `subscriptions.billing_key_deleted_at` 컬럼 (status로 충분)

**변경**:
- `saju_analyses` → `analyses` (테이블명 간소화)
- VARCHAR(N) → TEXT (PostgreSQL 권장 방식)
- `subscriptions.user_id`에 UNIQUE 제약 추가 (1:1 관계 명확화)

**최적화**:
- 불필요한 복합 인덱스 제거
- 부분 인덱스 활용 (WHERE status = 'active')
- 쿼리 패턴에 맞춘 인덱스 재설계

**결과**: 테이블 4개 → 3개, 컬럼 35개 → 26개 (26% 축소)

---

**문서 작성**: Claude (CTO Mode)
**버전**: 2.0
**다음 업데이트**: 스키마 변경 시
