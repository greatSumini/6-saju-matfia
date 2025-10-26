'use client';

import { useState, useEffect } from 'react';
import { SajuAnalysisForm } from '@/features/saju/components/saju-analysis-form';
import { StreamingDialog } from '@/features/saju/components/streaming-dialog';
import { RemainingCreditsBadge } from '@/features/saju/components/remaining-credits-badge';
import { useSajuAnalysis } from '@/features/saju/hooks/use-saju-analysis';
import { useRemainingCredits } from '@/features/saju/hooks/use-remaining-credits';
import type { SajuAnalysisFormData } from '@/features/saju/lib/dto';
import { saveFormData } from '@/features/saju/lib/form-storage';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { AlertCircle } from 'lucide-react';

export default function NewSajuAnalysisPage() {
  const { completion, isLoading, error, startAnalysis } = useSajuAnalysis();
  const { data: subscriptionData } = useRemainingCredits();
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  useEffect(() => {
    if (isLoading || completion) {
      setIsDialogOpen(true);
    }
  }, [isLoading, completion]);

  const handleSubmit = async (formData: SajuAnalysisFormData) => {
    // localStorage에 폼 데이터 저장
    saveFormData(formData);

    setIsDialogOpen(true);
    await startAnalysis(formData);
  };

  const hasNoCredits = subscriptionData && subscriptionData.testCount === 0;

  return (
    <div className="container mx-auto max-w-4xl p-6">
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-3xl font-bold">새로운 사주 검사</h1>
            <p className="text-gray-600 mt-2">
              생년월일 정보를 입력하여 AI 기반 사주 분석을 받아보세요.
            </p>
          </div>
          {subscriptionData && (
            <RemainingCreditsBadge
              count={subscriptionData.testCount}
              maxCount={subscriptionData.maxTestCount}
              tier={subscriptionData.tier}
            />
          )}
        </div>
      </div>

      {hasNoCredits && (
        <Alert variant="destructive" className="mb-6">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>검사 횟수가 부족합니다</AlertTitle>
          <AlertDescription>
            <p>잔여 검사 횟수가 부족합니다. Pro로 업그레이드하시겠습니까?</p>
            <div className="mt-4">
              <a
                href="/subscription"
                className="inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2"
              >
                Pro로 업그레이드
              </a>
            </div>
          </AlertDescription>
        </Alert>
      )}

      <div className="bg-white rounded-lg shadow-lg p-6 border border-gray-200">
        <SajuAnalysisForm
          onSubmit={handleSubmit}
          isLoading={isLoading || hasNoCredits}
        />
      </div>

      {error && (
        <Alert variant="destructive" className="mt-6">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>오류가 발생했습니다</AlertTitle>
          <AlertDescription>
            {error.message || '사주 분석 중 오류가 발생했습니다.'}
          </AlertDescription>
        </Alert>
      )}

      <StreamingDialog
        isOpen={isDialogOpen}
        completion={completion}
        isLoading={isLoading}
      />
    </div>
  );
}
