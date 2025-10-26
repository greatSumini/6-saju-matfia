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
