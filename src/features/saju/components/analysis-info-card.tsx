'use client';

import { format } from 'date-fns';
import { ko } from 'date-fns/locale';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

type AnalysisInfoCardProps = {
  analysis: {
    name: string;
    birthDate: string;
    birthTime: string | null;
    isTimeUnknown: boolean;
    gender: 'male' | 'female';
    createdAt: string;
    model: 'gemini-2.5-flash' | 'gemini-2.5-pro';
  };
};

export function AnalysisInfoCard({ analysis }: AnalysisInfoCardProps) {
  const formattedDate = format(new Date(analysis.createdAt), 'PPP p', { locale: ko });
  const modelName = analysis.model === 'gemini-2.5-flash'
    ? 'Gemini 2.5 Flash'
    : 'Gemini 2.5 Pro';

  return (
    <Card>
      <CardHeader>
        <CardTitle>검사 정보</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-2">
        <div>
          <p className="text-sm text-muted-foreground">이름</p>
          <p className="font-medium">{analysis.name}</p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">성별</p>
          <p className="font-medium">{analysis.gender === 'male' ? '남성' : '여성'}</p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">생년월일</p>
          <p className="font-medium">
            {new Date(analysis.birthDate).toLocaleDateString('ko-KR')}
          </p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">출생시간</p>
          <p className="font-medium">
            {analysis.isTimeUnknown
              ? '모름'
              : analysis.birthTime || '-'}
          </p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">검사 일시</p>
          <p className="font-medium">{formattedDate}</p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">사용 모델</p>
          <Badge variant="secondary">{modelName}</Badge>
        </div>
      </CardContent>
    </Card>
  );
}
