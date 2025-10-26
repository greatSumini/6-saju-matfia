'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { loadTossPayments } from '@tosspayments/tosspayments-sdk';
import { v4 as uuidv4 } from 'uuid';
import { useUser } from '@clerk/nextjs';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { InfoIcon } from 'lucide-react';

export default function RegisterCardPage() {
  const router = useRouter();
  const { user } = useUser();
  const [payment, setPayment] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [customerKey] = useState(() => uuidv4());

  const clientKey = process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY!;

  useEffect(() => {
    async function initPayment() {
      try {
        const tossPayments = await loadTossPayments(clientKey);
        const payment = tossPayments.payment({ customerKey });
        setPayment(payment);
      } catch (error) {
        console.error('SDK 초기화 실패:', error);
      }
    }
    initPayment();
  }, [clientKey, customerKey]);

  async function requestBillingAuth() {
    if (!payment || !user) return;

    setLoading(true);
    try {
      sessionStorage.setItem('customerKey', customerKey);

      await payment.requestBillingAuth({
        method: 'CARD',
        successUrl: `${window.location.origin}/subscription/success?customerKey=${customerKey}`,
        failUrl: `${window.location.origin}/subscription/fail`,
        customerEmail: user.emailAddresses[0]?.emailAddress || '',
        customerName: user.fullName || user.firstName || '사용자',
      });
    } catch (error: any) {
      if (error.code === 'USER_CANCEL') {
        console.log('사용자가 취소했습니다.');
      } else {
        console.error('카드 등록 실패:', error);
        router.push(`/subscription/fail?code=${error.code}&message=${error.message}`);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="container max-w-2xl mx-auto py-8">
      <Card>
        <CardHeader>
          <CardTitle>결제 카드 등록</CardTitle>
          <CardDescription>
            Pro 구독을 위한 카드를 등록합니다. 카드 등록 즉시 결제됩니다.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert>
            <InfoIcon className="h-4 w-4" />
            <AlertDescription>
              <ul className="list-disc list-inside space-y-1 text-sm">
                <li>첫 결제 카드 등록 즉시 <strong>9,900원</strong>이 결제됩니다.</li>
                <li>카드 등록 후 매월 자동으로 결제됩니다.</li>
                <li>언제든지 구독을 취소할 수 있습니다.</li>
              </ul>
            </AlertDescription>
          </Alert>

          <div className="flex gap-4">
            <Button
              onClick={requestBillingAuth}
              disabled={!payment || loading}
              className="flex-1"
            >
              {loading ? '처리 중...' : '카드 등록하기'}
            </Button>
            <Button
              variant="outline"
              onClick={() => router.push('/subscription')}
              disabled={loading}
            >
              취소
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
