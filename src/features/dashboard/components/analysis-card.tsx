'use client';

import { useRouter } from 'next/navigation';
import { formatDistanceToNow } from 'date-fns';
import { ko } from 'date-fns/locale';
import { Card, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { AnalysisItem } from '../lib/dto';

interface AnalysisCardProps {
  analysis: AnalysisItem;
}

export function AnalysisCard({ analysis }: AnalysisCardProps) {
  const router = useRouter();

  const handleClick = () => {
    router.push(`/saju/result/${analysis.id}`);
  };

  const relativeTime = formatDistanceToNow(new Date(analysis.createdAt), {
    addSuffix: true,
    locale: ko,
  });

  const modelBadgeVariant = analysis.model === 'gemini-2.5-pro' ? 'default' : 'secondary';
  const modelLabel = analysis.model === 'gemini-2.5-pro' ? 'Pro' : 'Free';

  return (
    <Card
      className="cursor-pointer transition-all duration-200 hover:shadow-lg hover:border-slate-300"
      onClick={handleClick}
    >
      <CardHeader>
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <CardTitle className="text-lg font-semibold">{analysis.name}</CardTitle>
            <CardDescription className="mt-1 text-sm text-gray-600">
              {analysis.birthDate}
              {analysis.birthTime && ` ${analysis.birthTime}`}
            </CardDescription>
            <CardDescription className="mt-1 text-sm text-gray-600">
              성별: {analysis.gender === 'male' ? '남성' : '여성'}
            </CardDescription>
          </div>
          <Badge variant={modelBadgeVariant}>{modelLabel}</Badge>
        </div>
        <CardDescription className="text-xs text-gray-500 mt-2">
          {relativeTime}
        </CardDescription>
      </CardHeader>
    </Card>
  );
}
