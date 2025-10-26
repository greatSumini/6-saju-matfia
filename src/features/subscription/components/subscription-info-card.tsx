'use client';

import { useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { AlertCircle, Loader2 } from 'lucide-react';
import { useSubscriptionStatus } from '../hooks/use-subscription-status';
import { useCancelSubscription } from '../hooks/use-cancel-subscription';
import { useResumeSubscription } from '../hooks/use-resume-subscription';
import { SubscriptionActionButtons } from './subscription-action-buttons';
import { CancelConfirmDialog } from './cancel-confirm-dialog';
import { ResumeConfirmDialog } from './resume-confirm-dialog';
import { UpgradeConfirmDialog } from './upgrade-confirm-dialog';
import { STATUS_BADGE_CONFIG, AI_MODELS } from '../constants/subscription';

export function SubscriptionInfoCard() {
  const { data: subscription, isLoading, isError, error } = useSubscriptionStatus();
  const cancelMutation = useCancelSubscription();
  const resumeMutation = useResumeSubscription();

  const [isCancelDialogOpen, setIsCancelDialogOpen] = useState(false);
  const [isResumeDialogOpen, setIsResumeDialogOpen] = useState(false);
  const [isUpgradeDialogOpen, setIsUpgradeDialogOpen] = useState(false);

  const handleCancelConfirm = async () => {
    try {
      await cancelMutation.mutateAsync();
      setIsCancelDialogOpen(false);
      // 성공 알림은 mutation의 onSuccess에서 처리
      alert('구독이 취소되었습니다.');
    } catch (error: any) {
      const message = error.response?.data?.message || '구독 취소에 실패했습니다.';
      alert(message);
    }
  };

  const handleResumeConfirm = async () => {
    try {
      await resumeMutation.mutateAsync();
      setIsResumeDialogOpen(false);
      alert('구독이 재개되었습니다.');
    } catch (error: any) {
      const message = error.response?.data?.message || '구독 재개에 실패했습니다.';
      alert(message);
    }
  };

  if (isLoading) {
    return (
      <Card className="animate-pulse">
        <CardHeader>
          <CardTitle>구독 정보 로딩 중...</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (isError) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>
          구독 정보를 불러오는 중 오류가 발생했습니다.
          {error && <span className="block mt-1">{(error as any).message}</span>}
        </AlertDescription>
      </Alert>
    );
  }

  if (!subscription) {
    return null;
  }

  const { tier, testCount, maxTestCount, subscription: subData } = subscription;

  // 상태 뱃지 결정
  let statusBadge = null;
  if (tier === 'pro' && subData) {
    const badgeConfig = STATUS_BADGE_CONFIG[subData.status];
    statusBadge = <Badge variant={badgeConfig.variant}>{badgeConfig.label}</Badge>;
  }

  // 해지됨 상태 알림
  const showInactiveAlert = tier === 'free' && subData?.status === 'inactive';

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>현재 구독 정보</span>
            {statusBadge}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {showInactiveAlert && (
            <Alert variant="destructive" className="mb-4">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                결제 실패로 구독이 해지되었습니다. 다시 구독하시려면 카드를 등록해주세요.
              </AlertDescription>
            </Alert>
          )}

          <div className="space-y-4">
            <div>
              <p className="text-sm text-gray-600">요금제</p>
              <p className="text-lg font-semibold">
                {tier === 'free' ? 'Free' : 'Pro'}
                {tier === 'pro' && subData?.status === 'cancelled' && ' (취소 예정)'}
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-600">잔여 검사 횟수</p>
              <p className="text-lg font-semibold">
                {testCount}/{maxTestCount}회 남음
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-600">사용 중인 AI 모델</p>
              <p className="text-lg">{tier === 'free' ? AI_MODELS.FREE : AI_MODELS.PRO}</p>
            </div>

            {tier === 'pro' && subData && (
              <>
                <div>
                  <p className="text-sm text-gray-600">
                    {subData.status === 'cancelled' ? '이용 가능 기간' : '다음 결제일'}
                  </p>
                  <p className="text-lg">
                    {new Date(subData.nextBillingDate).toLocaleDateString('ko-KR')}
                    {subData.status === 'cancelled' && '까지'}
                  </p>
                </div>

                {subData.cardNumber && (
                  <div>
                    <p className="text-sm text-gray-600">등록된 카드</p>
                    <p className="text-lg">
                      {subData.cardCompany} ({subData.cardNumber})
                    </p>
                  </div>
                )}
              </>
            )}

            <SubscriptionActionButtons
              tier={tier}
              status={subData?.status}
              onUpgrade={() => setIsUpgradeDialogOpen(true)}
              onCancel={() => setIsCancelDialogOpen(true)}
              onResume={() => setIsResumeDialogOpen(true)}
              isLoading={cancelMutation.isPending || resumeMutation.isPending}
            />
          </div>
        </CardContent>
      </Card>

      {/* Dialogs */}
      <UpgradeConfirmDialog open={isUpgradeDialogOpen} onOpenChange={setIsUpgradeDialogOpen} />

      <CancelConfirmDialog
        open={isCancelDialogOpen}
        onOpenChange={setIsCancelDialogOpen}
        onConfirm={handleCancelConfirm}
        isPending={cancelMutation.isPending}
        nextBillingDate={subData?.nextBillingDate}
      />

      <ResumeConfirmDialog
        open={isResumeDialogOpen}
        onOpenChange={setIsResumeDialogOpen}
        onConfirm={handleResumeConfirm}
        isPending={resumeMutation.isPending}
      />
    </>
  );
}
