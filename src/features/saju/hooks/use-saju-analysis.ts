'use client';

import { useCompletion } from '@ai-sdk/react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { apiClient } from '@/lib/remote/api-client';
import type { SajuAnalysisFormData } from '../lib/dto';
import { useState } from 'react';

export function useSajuAnalysis() {
  const router = useRouter();
  const [formData, setFormData] = useState<SajuAnalysisFormData | null>(null);

  const {
    completion,
    complete,
    isLoading,
    error,
  } = useCompletion({
    api: '/api/saju/stream',
    onFinish: async (prompt, completionText) => {
      
    },
    onError: (error) => {
      toast.error('사주 분석 중 오류가 발생했습니다.');
      console.error('Analysis error:', error);
    },
  });

  const startAnalysis = async (data: SajuAnalysisFormData) => {
    setFormData(data);

    const prompt = `이름: ${data.name}
생년월일: ${data.birthDate}
출생시간: ${data.isTimeUnknown ? '알 수 없음' : data.birthTime}
성별: ${data.gender === 'male' ? '남성' : '여성'}

위 정보를 바탕으로 상세한 사주 분석을 부탁드립니다.`;

    const completionText =  await complete(prompt);

    if (!formData || !completionText) {
        toast.error('분석 결과를 저장할 수 없습니다.');
        return;
      }

      try {
        // 분석 결과 저장 API 호출
        const response = await apiClient.post('/api/saju/save', {
          name: formData.name,
          birthDate: formData.birthDate,
          birthTime: formData.isTimeUnknown ? null : formData.birthTime,
          isTimeUnknown: formData.isTimeUnknown,
          gender: formData.gender,
          result: completionText,
        });

        const analysisId = response.data?.analysisId;

        if (analysisId) {
          toast.success('사주 분석이 완료되었습니다!');
          setTimeout(() => {
            router.push(`/saju/result/${analysisId}`);
          }, 2000);
        } else {
          toast.success('사주 분석이 완료되었습니다!');
          setTimeout(() => {
            router.push('/dashboard');
          }, 2000);
        }
      } catch (err) {
        console.error('Failed to save analysis:', err);
        toast.error('분석 결과 저장에 실패했습니다.');
        setTimeout(() => {
          router.push('/dashboard');
        }, 2000);
      }
  };

  return {
    completion,
    isLoading,
    error,
    startAnalysis,
  };
}
