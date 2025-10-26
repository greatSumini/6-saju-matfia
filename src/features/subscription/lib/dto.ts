// Backend 스키마 재노출
export {
  subscriptionStatusResponseSchema,
  type SubscriptionStatusResponse,
  cancelSubscriptionResponseSchema,
  type CancelSubscriptionResponse,
  resumeSubscriptionResponseSchema,
  type ResumeSubscriptionResponse,
  confirmSubscriptionRequestSchema,
  type ConfirmSubscriptionRequest,
  confirmSubscriptionResponseSchema,
  type ConfirmSubscriptionResponse,
} from '../backend/schema';

// 프론트엔드 전용 타입 정의
export type SubscriptionTier = 'free' | 'pro';
export type SubscriptionStatus = 'active' | 'cancelled' | 'inactive' | 'payment_failed';

export interface SubscriptionData {
  status: SubscriptionStatus;
  billingKey: string;
  nextBillingDate: string;
  lastBillingDate: string | null;
  cardNumber: string | null;
  cardCompany: string | null;
}
