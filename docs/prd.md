# Saju맛피아 PRD (Product Requirements Document)

**버전**: 1.0
**작성일**: 2025-10-26
**프로젝트**: 구독제 사주분석 웹서비스

---

## 목차

1. [제품 개요](#1-제품-개요)
2. [Stakeholders](#2-stakeholders)
3. [포함 페이지](#3-포함-페이지)
4. [사용자 여정](#4-사용자-여정)
5. [정보 아키텍처 (IA)](#5-정보-아키텍처-ia)
6. [기능 명세](#6-기능-명세)
7. [구독 정책 상세](#7-구독-정책-상세)
8. [비기능 요구사항](#8-비기능-요구사항)
9. [기술 스택 및 아키텍처](#9-기술-스택-및-아키텍처)
10. [우선순위 및 로드맵](#10-우선순위-및-로드맵)

---

## 1. 제품 개요

### 1.1 서비스 소개

**Saju맛피아**는 AI(Gemini API)를 활용한 온라인 사주 분석 서비스로, 사용자의 생년월일 정보를 입력하면 실시간으로 명리학 기반의 사주 분석 결과를 제공합니다.

### 1.2 핵심 가치 제안 (Value Proposition)

- **간편한 사주 분석**: 복잡한 명리학 지식 없이도 몇 번의 클릭만으로 상세한 사주 분석 제공
- **실시간 스트리밍**: AI 분석 과정을 실시간으로 확인하며 몰입감 있는 경험 제공
- **구독 기반 모델**: 무료 체험 후 필요에 따라 Pro 요금제로 업그레이드 가능
- **검사 이력 관리**: 가족, 지인의 사주를 저장하고 언제든 다시 확인 가능

### 1.3 목표 및 성공 지표

#### 비즈니스 목표
- **1차 목표**: MVP 출시 후 100명의 무료 사용자 확보
- **2차 목표**: 월 20명의 Pro 구독자 전환
- **3차 목표**: 월 100회 이상의 사주 분석 수행

#### 핵심 성공 지표 (KPI)
| 지표 | 목표치 | 측정 방법 |
|------|--------|-----------|
| 신규 가입자 수 | 월 100명 | Clerk 사용자 데이터 |
| 무료→Pro 전환율 | 20% | Supabase 구독 데이터 |
| 평균 세션 시간 | 5분 이상 | Google Analytics |
| 검사 완료율 | 80% | 검사 시작 vs 완료 비율 |
| 구독 이탈률 | 10% 이하 | 월별 구독 취소 건수 |

### 1.4 사용자 페르소나

#### 페르소나 1: 사주 입문자 김영희 (28세, 여성)
- **목표**: 자신의 사주를 처음으로 알아보고 싶음
- **행동**: 무료 체험으로 시작, 만족 시 구독 고려
- **Pain Point**: 전문적인 사주 상담은 비용이 부담됨
- **Gain**: 저렴한 비용으로 언제든 사주 확인 가능

#### 페르소나 2: 사주 애호가 박민수 (35세, 남성)
- **목표**: 가족, 지인의 사주를 자주 확인하고 비교
- **행동**: Pro 구독 후 월 10회 이상 적극 사용
- **Pain Point**: 매번 사주 카페 방문은 번거로움
- **Gain**: 언제 어디서나 즉시 사주 분석 가능

#### 페르소나 3: 호기심 많은 대학생 이준호 (22세, 남성)
- **목표**: 친구들과 재미로 사주 보기
- **행동**: 무료 3회 사용 후 이탈 가능성 높음
- **Pain Point**: 유료 전환의 필요성을 느끼지 못함
- **Gain**: 무료로 친구들과 재미있는 시간 보냄

---

## 2. Stakeholders

| 역할 | 이름/직책 | 책임 범위 | 의사결정 권한 |
|------|-----------|-----------|---------------|
| **Product Owner** | 프로젝트 총괄 | 제품 비전, 우선순위, 기능 승인 | 최종 결정권 |
| **Tech Lead** | 개발 리드 | 기술 스택, 아키텍처 설계, 코드 리뷰 | 기술적 의사결정 |
| **Frontend Developer** | 프론트엔드 개발자 | UI/UX 구현, React 컴포넌트 개발 | 구현 방법 선택 |
| **Backend Developer** | 백엔드 개발자 | API 개발, DB 설계, 외부 연동 | 구현 방법 선택 |
| **UX Designer** | UX 디자이너 | 사용자 플로우, 인터페이스 디자인 | 디자인 가이드 제공 |
| **QA Engineer** | 품질 관리자 | 테스트, 버그 리포트 | 출시 품질 검증 |

---

## 3. 포함 페이지

### 3.1 공개 페이지 (인증 불필요)

#### 3.1.1 홈 (랜딩 페이지) `/`
- **Header**: 서비스명(Saju맛피아), 메뉴(기능, 가격, FAQ), CTA(시작하기)
- **Hero Section**:
  - 메인 카피: "AI가 풀어주는 당신의 운명"
  - 서브 카피: "생년월일만 입력하면 끝! 실시간 사주 분석"
  - 메인 CTA: "무료로 시작하기" (회원가입 페이지로 이동)
  - 히어로 이미지: 사주 컨셉의 일러스트레이션
- **Features Section** (주요 기능 3가지):
  1. "실시간 AI 분석" - Gemini Pro 모델 사용, 스트리밍으로 생성 과정 확인
  2. "검사 이력 관리" - 가족, 지인의 사주를 저장하고 언제든 다시 확인
  3. "간편한 구독" - 무료 체험 후 필요시 Pro 요금제로 업그레이드
- **Pricing Section**:
  - 무료 플랜: 3회 무료 체험, Gemini Flash 모델
  - Pro 플랜: 월 9,900원, 월 10회 분석, Gemini Pro 모델
- **FAQ Section**: 자주 묻는 질문 5~7개
- **Footer**: 회사 정보, 이용약관, 개인정보처리방침, 연락처

#### 3.1.2 로그인 페이지 `/sign-in`
- Clerk SDK 기본 제공 페이지 사용
- Google 소셜 로그인만 제공

#### 3.1.3 회원가입 페이지 `/sign-up`
- Clerk SDK 기본 제공 페이지 사용
- Google 소셜 로그인만 제공

### 3.2 인증 필요 페이지 (Private)

모든 인증 필요 페이지는 공통 레이아웃을 공유합니다.

#### 공통 레이아웃 (Authenticated Layout)
**Header**:
- 로고/서비스명 (클릭 시 대시보드로 이동)
- 메뉴: "대시보드", "구독 관리"
- 프로필 드롭다운:
  - 아바타 (사용자 이미지)
  - 이메일 표시
  - "로그아웃" 버튼

**Sidebar**:
- 메뉴 아이템:
  - "대시보드" (아이콘 + 텍스트)
  - "새 검사" (아이콘 + 텍스트)
- 하단 구독 상태 패널:
  - 이메일
  - 잔여 검사 횟수 (예: "3/3회 남음")
  - 현재 요금제 (Free/Pro)
  - 다음 결제일 (Pro인 경우)

#### 3.2.1 대시보드 (분석 목록) `/dashboard`
- **페이지 제목**: "사주 분석 내역"
- **페이지 설명**: "과거에 수행한 사주 분석 결과를 확인하세요"
- **검색 바**: 검사자 이름으로 검색 가능
- **검사 내역 그리드** (3 column grid):
  - 각 카드 정보:
    - 검사자 이름
    - 생년월일
    - 검사 일시
    - 요금제 (Free/Pro)
  - 클릭 시 분석 상세보기 페이지로 이동
- **빈 상태 UI** (검사 내역 없을 때):
  - 일러스트
  - "아직 검사 내역이 없습니다"
  - "첫 사주 분석을 시작해보세요" CTA 버튼

#### 3.2.2 새 검사 `/saju/new`
- **페이지 제목**: "새로운 사주 검사"
- **페이지 설명**: "생년월일 정보를 입력하여 사주 분석을 시작하세요"
- **검사 정보 입력 폼**:
  - 이름 (필수, text)
  - 생년월일 (필수, date picker)
  - 출생시간 (필수, time picker - 시/분 선택)
    - "출생시간을 모름" 체크박스 (선택 시 시간 입력 비활성화, 대략적 시간으로 분석)
  - 성별 (필수, radio: 남성/여성)
- **검사 시작 버튼**: "사주 분석 시작"
- **잔여 횟수 표시**: "잔여 검사 횟수: X회"

#### 3.2.3 분석 상세보기 `/saju/result/[id]`
- **페이지 제목**: "사주 분석 결과"
- **페이지 설명**: "[검사자 이름]님의 사주 분석 결과입니다"
- **입력 정보 요약 패널**:
  - 이름, 생년월일, 출생시간, 성별
  - 검사 일시
  - 사용된 모델 (Flash/Pro)
- **분석 결과 섹션**:
  - AI 생성 텍스트 전체 내용
  - 마크다운 스타일 적용 (제목, 단락 구분)
- **액션 버튼**:
  - "목록으로 돌아가기"

#### 3.2.4 구독 관리 `/subscription`
- **페이지 제목**: "구독 관리"
- **현재 구독 정보 카드**:
  - 요금제명 (Free/Pro)
  - 월 이용 횟수
  - 잔여 검사 횟수
  - 사용 중인 AI 모델
  - 다음 결제일 (Pro인 경우)
  - 구독 상태 (활성/취소 예정/해지됨)
- **구독 상태별 액션 버튼**:
  - **Free 사용자**: "Pro로 업그레이드" (카드 등록 페이지로 이동)
  - **Pro 활성 구독자**: "구독 취소" (다음 결제일까지 유지, 빌링키 유지)
  - **Pro 취소 예정**: "구독 재개" (취소 상태를 취소)
  - **Pro 해지 완료**: "다시 구독하기" (새로 카드 등록 필요)

#### 3.2.5 카드 등록 `/subscription/register`
- **페이지 제목**: "결제 카드 등록"
- **토스페이먼츠 SDK 결제창**:
  - `requestBillingAuth()` 호출
  - 카드 정보 입력 및 본인인증
  - 성공 시 `/subscription/success`로 리다이렉트
  - 실패 시 `/subscription/fail`로 리다이렉트

#### 3.2.6 카드 등록 성공 `/subscription/success`
- 빌링키 발급 처리 (백엔드 API 호출)
- 성공 메시지 표시
- 자동으로 구독 관리 페이지로 이동

#### 3.2.7 카드 등록 실패 `/subscription/fail`
- 실패 사유 표시
- "다시 시도하기" 버튼 (카드 등록 페이지로 이동)
- "나중에 하기" 버튼 (대시보드로 이동)

---

## 4. 사용자 여정

### 4.1 신규 사용자 여정 (Free Tier)

```
[홈페이지 방문]
    ↓
[히어로 섹션에서 "무료로 시작하기" 클릭]
    ↓
[회원가입 페이지 (/sign-up)]
    ↓
[Google 계정으로 회원가입]
    ↓
[Clerk Webhook → Supabase에 사용자 레코드 생성 (Free tier, 3회 제공)]
    ↓
[대시보드 페이지 리다이렉트 (/dashboard)]
    ↓
[빈 상태 UI 확인 → "첫 사주 분석 시작하기" 클릭]
    ↓
[새 검사 페이지 (/saju/new)]
    ↓
[폼 작성: 이름, 생년월일, 출생시간, 성별 입력]
    ↓
[사주 분석 시작 버튼 클릭]
    ↓
[백엔드: 잔여 횟수 확인 (3회 중 1회 사용)]
    ↓
[분석 진행 Dialog 표시 (실시간 스트리밍 텍스트)]
    ↓
[분석 완료 Alert → 확인 클릭]
    ↓
[분석 상세보기 페이지로 리다이렉트 (/saju/result/[id])]
    ↓
[분석 결과 확인]
    ↓
[잔여 횟수: 2회]
```

### 4.2 무료 사용자 → Pro 전환 여정

```
[대시보드 페이지 (/dashboard)]
    ↓
[잔여 횟수 0회 확인]
    ↓
["새 검사" 시도]
    ↓
[잔여 횟수 부족 Alert: "구독 페이지로 이동하시겠습니까?"]
    ↓
[확인 클릭 → 구독 관리 페이지 (/subscription)]
    ↓
["Pro로 업그레이드" 버튼 클릭]
    ↓
[카드 등록 페이지 (/subscription/register)]
    ↓
[토스페이먼츠 결제창 표시]
    ↓
[카드 정보 입력 + 본인인증]
    ↓
[성공 페이지 (/subscription/success)]
    ↓
[백엔드: 빌링키 발급 + Supabase 구독 레코드 생성]
    ↓
[백엔드: 첫 결제 수행 (9,900원)]
    ↓
[백엔드: 사용자 검사 횟수 10회 부여]
    ↓
[구독 관리 페이지로 리다이렉트 (/subscription)]
    ↓
[Pro 구독 상태 확인: 월 10회, 다음 결제일 표시]
```

### 4.3 Pro 구독자 정기 결제 플로우

```
[Supabase Cron: 매일 오전 2시 실행]
    ↓
[Next.js API 호출: /api/subscription/process]
    ↓
[Cron Secret 검증]
    ↓
[오늘이 결제일인 구독 건 조회]
    ↓
[각 구독 건에 대해:]
    ↓
    [토스페이먼츠 자동결제 API 호출]
        ↓
        [성공]
            ↓
            [Supabase: next_billing_date 30일 연장]
            ↓
            [Supabase: test_count 10회로 리셋]
        ↓
        [실패]
            ↓
            [Supabase: status = 'payment_failed']
            ↓
            [빌링키 삭제]
            ↓
            [사용자에게 이메일 통보 (선택)]
```

### 4.4 Pro 구독자 검사 플로우

```
[대시보드 (/dashboard)]
    ↓
[Sidebar: "10/10회 남음" 확인]
    ↓
[새 검사 페이지 (/saju/new)]
    ↓
[폼 작성 후 "사주 분석 시작" 클릭]
    ↓
[백엔드: 잔여 횟수 확인 (10회 중 1회 사용)]
    ↓
[백엔드: Gemini 2.5 Pro 모델 선택]
    ↓
[분석 진행 Dialog (실시간 스트리밍)]
    ↓
[분석 완료 Alert]
    ↓
[분석 상세보기 페이지 (/saju/result/[id])]
    ↓
[Sidebar: "9/10회 남음" 업데이트]
```

### 4.5 Pro 구독 취소 여정

```
[구독 관리 페이지 (/subscription)]
    ↓
[현재 상태: Pro 활성 구독]
    ↓
["구독 취소" 버튼 클릭]
    ↓
[확인 Dialog: "정말 취소하시겠습니까? 다음 결제일까지 이용 가능합니다."]
    ↓
[확인 클릭]
    ↓
[백엔드: Supabase subscription.status = 'cancelled']
    ↓
[빌링키는 유지 (다음 결제일 전까지 재개 가능)]
    ↓
[구독 관리 페이지 새로고침]
    ↓
[상태: "취소 예정 (2025-11-26까지 이용 가능)"]
    ↓
["구독 재개" 버튼 표시]
```

### 4.6 Pro 구독 해지 (다음 결제일 도달)

```
[Supabase Cron: 매일 오전 2시]
    ↓
[취소 예정 + 다음 결제일 도달한 구독 조회]
    ↓
[백엔드: subscription.status = 'inactive']
    ↓
[빌링키 삭제 (토스페이먼츠 API 호출)]
    ↓
[사용자 검사 횟수 0으로 리셋]
    ↓
[사용자 로그인 시 구독 관리 페이지에서:]
    ↓
[상태: "해지됨" + "다시 구독하기" 버튼 표시]
```

---

## 5. 정보 아키텍처 (IA)

```
Saju맛피아
│
├── [PUBLIC] 홈 (/)
│   ├── Header
│   │   ├── 로고
│   │   ├── 메뉴 (기능, 가격, FAQ)
│   │   └── CTA (시작하기 → /sign-up)
│   ├── Hero Section
│   ├── Features Section
│   ├── Pricing Section
│   ├── FAQ Section
│   └── Footer
│
├── [PUBLIC] 로그인 (/sign-in)
│   └── Clerk SDK 로그인 컴포넌트
│
├── [PUBLIC] 회원가입 (/sign-up)
│   └── Clerk SDK 회원가입 컴포넌트
│
└── [PRIVATE] 인증 영역
    │
    ├── 공통 레이아웃 (Authenticated Layout)
    │   ├── Header
    │   │   ├── 로고 (→ /dashboard)
    │   │   ├── 메뉴 (대시보드, 구독관리)
    │   │   └── 프로필 드롭다운 (로그아웃)
    │   │
    │   └── Sidebar
    │       ├── 메뉴 (대시보드, 새 검사)
    │       └── 구독 상태 패널
    │
    ├── 대시보드 (/dashboard)
    │   ├── 페이지 제목 & 설명
    │   ├── 검색바
    │   ├── 검사 내역 그리드 (3 columns)
    │   │   └── 각 카드 → /saju/result/[id]
    │   └── 빈 상태 UI (→ /saju/new)
    │
    ├── 새 검사 (/saju/new)
    │   ├── 페이지 제목 & 설명
    │   ├── 검사 정보 입력 폼
    │   │   ├── 이름
    │   │   ├── 생년월일
    │   │   ├── 출생시간 (모름 체크 가능)
    │   │   └── 성별
    │   ├── 잔여 횟수 표시
    │   ├── 검사 시작 버튼
    │   ├── [분석 진행 Dialog] (스트리밍 UI)
    │   └── [완료 Alert] (→ /saju/result/[id])
    │
    ├── 분석 상세보기 (/saju/result/[id])
    │   ├── 페이지 제목 & 설명
    │   ├── 입력 정보 요약 패널
    │   ├── 분석 결과 섹션
    │   └── 목록으로 돌아가기 버튼 (→ /dashboard)
    │
    └── 구독 관리 (/subscription)
        ├── 페이지 제목
        ├── 현재 구독 정보 카드
        ├── 구독 상태별 액션 버튼
        │   ├── [Free] "Pro로 업그레이드" (→ /subscription/register)
        │   ├── [Pro Active] "구독 취소"
        │   ├── [Pro Cancelled] "구독 재개"
        │   └── [Inactive] "다시 구독하기" (→ /subscription/register)
        │
        ├── 카드 등록 (/subscription/register)
        │   └── 토스페이먼츠 SDK 결제창
        │
        ├── 등록 성공 (/subscription/success)
        │   └── 빌링키 발급 처리 → /subscription
        │
        └── 등록 실패 (/subscription/fail)
            └── 에러 메시지 + 재시도 버튼
```

---

## 6. 기능 명세

### 6.1 사용자 인증 (Clerk)

#### 6.1.1 회원가입
- **입력**: Google 계정 인증
- **처리**:
  1. Clerk SDK를 통한 Google OAuth 진행
  2. 성공 시 Clerk Webhook 발생
  3. Next.js `/api/webhooks/clerk` 엔드포인트 수신
  4. Supabase `users` 테이블에 신규 사용자 레코드 생성
     - `clerk_id`: Clerk 사용자 ID
     - `email`: 이메일
     - `tier`: 'free'
     - `test_count`: 3 (무료 3회)
     - `model`: 'gemini-2.5-flash'
  5. 대시보드로 리다이렉트
- **출력**: 대시보드 페이지

#### 6.1.2 로그인
- **입력**: Google 계정 인증
- **처리**: Clerk SDK를 통한 Google OAuth 진행
- **출력**: 대시보드 페이지

#### 6.1.3 로그아웃
- **입력**: 프로필 드롭다운에서 "로그아웃" 클릭
- **처리**: Clerk SDK `signOut()` 호출
- **출력**: 홈페이지로 리다이렉트

#### 6.1.4 세션 유지
- **처리**: Clerk SDK가 자동으로 세션 토큰 관리
- **보안**: Next.js Middleware에서 인증 상태 검증

### 6.2 사주 검사 기능

#### 6.2.1 새 검사 생성
**API**: `POST /api/saju/new`

**요청 본문**:
```typescript
{
  name: string;          // 검사자 이름
  birthDate: string;     // 생년월일 (YYYY-MM-DD)
  birthTime?: string;    // 출생시간 (HH:MM, 선택)
  isTimeUnknown: boolean; // 출생시간 모름 여부
  gender: 'male' | 'female';
}
```

**처리 흐름**:
1. 인증 확인 (Clerk `auth()`)
2. 사용자 정보 조회 (Supabase `users` 테이블)
3. 잔여 검사 횟수 확인
   - `test_count === 0` → 에러 응답 (구독 필요)
   - `test_count > 0` → 계속 진행
4. 사용자 tier에 따른 AI 모델 선택
   - `tier === 'free'` → `gemini-2.5-flash`
   - `tier === 'pro'` → `gemini-2.5-pro`
5. Gemini API 호출 (Vercel AI SDK)
   - 시스템 프롬프트: 명리학 전문가 역할 정의
   - 사용자 프롬프트: 생년월일 정보 전달
   - 스트리밍 응답 수신
6. 분석 완료 후 Supabase에 저장
   - `analyses` 테이블에 레코드 생성
   - `users.test_count` 1 감소
7. 생성된 분석 ID 반환

**응답**:
```typescript
{
  analysisId: string;  // 분석 ID (UUID)
  stream: ReadableStream; // 실시간 스트리밍 텍스트
}
```

**에러 케이스**:
- `401 Unauthorized`: 인증되지 않은 사용자
- `403 Forbidden`: 잔여 검사 횟수 0회
- `500 Internal Server Error`: Gemini API 호출 실패

#### 6.2.2 분석 목록 조회
**API**: `GET /api/saju/analyses`

**쿼리 파라미터**:
```typescript
{
  search?: string;  // 검사자 이름 검색
  limit?: number;   // 페이지당 개수 (기본값: 20)
  offset?: number;  // 페이지네이션 오프셋
}
```

**응답**:
```typescript
{
  analyses: Array<{
    id: string;
    name: string;
    birthDate: string;
    birthTime: string | null;
    gender: string;
    createdAt: string;
    tier: 'free' | 'pro';
  }>;
  total: number;
}
```

#### 6.2.3 분석 상세 조회
**API**: `GET /api/saju/analyses/[id]`

**응답**:
```typescript
{
  id: string;
  name: string;
  birthDate: string;
  birthTime: string | null;
  gender: string;
  result: string;        // AI 생성 텍스트
  model: string;         // 'gemini-2.5-flash' | 'gemini-2.5-pro'
  createdAt: string;
}
```

**에러 케이스**:
- `404 Not Found`: 존재하지 않는 분석 ID
- `403 Forbidden`: 다른 사용자의 분석 접근 시도

### 6.3 구독 관리

#### 6.3.1 현재 구독 정보 조회
**API**: `GET /api/subscription/status`

**응답**:
```typescript
{
  tier: 'free' | 'pro';
  testCount: number;           // 잔여 검사 횟수
  maxTestCount: number;        // 최대 검사 횟수 (Free: 3, Pro: 10)
  model: string;               // 사용 중인 AI 모델
  subscription?: {
    status: 'active' | 'cancelled' | 'inactive';
    billingKey: string;
    nextBillingDate: string;   // ISO 8601 날짜
    cardNumber: string;        // 마스킹된 카드번호 (예: "1234-****-****-5678")
    cardCompany: string;
  };
}
```

#### 6.3.2 Pro 구독 시작 (빌링키 발급)
**API**: `POST /api/subscription/register`

**요청 본문**:
```typescript
{
  authKey: string;      // 토스페이먼츠 authKey
  customerKey: string;  // UUID 형식의 고객 키
}
```

**처리 흐름**:
1. 인증 확인
2. 토스페이먼츠 빌링키 발급 API 호출
3. 첫 결제 수행 (9,900원)
4. 성공 시 Supabase 업데이트:
   - `users.tier = 'pro'`
   - `users.test_count = 10`
   - `users.model = 'gemini-2.5-pro'`
   - `subscriptions` 테이블에 레코드 생성
     - `billing_key`: 빌링키
     - `customer_key`: 고객 키
     - `status`: 'active'
     - `next_billing_date`: 30일 후
5. 성공 응답

**응답**:
```typescript
{
  success: true;
  billingKey: string;
  nextBillingDate: string;
}
```

#### 6.3.3 Pro 구독 취소
**API**: `POST /api/subscription/cancel`

**처리 흐름**:
1. 인증 확인
2. 현재 구독 상태 확인
3. Supabase 업데이트:
   - `subscriptions.status = 'cancelled'`
   - 빌링키는 유지 (다음 결제일 전까지 재개 가능)
4. 다음 결제일까지 Pro 혜택 유지

**응답**:
```typescript
{
  success: true;
  message: "구독이 취소되었습니다. 2025-11-26까지 이용 가능합니다.";
}
```

#### 6.3.4 Pro 구독 재개
**API**: `POST /api/subscription/resume`

**처리 흐름**:
1. 인증 확인
2. 구독 상태 확인 (`status === 'cancelled'`)
3. 다음 결제일이 지나지 않았는지 확인
4. Supabase 업데이트:
   - `subscriptions.status = 'active'`

**응답**:
```typescript
{
  success: true;
  message: "구독이 재개되었습니다.";
}
```

### 6.4 정기 결제 자동 처리 (Cron)

#### 6.4.1 정기 결제 실행
**API**: `POST /api/subscription/process`

**요청 헤더**:
```
X-Cron-Secret: [Supabase Vault에 저장된 시크릿]
```

**처리 흐름**:
1. Cron Secret 검증
2. 오늘이 결제일인 구독 조회
   - `subscriptions.status = 'active'`
   - `subscriptions.next_billing_date <= TODAY`
3. 각 구독에 대해:
   - 토스페이먼츠 자동결제 API 호출
   - **성공 시**:
     - `subscriptions.next_billing_date` 30일 연장
     - `users.test_count = 10` (리셋)
   - **실패 시**:
     - `subscriptions.status = 'payment_failed'`
     - 빌링키 삭제
     - `users.tier = 'free'`
     - `users.test_count = 0`

**Supabase Cron 설정**:
```sql
SELECT cron.schedule(
  'process-subscription-payments',
  '0 2 * * *',  -- 매일 오전 2시
  'SELECT process_subscription_payments();'
);
```

---

## 7. 구독 정책 상세

### 7.1 Free Tier

| 항목 | 값 |
|------|-----|
| 월 사용 횟수 | 3회 (최초 가입 시 제공, 리필 없음) |
| 사용 AI 모델 | Gemini 2.5 Flash |
| 가격 | 무료 |
| 제약 사항 | 3회 소진 시 더 이상 검사 불가, Pro 구독 필요 |

### 7.2 Pro Tier

| 항목 | 값 |
|------|-----|
| 월 사용 횟수 | 10회 (매월 1일 리셋) |
| 사용 AI 모델 | Gemini 2.5 Pro |
| 가격 | 9,900원/월 |
| 결제 수단 | 신용카드 (국내 카드만 지원) |
| 결제 주기 | 30일마다 자동 결제 |
| 최초 결제 | 카드 등록 시 즉시 결제 |

### 7.3 구독 상태 전이

```
[신규 가입]
    ↓
Free (test_count: 3)
    ↓
[3회 사용 완료]
    ↓
Free (test_count: 0) → 검사 불가
    ↓
[Pro 구독 시작]
    ↓
Pro Active (test_count: 10, next_billing_date: +30일)
    ↓
[구독 취소 버튼 클릭]
    ↓
Pro Cancelled (test_count 유지, 다음 결제일까지 이용 가능)
    ↓
[재개 버튼 클릭] → Pro Active
    ↓
[다음 결제일 도달]
    ↓
Inactive (빌링키 삭제, test_count: 0)
    ↓
[다시 구독하기 클릭]
    ↓
카드 재등록 → Pro Active
```

### 7.4 빌링키 관리

| 시나리오 | 빌링키 유지 여부 |
|----------|-----------------|
| Pro 구독 시작 | 발급 |
| 구독 취소 (다음 결제일 전) | 유지 (재개 가능) |
| 다음 결제일 도달 (취소 상태) | 삭제 |
| 결제 실패 | 즉시 삭제 |
| 사용자가 카드 삭제 (토스페이먼츠) | 삭제 (Webhook 수신) |

### 7.5 환불 정책

- **첫 결제**: 카드 등록 즉시 결제, 환불 불가
- **정기 결제**: 결제일 이후 환불 불가
- **중도 해지**: 잔여 기간 환불 없음 (다음 결제일까지 이용 가능)

---

## 8. 비기능 요구사항

### 8.1 성능

| 항목 | 목표치 | 측정 방법 |
|------|--------|-----------|
| 페이지 로딩 시간 | 3초 이내 | Lighthouse Performance Score 90+ |
| AI 분석 첫 응답 | 2초 이내 | Time to First Token (TTFT) |
| 전체 분석 완료 | 30초 이내 | Total Generation Time |
| API 응답 시간 | 200ms 이내 | 백엔드 로그 분석 |
| 동시 접속자 처리 | 100명 | Vercel Edge Runtime 자동 스케일링 |

### 8.2 가용성

| 항목 | 목표치 |
|------|--------|
| 서비스 가동률 | 99.9% (월 43분 이내 다운타임) |
| 배포 빈도 | 주 1회 이상 |
| 롤백 시간 | 5분 이내 |

### 8.3 보안

#### 8.3.1 인증 및 인가
- Clerk SDK를 통한 안전한 인증 처리
- Next.js Middleware에서 모든 Private 라우트 보호
- API Route에서 이중 인증 검증 (`auth()` 호출)

#### 8.3.2 데이터 보안
- 환경 변수로 API 키 관리 (`.env.local`, Vercel 환경 변수)
- 빌링키 암호화 저장 (Supabase RLS 비활성화하되 애플리케이션 레벨에서 접근 제어)
- HTTPS 강제 (Vercel 기본 제공)

#### 8.3.3 결제 보안
- 토스페이먼츠 SDK 사용 (PCI DSS 준수)
- customerKey는 UUID 사용 (유추 불가능)
- Webhook 서명 검증 (Svix, TossPayments)

### 8.4 확장성

- **수평 확장**: Vercel Edge Runtime 자동 스케일링
- **데이터베이스**: Supabase PostgreSQL (최대 10,000 동시 연결)
- **AI API**: Gemini API Rate Limit 관리 (Free: 15 RPM, Pro: 1000 RPM)

### 8.5 접근성

- **WCAG 2.1 AA 준수**: 키보드 내비게이션, 스크린 리더 지원
- **반응형 디자인**: 모바일, 태블릿, 데스크톱 최적화
- **브라우저 지원**: Chrome, Safari, Firefox, Edge 최신 2개 버전

### 8.6 모니터링 및 로깅

| 항목 | 도구 | 측정 지표 |
|------|------|-----------|
| 애플리케이션 성능 | Vercel Analytics | Core Web Vitals (LCP, FID, CLS) |
| 에러 추적 | Sentry (선택) | 에러율, 스택 트레이스 |
| 사용자 행동 | Google Analytics | 페이지뷰, 이벤트, 전환율 |
| API 로그 | Vercel Functions 로그 | 요청 수, 응답 시간, 에러율 |
| 결제 로그 | 토스페이먼츠 대시보드 | 결제 성공률, 실패 사유 |

---

## 9. 기술 스택 및 아키텍처

### 9.1 기술 스택

#### Frontend
- **프레임워크**: Next.js 15 (App Router)
- **언어**: TypeScript
- **스타일링**: Tailwind CSS, shadcn-ui
- **상태 관리**:
  - 서버 상태: @tanstack/react-query
  - 전역 상태: zustand
- **폼 관리**: react-hook-form + zod
- **아이콘**: lucide-react
- **유틸리티**: es-toolkit, date-fns, react-use

#### Backend
- **프레임워크**: Hono (Next.js API Routes 위임)
- **런타임**: Node.js (API Routes), Edge Runtime (AI 스트리밍)
- **인증**: Clerk (@clerk/nextjs)
- **AI**: Vercel AI SDK (ai, @ai-sdk/google)
- **결제**: 토스페이먼츠 SDK (@tosspayments/tosspayments-sdk)

#### Database
- **DBMS**: Supabase PostgreSQL
- **ORM**: Supabase JS Client
- **스키마**: SQL Migrations

#### Infrastructure
- **호스팅**: Vercel
- **도메인**: Vercel 제공 도메인 또는 커스텀 도메인
- **CDN**: Vercel Edge Network
- **Cron**: Supabase pg_cron

### 9.2 아키텍처 다이어그램

```
┌──────────────────────────────────────────────────────────────┐
│                        사용자 브라우저                         │
│                    (Next.js 15 Client)                        │
└────────────────┬─────────────────────────────────────────────┘
                 │
                 │ HTTPS (Vercel Edge Network)
                 │
┌────────────────▼─────────────────────────────────────────────┐
│                    Vercel Hosting                             │
│  ┌──────────────────────────────────────────────────────┐    │
│  │           Next.js 15 App (SSR/SSG/ISR)               │    │
│  │  ┌──────────────────────────────────────────────┐    │    │
│  │  │        Client Components                     │    │    │
│  │  │  - React Query (서버 상태)                   │    │    │
│  │  │  - Zustand (전역 상태)                       │    │    │
│  │  │  - Clerk useUser() (인증 상태)               │    │    │
│  │  └──────────────────────────────────────────────┘    │    │
│  │                                                       │    │
│  │  ┌──────────────────────────────────────────────┐    │    │
│  │  │        Server Components / API Routes        │    │    │
│  │  │  - Next.js Middleware (인증 검증)            │    │    │
│  │  │  - Hono 앱 (/api/[[...hono]])                │    │    │
│  │  │  - Clerk auth() (세션 확인)                  │    │    │
│  │  └──────────────────────────────────────────────┘    │    │
│  └──────────────────────────────────────────────────────┘    │
└───────────┬──────────────┬───────────────┬──────────────┬────┘
            │              │               │              │
            │              │               │              │
  ┌─────────▼────┐  ┌──────▼─────┐  ┌─────▼──────┐  ┌───▼───────┐
  │   Clerk      │  │ Supabase   │  │ Gemini API │  │토스페이먼츠│
  │   API        │  │ PostgreSQL │  │ (Google)   │  │   API     │
  │              │  │            │  │            │  │           │
  │ - 인증       │  │ - users    │  │ - 2.5-flash│  │ - 빌링키  │
  │ - 사용자관리 │  │ - analyses │  │ - 2.5-pro  │  │ - 자동결제│
  │ - Webhook    │  │ - subs     │  │            │  │ - Webhook │
  └──────────────┘  └────────────┘  └────────────┘  └───────────┘
                           │
                           │
                    ┌──────▼──────┐
                    │  Supabase   │
                    │   Cron      │
                    │             │
                    │ - 매일 02:00│
                    │ - 정기결제  │
                    └─────────────┘
```

### 9.3 데이터베이스 스키마

#### 9.3.1 users 테이블
```sql
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clerk_id VARCHAR(300) UNIQUE NOT NULL,
  email VARCHAR(300) NOT NULL,
  tier VARCHAR(20) NOT NULL DEFAULT 'free',  -- 'free' | 'pro'
  test_count INTEGER NOT NULL DEFAULT 3,      -- 잔여 검사 횟수
  model VARCHAR(50) DEFAULT 'gemini-2.5-flash',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_users_clerk_id ON users(clerk_id);
CREATE INDEX idx_users_tier ON users(tier);
```

#### 9.3.2 analyses 테이블
```sql
CREATE TABLE analyses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  birth_date DATE NOT NULL,
  birth_time TIME,
  is_time_unknown BOOLEAN DEFAULT FALSE,
  gender VARCHAR(10) NOT NULL,  -- 'male' | 'female'
  result TEXT NOT NULL,          -- AI 생성 텍스트
  model VARCHAR(50) NOT NULL,    -- 사용한 AI 모델
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_analyses_user_id ON analyses(user_id);
CREATE INDEX idx_analyses_name ON analyses(name);
CREATE INDEX idx_analyses_created_at ON analyses(created_at DESC);
```

#### 9.3.3 subscriptions 테이블
```sql
CREATE TABLE subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  billing_key VARCHAR(500) NOT NULL,
  customer_key VARCHAR(300) NOT NULL,
  card_number VARCHAR(20),
  card_type VARCHAR(20),
  card_company VARCHAR(50),
  status VARCHAR(20) NOT NULL DEFAULT 'active',  -- 'active' | 'cancelled' | 'inactive' | 'payment_failed'
  next_billing_date TIMESTAMP WITH TIME ZONE NOT NULL,
  last_billing_date TIMESTAMP WITH TIME ZONE,
  billing_key_deleted_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_subscriptions_user_id ON subscriptions(user_id);
CREATE INDEX idx_subscriptions_status ON subscriptions(status);
CREATE INDEX idx_subscriptions_next_billing ON subscriptions(next_billing_date);
```

### 9.4 주요 API 엔드포인트

#### 인증
- `POST /api/webhooks/clerk` - Clerk Webhook 수신

#### 사주 분석
- `POST /api/saju/new` - 새 검사 생성 (스트리밍 응답)
- `GET /api/saju/analyses` - 분석 목록 조회
- `GET /api/saju/analyses/[id]` - 분석 상세 조회

#### 구독 관리
- `GET /api/subscription/status` - 현재 구독 정보
- `POST /api/subscription/register` - 빌링키 발급 (카드 등록 성공 후)
- `POST /api/subscription/cancel` - 구독 취소
- `POST /api/subscription/resume` - 구독 재개
- `POST /api/subscription/process` - 정기 결제 처리 (Cron 전용)

#### 결제
- `POST /api/webhooks/tosspayments` - 토스페이먼츠 Webhook 수신

---

## 10. 우선순위 및 로드맵

### 10.1 개발 우선순위 (MoSCoW)

#### Must Have (필수 기능)
1. Clerk Google 로그인 연동
2. 사주 검사 생성 (Gemini API 스트리밍)
3. 검사 내역 조회 (대시보드)
4. 분석 상세보기
5. 잔여 횟수 관리 (Free 3회)
6. 토스페이먼츠 빌링키 발급
7. Pro 구독 시작 (첫 결제)
8. Supabase Cron 정기 결제
9. 구독 취소/재개
10. 홈페이지 (랜딩)

#### Should Have (중요 기능)
1. 검사자 이름 검색
2. 페이지네이션
3. 에러 처리 UI
4. 로딩 상태 UI
5. 구독 관리 페이지 상세 정보
6. FAQ 섹션
7. 결제 실패 처리
8. Webhook 에러 핸들링

#### Could Have (추가 기능)
1. 대화형 사주 상담 (useChat)
2. PDF 다운로드
3. 소셜 공유
4. 이메일 알림
5. 다크 모드
6. 언어 설정 (한국어/영어)

#### Won't Have (제외 기능)
1. 음력/양력 변환 (간단히 체크박스만 제공)
2. 출생지 정보 (시간대 계산 생략)
3. 다중 결제 수단 (카드만 지원)

### 10.2 개발 로드맵

#### Phase 1: MVP (Week 1-2)
**목표**: 핵심 기능 구현 및 로컬 테스트
- [x] Next.js 15 프로젝트 셋업
- [ ] Clerk 인증 연동 (Google 로그인)
- [ ] Clerk Webhook → Supabase 사용자 생성
- [ ] Supabase 테이블 생성 (users, analyses, subscriptions)
- [ ] Gemini API 연동 (Vercel AI SDK)
- [ ] 새 검사 페이지 (useCompletion)
- [ ] 분석 스트리밍 UI
- [ ] 대시보드 (검사 목록)
- [ ] 분석 상세보기
- [ ] 잔여 횟수 관리

**배포**: 로컬 테스트 완료

#### Phase 2: 결제 연동 (Week 3)
**목표**: 토스페이먼츠 연동 및 구독 기능
- [ ] 토스페이먼츠 SDK 설치
- [ ] 카드 등록 페이지
- [ ] 빌링키 발급 API
- [ ] 첫 결제 수행
- [ ] 구독 관리 페이지
- [ ] 구독 취소/재개
- [ ] Supabase Cron 설정
- [ ] 정기 결제 API

**배포**: Vercel Staging 환경 배포

#### Phase 3: 랜딩 페이지 및 UX 개선 (Week 4)
**목표**: 홈페이지 제작 및 사용자 경험 최적화
- [ ] 홈페이지 디자인
- [ ] Hero Section
- [ ] Features Section
- [ ] Pricing Section
- [ ] FAQ Section
- [ ] 검색 기능 (검사자 이름)
- [ ] 에러 처리 UI 개선
- [ ] 로딩 상태 애니메이션
- [ ] 반응형 디자인 최적화

**배포**: Vercel Production 배포

#### Phase 4: 테스트 및 최적화 (Week 5)
**목표**: QA 및 성능 최적화
- [ ] E2E 테스트 작성
- [ ] 결제 플로우 테스트 (토스페이먼츠 테스트 환경)
- [ ] Cron Job 테스트
- [ ] Lighthouse 성능 최적화
- [ ] 접근성 검수 (WCAG AA)
- [ ] 크로스 브라우저 테스트
- [ ] 보안 검수

**배포**: Production 정식 출시

#### Phase 5: 모니터링 및 개선 (Week 6+)
**목표**: 사용자 피드백 수집 및 지속적 개선
- [ ] Google Analytics 설정
- [ ] Vercel Analytics 모니터링
- [ ] 사용자 피드백 수집
- [ ] 버그 수정
- [ ] 기능 개선
- [ ] 대화형 상담 기능 (선택)

---

## 부록

### A. 용어 정의

| 용어 | 설명 |
|------|------|
| **사주** | 사람의 생년월일시를 기반으로 한 명리학적 운세 분석 |
| **빌링키** | 정기 결제를 위해 발급받는 고유 식별자 (카드 정보 대체) |
| **Clerk** | 인증 및 사용자 관리 SaaS |
| **Gemini** | Google의 생성형 AI 모델 |
| **Vercel AI SDK** | AI 모델 통합을 간소화하는 SDK |
| **Supabase** | PostgreSQL 기반 Backend-as-a-Service |
| **토스페이먼츠** | 온라인 결제 서비스 |
| **Cron** | 정기적으로 작업을 실행하는 스케줄러 |

### B. 참고 문서

- [Clerk 공식 문서](https://clerk.com/docs)
- [Gemini API 가이드](/docs/external/gemini.md)
- [토스페이먼츠 연동 가이드](/docs/external/tosspayments.md)
- [Vercel AI SDK 문서](https://sdk.vercel.ai/docs)
- [Supabase 문서](https://supabase.com/docs)

### C. 변경 이력

| 버전 | 날짜 | 작성자 | 변경 내용 |
|------|------|--------|-----------|
| 1.0 | 2025-10-26 | Claude | 초안 작성 |

---

**문서 작성**: Claude (AI Assistant)
**검토**: -
**승인**: -
**다음 리뷰**: 개발 착수 전
