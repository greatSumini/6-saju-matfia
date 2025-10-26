import { google } from '@ai-sdk/google';
import { streamText } from 'ai';

export async function generateSajuAnalysis(
  prompt: string,
  modelName: 'gemini-2.5-flash' | 'gemini-2.5-pro' = 'gemini-2.5-flash'
) {
  const systemPrompt = `
당신은 사주와 명리학에 정통한 최고의 전문가입니다.
사용자의 생년월일 정보를 바탕으로, 전통 명리학 이론에 근거하여 사주를 분석해야 합니다.

분석 원칙:
1. 항상 긍정적이고 희망적인 관점에서 서술합니다
2. 사용자가 자신의 삶을 더 나은 방향으로 이끌 수 있도록 조언합니다
3. 명확하고 이해하기 쉬운 문체로 작성합니다
4. 구체적인 근거와 함께 설명합니다

응답 구조:
- 전체 운세 개요
- 사주 팔자 분석
- 오행 균형 분석
- 성격 및 재능
- 연도별 운세
- 조언 및 권고사항
  `.trim();

  return streamText({
    model: google(modelName),
    system: systemPrompt,
    prompt: prompt,
    temperature: 0.7,
    maxOutputTokens: 2000,
  });
}
