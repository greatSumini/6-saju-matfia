'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MarkdownViewer } from './markdown-viewer';

type AnalysisResultSectionProps = {
  result: string;
};

export function AnalysisResultSection({ result }: AnalysisResultSectionProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>분석 결과</CardTitle>
      </CardHeader>
      <CardContent>
        <MarkdownViewer content={result} />
      </CardContent>
    </Card>
  );
}
