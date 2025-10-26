'use client';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface StreamingDialogProps {
  isOpen: boolean;
  completion: string;
  isLoading: boolean;
}

export function StreamingDialog({ isOpen, completion, isLoading }: StreamingDialogProps) {
  return (
    <Dialog open={isOpen}>
      <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>사주 분석 중</DialogTitle>
          <DialogDescription>
            AI가 생년월일 정보를 바탕으로 사주를 분석하고 있습니다.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-6 space-y-4">
          <div className="prose max-w-none">
            {completion.split('\n').map((paragraph, idx) => (
              paragraph.trim() && (
                <p key={idx} className="mb-3 text-gray-800 leading-relaxed">
                  {paragraph}
                </p>
              )
            ))}
          </div>

          {isLoading && (
            <div className="flex items-center justify-center gap-2 text-gray-500">
              <div className="flex items-center">
                <span className="inline-block w-2 h-2 bg-blue-500 rounded-full mr-1 animate-bounce"></span>
                <span className="inline-block w-2 h-2 bg-blue-500 rounded-full mr-1 animate-bounce" style={{ animationDelay: '0.1s' }}></span>
                <span className="inline-block w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></span>
              </div>
              <span className="text-sm">분석 중입니다...</span>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
