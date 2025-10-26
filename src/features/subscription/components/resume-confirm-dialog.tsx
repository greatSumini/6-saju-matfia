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

interface ResumeConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  isPending?: boolean;
}

export function ResumeConfirmDialog({
  open,
  onOpenChange,
  onConfirm,
  isPending = false,
}: ResumeConfirmDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>구독을 재개하시겠습니까?</DialogTitle>
          <DialogDescription>
            <span className="block mt-2">
              구독을 재개하시면 다음 결제일부터 정상적으로 결제가 진행됩니다.
            </span>
            <span className="block mt-2">
              월 9,900원으로 Pro 혜택을 계속 이용하실 수 있습니다.
            </span>
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isPending}>
            취소
          </Button>
          <Button onClick={onConfirm} disabled={isPending}>
            {isPending ? '처리 중...' : '구독 재개'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
