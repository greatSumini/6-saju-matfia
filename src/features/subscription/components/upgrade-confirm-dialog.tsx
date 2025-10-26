'use client';

import { useRouter } from 'next/navigation';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

interface UpgradeConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function UpgradeConfirmDialog({ open, onOpenChange }: UpgradeConfirmDialogProps) {
  const router = useRouter();

  const handleConfirm = () => {
    onOpenChange(false);
    router.push('/subscription/register');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Pro 플랜으로 업그레이드</DialogTitle>
          <DialogDescription>
            <span className="block mt-2">
              <strong>월 9,900원</strong>으로 다음 혜택을 이용하실 수 있습니다:
            </span>
            <ul className="list-disc list-inside mt-2 space-y-1">
              <li>월 10회 사주 분석</li>
              <li>Gemini 2.5 Pro 모델 사용</li>
              <li>더 정확하고 상세한 분석 결과</li>
            </ul>
            <span className="block mt-4 text-sm">
              첫 결제는 카드 등록 즉시 진행됩니다.
            </span>
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            취소
          </Button>
          <Button onClick={handleConfirm}>카드 등록하기</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
