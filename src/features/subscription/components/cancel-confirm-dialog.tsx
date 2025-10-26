'use client';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

interface CancelConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  isPending?: boolean;
  nextBillingDate?: string;
}

export function CancelConfirmDialog({
  open,
  onOpenChange,
  onConfirm,
  isPending = false,
  nextBillingDate,
}: CancelConfirmDialogProps) {
  const formattedDate = nextBillingDate
    ? new Date(nextBillingDate).toLocaleDateString('ko-KR')
    : '';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>구독을 취소하시겠습니까?</DialogTitle>
          <DialogDescription>
            {formattedDate && (
              <span className="block mt-2">
                구독을 취소하시면 <strong>{formattedDate}</strong>까지 Pro 혜택을 이용하실 수
                있습니다.
              </span>
            )}
            <span className="block mt-2">
              이후 자동으로 Free 플랜으로 전환됩니다.
            </span>
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isPending}>
            돌아가기
          </Button>
          <Button variant="destructive" onClick={onConfirm} disabled={isPending}>
            {isPending ? '처리 중...' : '구독 취소'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
