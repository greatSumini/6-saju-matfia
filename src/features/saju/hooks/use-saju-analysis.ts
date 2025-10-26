'use client';

import { useCompletion } from '@ai-sdk/react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { apiClient } from '@/lib/remote/api-client';
import type { SajuAnalysisFormData } from '../lib/dto';

export function useSajuAnalysis() {
  const router = useRouter();

  const {
    completion,
    complete,
    isLoading,
    error,
  } = useCompletion({
    api: '/api/saju/new',
    onFinish: async (prompt, completion) => {
      toast.success('사주 분석이 완료되었습니다!');

      // 분석이 완료되면 최신 분석 목록을 조회하여 가장 최근 것을 찾아 이동
      try {
        const response = await apiClient.get('/api/dashboard/analyses?limit=1&offset=0');
        if (response.data?.analyses?.[0]?.id) {
          setTimeout(() => {
            router.push(`/saju/result/${response.data.analyses[0].id}`);
          }, 2000);
        } else {
          setTimeout(() => {
            router.push('/dashboard');
          }, 2000);
        }
      } catch (err) {
        console.error('Failed to fetch latest analysis:', err);
        setTimeout(() => {
          router.push('/dashboard');
        }, 2000);
      }
    },
    onError: (error) => {
      toast.error('사주 분석 중 오류가 발생했습니다.');
      console.error('Analysis error:', error);
    },
  });

  const startAnalysis = async (formData: SajuAnalysisFormData) => {
    const prompt = `이름: ${formData.name}
생년월일: ${formData.birthDate}
출생시간: ${formData.isTimeUnknown ? '알 수 없음' : formData.birthTime}
성별: ${formData.gender === 'male' ? '남성' : '여성'}

위 정보를 바탕으로 상세한 사주 분석을 부탁드립니다.`;

    await complete(prompt, {
      body: {
        name: formData.name,
        birthDate: formData.birthDate,
        birthTime: formData.isTimeUnknown ? null : formData.birthTime,
        isTimeUnknown: formData.isTimeUnknown,
        gender: formData.gender,
      },
    });
  };

  return {
    completion,
    isLoading,
    error,
    startAnalysis,
  };
}
