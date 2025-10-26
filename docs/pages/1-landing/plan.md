# 홈(랜딩) 페이지 구현 계획

**페이지 경로**: `/` (`src/app/page.tsx`)
**페이지명**: 홈 (랜딩 페이지)
**작성일**: 2025-10-26
**버전**: 1.0

---

## 목차

1. [페이지 개요 및 목적](#1-페이지-개요-및-목적)
2. [파일 구조](#2-파일-구조)
3. [컴포넌트 계층 구조](#3-컴포넌트-계층-구조)
4. [상태 관리 전략](#4-상태-관리-전략)
5. [API 연동](#5-api-연동)
6. [UI/UX 요구사항](#6-uiux-요구사항)
7. [반응형 디자인](#7-반응형-디자인)
8. [성능 최적화](#8-성능-최적화)
9. [구현 체크리스트](#9-구현-체크리스트)
10. [참고사항](#10-참고사항)

---

## 1. 페이지 개요 및 목적

### 1.1 페이지 목적

홈(랜딩) 페이지는 **Saju맛피아 서비스의 첫인상**을 결정하는 공개 페이지입니다. 방문자에게 서비스 가치를 전달하고, 회원가입으로 전환하는 것이 핵심 목표입니다.

### 1.2 핵심 목표

1. **서비스 가치 전달**: AI 사주 분석의 편리함과 신뢰성 강조
2. **사용자 전환**: "무료로 시작하기" CTA를 통한 회원가입 유도
3. **정보 제공**: 기능, 가격, FAQ를 명확히 전달
4. **신뢰 구축**: 전문적이고 세련된 UI/UX로 신뢰감 형성

### 1.3 사용자 시나리오

```
[신규 방문자]
    ↓
[랜딩페이지 진입] → [Hero Section 확인]
    ↓
[Features Section 스크롤] → "이런 기능이 있구나"
    ↓
[Pricing Section] → "무료로 3회 체험 가능하네"
    ↓
[FAQ 확인] → "궁금한 점 해결"
    ↓
["무료로 시작하기" CTA 클릭] → [회원가입 페이지로 이동]
```

### 1.4 PRD 요구사항 (3.1.1 홈 페이지)

**필수 섹션**:
- Header: 서비스명, 메뉴(기능, 가격, FAQ), CTA(시작하기)
- Hero Section: 메인 카피, 서브 카피, CTA, 히어로 이미지
- Features Section: 주요 기능 3가지
- Pricing Section: Free/Pro 플랜 비교
- FAQ Section: 자주 묻는 질문 5~7개
- Footer: 회사 정보, 이용약관, 개인정보처리방침, 연락처

---

## 2. 파일 구조

### 2.1 페이지 파일

```
src/app/
  └── page.tsx              # 홈(랜딩) 페이지 메인 파일 (Client Component)
```

### 2.2 컴포넌트 파일

```
src/features/landing/
  └── components/
      ├── header.tsx        # Header 컴포넌트
      ├── hero-section.tsx  # Hero Section 컴포넌트
      ├── features-section.tsx # Features Section 컴포넌트
      ├── pricing-section.tsx  # Pricing Section 컴포넌트
      ├── faq-section.tsx   # FAQ Section 컴포넌트
      └── footer.tsx        # Footer 컴포넌트
```

### 2.3 상수 파일

```
src/features/landing/
  └── constants/
      ├── features.ts       # 주요 기능 데이터
      ├── pricing.ts        # 가격 플랜 데이터
      └── faq.ts            # FAQ 데이터
```

### 2.4 스타일 파일

- Tailwind CSS 유틸리티 클래스 사용
- shadcn-ui 컴포넌트 활용

---

## 3. 컴포넌트 계층 구조

### 3.1 컴포넌트 트리

```
<LandingPage>                   # src/app/page.tsx
  ├── <Header>                  # 상단 네비게이션
  ├── <HeroSection>             # 메인 히어로 섹션
  ├── <FeaturesSection>         # 주요 기능 3가지
  ├── <PricingSection>          # 가격 플랜 비교
  ├── <FaqSection>              # FAQ 아코디언
  └── <Footer>                  # 하단 정보
```

### 3.2 각 컴포넌트 상세

#### 3.2.1 Header

**파일**: `src/features/landing/components/header.tsx`

**구조**:
```tsx
<header className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b">
  <div className="container mx-auto flex items-center justify-between px-6 py-4">
    {/* 좌측: 로고/서비스명 */}
    <div className="text-xl font-bold">Saju맛피아</div>

    {/* 중앙: 네비게이션 메뉴 (Desktop) */}
    <nav className="hidden md:flex items-center gap-6">
      <a href="#features">기능</a>
      <a href="#pricing">가격</a>
      <a href="#faq">FAQ</a>
    </nav>

    {/* 우측: CTA 버튼 */}
    <div className="flex items-center gap-3">
      <Button variant="outline" asChild>
        <Link href="/sign-in">로그인</Link>
      </Button>
      <Button asChild>
        <Link href="/sign-up">시작하기</Link>
      </Button>
    </div>

    {/* 모바일: 햄버거 메뉴 */}
    <Sheet>...</Sheet>
  </div>
</header>
```

**기능**:
- Sticky 헤더 (스크롤 시 상단 고정)
- 반투명 배경 (backdrop-blur)
- Smooth scroll 앵커 링크
- 모바일: Sheet 컴포넌트로 사이드 메뉴

**shadcn-ui 컴포넌트**:
- `Button`
- `Sheet` (모바일 메뉴)

---

#### 3.2.2 HeroSection

**파일**: `src/features/landing/components/hero-section.tsx`

**구조**:
```tsx
<section className="py-20 md:py-32 bg-gradient-to-br from-indigo-50 to-purple-50">
  <div className="container mx-auto px-6">
    <div className="grid md:grid-cols-2 gap-12 items-center">
      {/* 좌측: 텍스트 */}
      <div className="space-y-6">
        <h1 className="text-4xl md:text-6xl font-bold text-gray-900">
          AI가 풀어주는 당신의 운명
        </h1>
        <p className="text-lg text-gray-600">
          생년월일만 입력하면 끝! 실시간 사주 분석
        </p>
        <Button size="lg" asChild>
          <Link href="/sign-up">무료로 시작하기</Link>
        </Button>
      </div>

      {/* 우측: 히어로 이미지 */}
      <div className="relative">
        <img
          src="https://picsum.photos/seed/saju-hero/600/400"
          alt="사주 분석 일러스트레이션"
          className="rounded-lg shadow-2xl"
        />
      </div>
    </div>
  </div>
</section>
```

**기능**:
- 대형 헤드라인과 서브카피
- 메인 CTA 버튼 (회원가입으로 이동)
- 히어로 이미지 (picsum.photos 플레이스홀더)

---

#### 3.2.3 FeaturesSection

**파일**: `src/features/landing/components/features-section.tsx`

**구조**:
```tsx
<section id="features" className="py-20 bg-white">
  <div className="container mx-auto px-6">
    <h2 className="text-3xl font-bold text-center mb-12">주요 기능</h2>

    <div className="grid md:grid-cols-3 gap-8">
      {FEATURES.map((feature) => (
        <Card key={feature.id}>
          <CardHeader>
            <feature.icon className="w-12 h-12 text-indigo-600 mb-4" />
            <CardTitle>{feature.title}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-gray-600">{feature.description}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  </div>
</section>
```

**데이터**: `src/features/landing/constants/features.ts`

```ts
import { Zap, Archive, CreditCard } from 'lucide-react';

export const FEATURES = [
  {
    id: 'realtime-ai',
    icon: Zap,
    title: '실시간 AI 분석',
    description: 'Gemini Pro 모델 사용, 스트리밍으로 생성 과정 확인',
  },
  {
    id: 'history',
    icon: Archive,
    title: '검사 이력 관리',
    description: '가족, 지인의 사주를 저장하고 언제든 다시 확인',
  },
  {
    id: 'subscription',
    icon: CreditCard,
    title: '간편한 구독',
    description: '무료 체험 후 필요시 Pro 요금제로 업그레이드',
  },
] as const;
```

**shadcn-ui 컴포넌트**:
- `Card`, `CardHeader`, `CardTitle`, `CardContent`

---

#### 3.2.4 PricingSection

**파일**: `src/features/landing/components/pricing-section.tsx`

**구조**:
```tsx
<section id="pricing" className="py-20 bg-gray-50">
  <div className="container mx-auto px-6">
    <h2 className="text-3xl font-bold text-center mb-12">가격 플랜</h2>

    <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto">
      {PRICING_PLANS.map((plan) => (
        <Card key={plan.id} className={plan.highlighted ? 'border-indigo-600 border-2' : ''}>
          <CardHeader>
            <CardTitle>{plan.name}</CardTitle>
            <div className="mt-4">
              <span className="text-4xl font-bold">{plan.price}</span>
              {plan.period && <span className="text-gray-600">/{plan.period}</span>}
            </div>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {plan.features.map((feature, idx) => (
                <li key={idx} className="flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-green-500" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
            <Button className="w-full mt-6" variant={plan.highlighted ? 'default' : 'outline'}>
              {plan.cta}
            </Button>
          </CardContent>
        </Card>
      ))}
    </div>
  </div>
</section>
```

**데이터**: `src/features/landing/constants/pricing.ts`

```ts
export const PRICING_PLANS = [
  {
    id: 'free',
    name: 'Free',
    price: '무료',
    period: null,
    features: [
      '3회 무료 체험',
      'Gemini Flash 모델',
      '검사 이력 저장',
    ],
    cta: '무료로 시작하기',
    highlighted: false,
  },
  {
    id: 'pro',
    name: 'Pro',
    price: '9,900원',
    period: '월',
    features: [
      '월 10회 분석',
      'Gemini Pro 모델',
      '검사 이력 무제한 저장',
      '우선 지원',
    ],
    cta: 'Pro 시작하기',
    highlighted: true,
  },
] as const;
```

---

#### 3.2.5 FaqSection

**파일**: `src/features/landing/components/faq-section.tsx`

**구조**:
```tsx
<section id="faq" className="py-20 bg-white">
  <div className="container mx-auto px-6 max-w-3xl">
    <h2 className="text-3xl font-bold text-center mb-12">자주 묻는 질문</h2>

    <Accordion type="single" collapsible className="space-y-4">
      {FAQ_ITEMS.map((item) => (
        <AccordionItem key={item.id} value={item.id}>
          <AccordionTrigger>{item.question}</AccordionTrigger>
          <AccordionContent>{item.answer}</AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  </div>
</section>
```

**데이터**: `src/features/landing/constants/faq.ts`

```ts
export const FAQ_ITEMS = [
  {
    id: 'faq-1',
    question: '무료 체험은 어떻게 사용하나요?',
    answer: '회원가입 후 자동으로 3회의 무료 검사 횟수가 부여됩니다. 신용카드 등록 없이 바로 사용 가능합니다.',
  },
  {
    id: 'faq-2',
    question: 'Pro 요금제는 어떤 혜택이 있나요?',
    answer: '월 10회의 사주 분석을 제공하며, 더 정교한 Gemini Pro 모델을 사용합니다. 또한 검사 이력을 무제한으로 저장할 수 있습니다.',
  },
  {
    id: 'faq-3',
    question: '출생시간을 모르면 어떻게 하나요?',
    answer: '출생시간을 모를 경우 체크박스를 선택하면 대략적인 시간(12:00)으로 분석이 진행됩니다.',
  },
  {
    id: 'faq-4',
    question: '구독은 언제든 취소할 수 있나요?',
    answer: '네, 언제든 구독을 취소할 수 있습니다. 취소 후에도 다음 결제일까지는 Pro 혜택을 계속 이용하실 수 있습니다.',
  },
  {
    id: 'faq-5',
    question: 'AI 분석은 얼마나 정확한가요?',
    answer: 'Google의 Gemini AI를 사용하여 전통 명리학 이론에 근거한 분석을 제공합니다. 다만 AI 특성상 참고용으로 활용해주세요.',
  },
] as const;
```

**shadcn-ui 컴포넌트**:
- `Accordion`, `AccordionItem`, `AccordionTrigger`, `AccordionContent`

---

#### 3.2.6 Footer

**파일**: `src/features/landing/components/footer.tsx`

**구조**:
```tsx
<footer className="bg-gray-900 text-white py-12">
  <div className="container mx-auto px-6">
    <div className="grid md:grid-cols-4 gap-8">
      {/* 좌측: 회사 정보 */}
      <div>
        <h3 className="font-bold text-lg mb-4">Saju맛피아</h3>
        <p className="text-gray-400 text-sm">
          AI 기반 사주 분석 서비스
        </p>
      </div>

      {/* 중앙: 링크 */}
      <div>
        <h4 className="font-semibold mb-4">서비스</h4>
        <ul className="space-y-2 text-sm text-gray-400">
          <li><Link href="#features">기능</Link></li>
          <li><Link href="#pricing">가격</Link></li>
          <li><Link href="#faq">FAQ</Link></li>
        </ul>
      </div>

      <div>
        <h4 className="font-semibold mb-4">법적 고지</h4>
        <ul className="space-y-2 text-sm text-gray-400">
          <li><Link href="/terms">이용약관</Link></li>
          <li><Link href="/privacy">개인정보처리방침</Link></li>
        </ul>
      </div>

      {/* 우측: 연락처 */}
      <div>
        <h4 className="font-semibold mb-4">문의</h4>
        <p className="text-sm text-gray-400">
          이메일: support@sajumafia.com
        </p>
      </div>
    </div>

    <div className="border-t border-gray-800 mt-8 pt-8 text-center text-sm text-gray-400">
      © 2025 Saju맛피아. All rights reserved.
    </div>
  </div>
</footer>
```

---

## 4. 상태 관리 전략

### 4.1 페이지 레벨 상태

**없음** - 랜딩 페이지는 정적 컨텐츠만 표시하므로 복잡한 상태 관리 불필요

### 4.2 로컬 상태 (필요 시)

- **모바일 메뉴 열림/닫힘**: Sheet 컴포넌트 내부에서 관리
- **FAQ 아코디언 열림/닫힘**: shadcn-ui Accordion 컴포넌트 내부에서 관리

### 4.3 전역 상태

**없음** - 랜딩 페이지는 전역 상태 불필요

---

## 5. API 연동

### 5.1 API 호출

**없음** - 랜딩 페이지는 서버 데이터를 요청하지 않음

### 5.2 인증 상태

- 현재 구현된 `src/app/page.tsx`에서는 `useCurrentUser` 훅을 사용하여 로그인 상태를 확인하고 있으나, **랜딩 페이지 재구현 시 제거**
- 로그인 여부와 무관하게 동일한 콘텐츠 표시

---

## 6. UI/UX 요구사항

### 6.1 디자인 시스템

**컬러 팔레트**:
- Primary: Indigo-600 (CTA 버튼, 강조)
- Secondary: Purple-600 (그라데이션)
- Neutral: Gray-50, Gray-100, Gray-900 (배경, 텍스트)
- Accent: Green-500 (체크 아이콘)

**타이포그래피**:
- 헤드라인: `text-4xl md:text-6xl font-bold`
- 섹션 제목: `text-3xl font-bold`
- 본문: `text-base md:text-lg`
- 설명: `text-sm text-gray-600`

**간격**:
- 섹션 간 여백: `py-20` (모바일: `py-12`)
- 컨테이너 패딩: `px-6`
- 카드 간격: `gap-8`

### 6.2 인터랙션

1. **Smooth Scroll**: 헤더 앵커 링크 클릭 시 부드럽게 스크롤
   ```tsx
   // CSS
   html {
     scroll-behavior: smooth;
   }
   ```

2. **Hover 효과**: 버튼, 카드에 미묘한 hover 애니메이션
   ```tsx
   <Button className="transition-transform hover:scale-105">
     시작하기
   </Button>
   ```

3. **Sticky Header**: 스크롤 시 헤더 고정
   ```tsx
   <header className="sticky top-0 z-50">
   ```

### 6.3 접근성 (WCAG 2.1 AA)

- **Semantic HTML**: `<header>`, `<main>`, `<section>`, `<footer>`
- **Alt Text**: 모든 이미지에 의미있는 alt 속성
- **키보드 내비게이션**: Tab 키로 모든 인터랙티브 요소 접근 가능
- **Focus 스타일**: 포커스 시 명확한 아웃라인 표시
- **Color Contrast**: WCAG AA 기준 충족 (4.5:1 이상)

---

## 7. 반응형 디자인

### 7.1 브레이크포인트

Tailwind CSS 기본 브레이크포인트 사용:
- `sm`: 640px
- `md`: 768px
- `lg`: 1024px
- `xl`: 1280px

### 7.2 레이아웃 변경

#### 모바일 (< 768px)
- Header: 햄버거 메뉴 (Sheet)
- Hero Section: 1단 레이아웃 (텍스트 위, 이미지 아래)
- Features: 1단 카드 그리드
- Pricing: 1단 카드 그리드

#### 태블릿/데스크톱 (≥ 768px)
- Header: 수평 네비게이션
- Hero Section: 2단 레이아웃 (텍스트 좌, 이미지 우)
- Features: 3단 카드 그리드
- Pricing: 2단 카드 그리드

### 7.3 반응형 유틸리티

```tsx
// 헤드라인
<h1 className="text-4xl md:text-6xl">

// 그리드
<div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">

// 패딩
<section className="py-12 md:py-20">

// 숨김/표시
<nav className="hidden md:flex">
<Sheet className="md:hidden">
```

---

## 8. 성능 최적화

### 8.1 이미지 최적화

- **플레이스홀더 이미지**: `picsum.photos` 사용 (실제 배포 시 교체)
- **Lazy Loading**: `loading="lazy"` 속성 추가
- **반응형 이미지**: srcset 사용 (선택사항)

```tsx
<img
  src="https://picsum.photos/seed/saju-hero/600/400"
  alt="사주 분석 일러스트레이션"
  loading="lazy"
  className="w-full h-auto"
/>
```

### 8.2 코드 스플리팅

- Next.js가 자동으로 페이지 단위 코드 스플리팅 수행
- 추가 최적화 불필요

### 8.3 폰트 최적화

- Next.js Font Optimization 활용 (선택사항)
- 시스템 폰트 사용으로 로딩 시간 단축 고려

### 8.4 Lighthouse 목표

- **Performance**: 90+ (Mobile), 95+ (Desktop)
- **Accessibility**: 95+
- **Best Practices**: 95+
- **SEO**: 100

---

## 9. 구현 체크리스트

### 9.1 Phase 1: 파일 구조 생성

- [ ] `src/features/landing/components/` 디렉토리 생성
- [ ] `src/features/landing/constants/` 디렉토리 생성
- [ ] 각 컴포넌트 파일 생성 (header, hero-section, features-section, pricing-section, faq-section, footer)
- [ ] 각 상수 파일 생성 (features.ts, pricing.ts, faq.ts)

### 9.2 Phase 2: 상수 데이터 작성

- [ ] `features.ts`: FEATURES 배열 작성
- [ ] `pricing.ts`: PRICING_PLANS 배열 작성
- [ ] `faq.ts`: FAQ_ITEMS 배열 작성

### 9.3 Phase 3: 컴포넌트 구현

- [ ] `Header` 컴포넌트 구현
  - [ ] 로고/서비스명
  - [ ] 네비게이션 메뉴 (Desktop)
  - [ ] CTA 버튼 (로그인, 시작하기)
  - [ ] 햄버거 메뉴 (Mobile)
- [ ] `HeroSection` 컴포넌트 구현
  - [ ] 메인 카피
  - [ ] 서브 카피
  - [ ] CTA 버튼
  - [ ] 히어로 이미지
- [ ] `FeaturesSection` 컴포넌트 구현
  - [ ] 섹션 제목
  - [ ] 3개 카드 그리드
  - [ ] 아이콘 + 제목 + 설명
- [ ] `PricingSection` 컴포넌트 구현
  - [ ] 섹션 제목
  - [ ] Free/Pro 카드
  - [ ] 기능 리스트
  - [ ] CTA 버튼
- [ ] `FaqSection` 컴포넌트 구현
  - [ ] 섹션 제목
  - [ ] Accordion 컴포넌트
  - [ ] 5개 FAQ 아이템
- [ ] `Footer` 컴포넌트 구현
  - [ ] 회사 정보
  - [ ] 링크 섹션
  - [ ] 법적 고지
  - [ ] 연락처
  - [ ] 저작권 표시

### 9.4 Phase 4: 메인 페이지 조립

- [ ] `src/app/page.tsx` 전면 재작성
  - [ ] 기존 SuperNext 내용 제거
  - [ ] 각 섹션 컴포넌트 import 및 배치
  - [ ] `"use client"` 지시어 추가

### 9.5 Phase 5: shadcn-ui 컴포넌트 설치

```bash
npx shadcn@latest add sheet
npx shadcn@latest add accordion
```

**기존 설치 완료**:
- Button, Card, Avatar, Badge 등

### 9.6 Phase 6: 스타일링 및 반응형

- [ ] 각 컴포넌트 Tailwind CSS 클래스 적용
- [ ] 반응형 브레이크포인트 적용 (md:, lg:)
- [ ] Smooth scroll CSS 추가
- [ ] Hover/Focus 스타일 추가

### 9.7 Phase 7: 테스트 및 검증

- [ ] 모바일 뷰포트 테스트 (375px, 390px, 414px)
- [ ] 태블릿 뷰포트 테스트 (768px, 1024px)
- [ ] 데스크톱 뷰포트 테스트 (1280px, 1920px)
- [ ] 키보드 내비게이션 테스트
- [ ] 스크린 리더 테스트
- [ ] Lighthouse 점수 확인

### 9.8 Phase 8: 최종 검토

- [ ] 모든 링크 작동 확인 (/sign-in, /sign-up)
- [ ] CTA 버튼 모두 올바른 경로로 이동 확인
- [ ] 이미지 alt 속성 모두 작성 확인
- [ ] 한글 텍스트 깨짐 여부 확인
- [ ] 콘솔 에러 없음 확인

---

## 10. 참고사항

### 10.1 기존 코드와의 차이점

현재 `src/app/page.tsx`는 **SuperNext 템플릿 소개 페이지**입니다. 이를 **Saju맛피아 랜딩 페이지**로 전면 재작성해야 합니다.

**제거할 내용**:
- SuperNext 관련 모든 텍스트
- Setup Checklist, Environment Guide, Directory Overview, Backend Overview
- 인증 상태 확인 로직 (`useCurrentUser`)

**유지할 내용**:
- 전반적인 레이아웃 구조 (헤더, 섹션, 푸터)
- Tailwind CSS 스타일링 방식
- Client Component 패턴 (`"use client"`)

### 10.2 공통 모듈 의존성

**필요한 공통 모듈**:
- ✅ shadcn-ui 컴포넌트 (Button, Card, Accordion, Sheet 등)
- ✅ Tailwind CSS 설정
- ⚠️ Clerk 연동 (로그인/회원가입 링크 대상)

**불필요한 모듈**:
- ❌ Supabase 연동 (랜딩 페이지는 DB 접근 불필요)
- ❌ React Query (서버 상태 관리 불필요)
- ❌ API 클라이언트 (API 호출 없음)

### 10.3 Clerk 연동 확인

랜딩 페이지 구현 전에 **Clerk 인증 페이지**가 설정되어 있어야 합니다:
- `/sign-in`: Clerk 로그인 페이지
- `/sign-up`: Clerk 회원가입 페이지

현재 코드베이스 확인 결과:
- ✅ `/sign-in/[[...sign-in]]/page.tsx` 존재
- ✅ `/sign-up/[[...sign-up]]/page.tsx` 존재

### 10.4 라우팅 플로우

```
[랜딩 페이지 /]
    ↓
[CTA 클릭: "무료로 시작하기"]
    ↓
[/sign-up] → Clerk 회원가입
    ↓
[회원가입 완료]
    ↓
[/dashboard] → 인증된 사용자 대시보드
```

### 10.5 SEO 최적화 (선택사항)

**메타데이터 추가**:

```tsx
// src/app/page.tsx
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Saju맛피아 - AI 기반 사주 분석',
  description: '생년월일만 입력하면 끝! 실시간 AI 사주 분석 서비스. 무료 체험 3회 제공.',
  keywords: ['사주', '사주분석', 'AI', '명리학', '운세'],
  openGraph: {
    title: 'Saju맛피아 - AI 기반 사주 분석',
    description: '생년월일만 입력하면 끝! 실시간 AI 사주 분석',
    type: 'website',
    locale: 'ko_KR',
  },
};
```

**주의**: Client Component에서는 metadata 내보내기 불가. Server Component로 변경하거나, `<head>`에 직접 추가 필요.

---

## 11. 예상 작업 시간

| Phase | 작업 내용 | 예상 시간 |
|-------|----------|---------|
| Phase 1 | 파일 구조 생성 | 10분 |
| Phase 2 | 상수 데이터 작성 | 20분 |
| Phase 3 | 컴포넌트 구현 | 3시간 |
| Phase 4 | 메인 페이지 조립 | 30분 |
| Phase 5 | shadcn-ui 설치 | 5분 |
| Phase 6 | 스타일링 및 반응형 | 1시간 |
| Phase 7 | 테스트 및 검증 | 30분 |
| Phase 8 | 최종 검토 | 15분 |
| **총계** | | **약 6시간** |

---

## 12. 참고 문서

- [PRD 문서](/Users/choesumin/Desktop/saju-saas/docs/prd.md) - 섹션 3.1.1
- [Userflow 문서](/Users/choesumin/Desktop/saju-saas/docs/userflow.md) - 섹션 2
- [공통 모듈 문서](/Users/choesumin/Desktop/saju-saas/docs/common-modules.md)
- [shadcn-ui 공식 문서](https://ui.shadcn.com/)
- [Tailwind CSS 공식 문서](https://tailwindcss.com/)

---

**문서 작성**: Claude
**검토**: -
**승인**: -
**다음 단계**: 구현 시작
