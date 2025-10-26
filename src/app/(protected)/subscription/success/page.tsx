'use client';

import { useEffect, useState, useRef, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useApiClient } from '@/lib/remote/api-client';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';

function SuccessPageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const apiClient = useApiClient();
  const [status, setStatus] = useState<'processing' | 'success' | 'error'>('processing');
  const [errorMessage, setErrorMessage] = useState('');
  const isProcessingRef = useRef(false);

  useEffect(() => {
    async function confirmBilling() {
      // 중복 호출 방지
      if (isProcessingRef.current) {
        console.log('이미 처리 중입니다. 중복 호출 무시.');
        return;
      }

      const authKey = searchParams.get('authKey');
      const customerKey = searchParams.get('customerKey') || sessionStorage.getItem('customerKey');

      if (!authKey || !customerKey) {
        console.error('필수 파라미터 누락');
        setStatus('error');
        setErrorMessage('필수 파라미터가 누락되었습니다.');
        setTimeout(() => {
          router.push('/subscription/fail?reason=missing_params');
        }, 2000);
        return;
      }

      isProcessingRef.current = true;

      try {
        const response = await apiClient.post('/api/subscription/confirm', {
          authKey,
          customerKey,
        });

        if (response.data.success) {
          setStatus('success');
          sessionStorage.removeItem('customerKey');

          setTimeout(() => {
            router.push('/subscription');
          }, 2000);
        }
      } catch (error: any) {
        console.error('빌링키 발급 실패:', error);
        setStatus('error');
        const message = error.response?.data?.error?.message || error.response?.data?.message || '카드 등록에 실패했습니다.';
        setErrorMessage(message);
        setTimeout(() => {
          router.push(`/subscription/fail?message=${encodeURIComponent(message)}`);
        }, 2000);
      } finally {
        isProcessingRef.current = false;
      }
    }

    confirmBilling();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="container max-w-2xl mx-auto py-8">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {status === 'processing' && '카드 등록 처리 중...'}
            {status === 'success' && (
              <>
                <CheckCircle2 className="h-6 w-6 text-green-500" />
                Pro 구독 활성화 완료!
              </>
            )}
            {status === 'error' && (
              <>
                <AlertCircle className="h-6 w-6 text-red-500" />
                처리 실패
              </>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {status === 'processing' && (
            <div className="space-y-4">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-3/4" />
              <p className="text-sm text-muted-foreground">
                빌링키를 발급하고 첫 결제를 진행하고 있습니다. 잠시만 기다려주세요...
              </p>
            </div>
          )}
          {status === 'success' && (
            <p className="text-sm text-muted-foreground">
              이제 월 10회 사주 분석을 이용하실 수 있습니다. 구독 관리 페이지로 이동합니다...
            </p>
          )}
          {status === 'error' && (
            <Alert variant="destructive">
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function SuccessPage() {
  return (
    <Suspense fallback={
      <div className="container max-w-2xl mx-auto py-8">
        <Card>
          <CardHeader>
            <CardTitle>로딩 중...</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-3/4" />
            </div>
          </CardContent>
        </Card>
      </div>
    }>
      <SuccessPageContent />
    </Suspense>
  );
}
