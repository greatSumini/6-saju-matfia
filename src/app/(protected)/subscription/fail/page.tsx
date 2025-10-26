'use client';

import { useEffect, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { AlertCircle } from 'lucide-react';

function FailPageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    const code = searchParams.get('code') || '';
    const message = searchParams.get('message') || '';
    const reason = searchParams.get('reason') || '';

    setErrorMessage(getErrorMessage(code, message, reason));
  }, [searchParams]);

  function getErrorMessage(code: string, message: string, reason: string): string {
    if (reason === 'missing_params') {
      return '카드 등록 정보가 누락되었습니다. 다시 시도해주세요.';
    }

    switch (code) {
      case 'REJECT_CARD_PAYMENT':
        return '카드사에서 거부되었습니다. 카드 한도 또는 잔액을 확인해주세요.';
      case 'INVALID_CARD_EXPIRATION':
        return '카드 유효기간이 만료되었습니다. 다른 카드를 사용해주세요.';
      case 'INVALID_BILLING_AUTH':
        return '빌링 인증에 실패했습니다. 카드 정보를 확인해주세요.';
      case 'ALREADY_PRO':
        return '이미 Pro 구독 중입니다.';
      case 'USER_NOT_FOUND':
        return '사용자 정보를 찾을 수 없습니다. 다시 로그인해주세요.';
      case 'PAYMENT_FAILED':
        return '결제에 실패했습니다. 다시 시도해주세요.';
      default:
        return message || '카드 등록에 실패했습니다. 다시 시도해주세요.';
    }
  }

  return (
    <div className="container max-w-2xl mx-auto py-8">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-destructive">
            <AlertCircle className="h-6 w-6" />
            카드 등록 실패
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert variant="destructive">
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>

          <div className="flex gap-4">
            <Button
              onClick={() => router.push('/subscription/register')}
              className="flex-1"
            >
              다시 시도하기
            </Button>
            <Button
              variant="outline"
              onClick={() => router.push('/dashboard')}
            >
              나중에 하기
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function FailPage() {
  return (
    <Suspense fallback={
      <div className="container max-w-2xl mx-auto py-8">
        <Card>
          <CardHeader>
            <CardTitle>로딩 중...</CardTitle>
          </CardHeader>
        </Card>
      </div>
    }>
      <FailPageContent />
    </Suspense>
  );
}
