export const SUBSCRIPTION_TIERS = {
  FREE: 'free',
  PRO: 'pro',
} as const;

export const SUBSCRIPTION_STATUS = {
  ACTIVE: 'active',
  CANCELLED: 'cancelled',
  INACTIVE: 'inactive',
  PAYMENT_FAILED: 'payment_failed',
} as const;

export const PRICING = {
  PRO_MONTHLY: 9900,
  FREE_MAX_COUNT: 3,
  PRO_MAX_COUNT: 10,
} as const;

export const AI_MODELS = {
  FREE: 'Gemini 2.5 Flash',
  PRO: 'Gemini 2.5 Pro',
} as const;

// 상태별 뱃지 설정
export const STATUS_BADGE_CONFIG = {
  active: {
    label: '활성',
    variant: 'default' as const,
  },
  cancelled: {
    label: '취소 예정',
    variant: 'secondary' as const,
  },
  inactive: {
    label: '해지됨',
    variant: 'outline' as const,
  },
  payment_failed: {
    label: '결제 실패',
    variant: 'destructive' as const,
  },
} as const;
