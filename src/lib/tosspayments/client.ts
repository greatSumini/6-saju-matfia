import { loadTossPayments } from '@tosspayments/tosspayments-sdk';

export async function getTossPaymentsClient() {
  const clientKey = process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY!;
  const tossPayments = await loadTossPayments(clientKey);
  return tossPayments;
}
