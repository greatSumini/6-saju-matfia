import { z } from 'zod';

// 구독 상태 조회 응답
export const subscriptionStatusResponseSchema = z.object({
  tier: z.enum(['free', 'pro']),
  testCount: z.number(),
  maxTestCount: z.number(),
  subscription: z
    .object({
      status: z.enum(['active', 'cancelled', 'inactive', 'payment_failed']),
      billingKey: z.string(),
      nextBillingDate: z.string(),
      lastBillingDate: z.string().nullable(),
      cardNumber: z.string().nullable(),
      cardCompany: z.string().nullable(),
    })
    .nullable(),
});

export type SubscriptionStatusResponse = z.infer<typeof subscriptionStatusResponseSchema>;

// 구독 취소 응답
export const cancelSubscriptionResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
  nextBillingDate: z.string(),
});

export type CancelSubscriptionResponse = z.infer<typeof cancelSubscriptionResponseSchema>;

// 구독 재개 응답
export const resumeSubscriptionResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
});

export type ResumeSubscriptionResponse = z.infer<typeof resumeSubscriptionResponseSchema>;

// 카드 등록 확인 요청
export const confirmSubscriptionRequestSchema = z.object({
  authKey: z.string(),
  customerKey: z.string(),
});

export type ConfirmSubscriptionRequest = z.infer<typeof confirmSubscriptionRequestSchema>;

// 카드 등록 확인 응답
export const confirmSubscriptionResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
  billingKey: z.string().optional(),
});

export type ConfirmSubscriptionResponse = z.infer<typeof confirmSubscriptionResponseSchema>;

// 빌링키 발급 + 첫 결제 요청 (계획 문서용)
export const ConfirmBillingSchema = z.object({
  authKey: z.string().min(1),
  customerKey: z.string().uuid(),
});

export type ConfirmBillingRequest = z.infer<typeof ConfirmBillingSchema>;

// 빌링키 발급 + 첫 결제 응답 (계획 문서용)
export const ConfirmBillingResponseSchema = z.object({
  success: z.boolean(),
  billingKey: z.string(),
  cardNumber: z.string().optional(),
  cardCompany: z.string().optional(),
  message: z.string(),
});

export type ConfirmBillingResponse = z.infer<typeof ConfirmBillingResponseSchema>;
