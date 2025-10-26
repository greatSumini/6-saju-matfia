'use client';

import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { FileQuestion } from 'lucide-react';

export function EmptyState() {
  const router = useRouter();

  return (
    <div className="flex flex-col items-center justify-center py-16 px-4">
      <FileQuestion className="h-24 w-24 text-gray-300 mb-6" />
      <h3 className="text-xl font-semibold text-gray-900 mb-2">
        아직 검사 내역이 없습니다
      </h3>
      <p className="text-gray-600 mb-6 text-center">
        첫 사주 분석을 시작해보세요
      </p>
      <Button onClick={() => router.push('/saju/new')}>
        새 검사 시작하기
      </Button>
    </div>
  );
}
