import { loadTossPayments } from '@tosspayments/tosspayments-sdk';

/**
 * TossPayments SDK 클라이언트 초기화
 * @param customerKey - UUID v4 형식의 고객 식별자
 * @returns payment 객체 (requestBillingAuth 등 메서드 포함)
 */
export async function getTossPaymentsClient(customerKey: string) {
  const clientKey = process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY!;
  const tossPayments = await loadTossPayments(clientKey);

  // customerKey와 함께 payment 객체 생성
  const payment = tossPayments.payment({ customerKey });

  return payment;
}
