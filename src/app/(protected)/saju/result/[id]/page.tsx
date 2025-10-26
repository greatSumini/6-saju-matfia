import { notFound } from 'next/navigation';
import { auth } from '@clerk/nextjs/server';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { createServerClient } from '@/backend/supabase/server';
import { SajuService } from '@/features/saju/backend/service';
import { AppLogger } from '@/backend/hono/context';
import { AnalysisInfoCard } from '@/features/saju/components/analysis-info-card';
import { AnalysisResultSection } from '@/features/saju/components/analysis-result-section';

export default async function AnalysisDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const authResult = await auth();
  const userId = authResult.userId;

  if (!userId) {
    notFound();
  }

  const supabase = await createServerClient();
  const logger: AppLogger = {
    info: (message: string, meta?: any) => console.log(message, meta),
    error: (message: string, meta?: any) => console.error(message, meta),
    warn: (message: string, meta?: any) => console.warn(message, meta),
    debug: (message: string, meta?: any) => console.debug(message, meta),
  };

  const sajuService = new SajuService(supabase, logger);
  const analysis = await sajuService.getAnalysisById(id, userId);

  if (!analysis) {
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
