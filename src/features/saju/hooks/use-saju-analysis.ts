'use client';

import { useCompletion } from '@ai-sdk/react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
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
    onFinish: (prompt, completion) => {
      toast.success('사주 분석이 완료되었습니다!');

      setTimeout(() => {
        router.push('/dashboard');
      }, 3000);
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
성별: ${formData.gender === 'male' ? '남성' : '여성'}`;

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
