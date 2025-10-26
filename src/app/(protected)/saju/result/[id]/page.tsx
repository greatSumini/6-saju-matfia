'use client';

import { use } from 'react';
import { notFound, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { AnalysisInfoCard } from '@/features/saju/components/analysis-info-card';
import { AnalysisResultSection } from '@/features/saju/components/analysis-result-section';
import { useAnalysisDetail } from '@/features/saju/hooks/use-analysis-detail';
import { Loader2 } from 'lucide-react';

export default function AnalysisDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { data: analysis, isLoading, error } = useAnalysisDetail(id);

  if (isLoading) {
    return (
      <div className="container mx-auto max-w-4xl py-8 flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground">분석 결과를 불러오는 중...</p>
        </div>
      </div>
    );
  }

  if (error || !analysis) {
    notFound();
  }

  return (
    <div className="container mx-auto max-w-4xl py-8 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">{analysis.name}님의 사주 분석 결과</h1>
        <p className="text-muted-foreground mt-2">
          생년월일: {new Date(analysis.birthDate).toLocaleDateString('ko-KR')}
        </p>
      </div>

      <AnalysisInfoCard analysis={analysis} />
      <AnalysisResultSection result={analysis.result} />

      <div className="flex justify-center">
        <Button asChild variant="outline">
          <Link href="/dashboard">목록으로 돌아가기</Link>
        </Button>
      </div>
    </div>
  );
}
