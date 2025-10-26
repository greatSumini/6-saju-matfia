import { auth } from '@clerk/nextjs/server';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { streamText } from 'ai';
import { createClient } from '@supabase/supabase-js';

export const runtime = 'edge';

export async function POST(req: Request) {
  try {
    // 1. Clerk 인증 확인
    const { userId } = await auth();
    if (!userId) {
      return new Response('Unauthorized', { status: 401 });
    }

    // 2. 요청 본문 파싱
    const { prompt }: { prompt: string } = await req.json();
    if (!prompt) {
      return Response.json(
        { error: 'prompt가 필요합니다.' },
        { status: 400 }
      );
    }

    // 3. Supabase 클라이언트 생성
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    // 4. 사용자 정보 조회
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id, tier, test_count')
      .eq('clerk_id', userId)
      .single();

    if (userError || !user) {
      return Response.json(
        { error: '사용자를 찾을 수 없습니다.' },
        { status: 404 }
      );
    }

    // 5. 크레딧 확인
    if (user.test_count === 0) {
      return Response.json(
        { error: '잔여 검사 횟수가 부족합니다.' },
        { status: 403 }
      );
    }

    // 6. 모델 선택
    const modelName = user.tier === 'pro'
      ? 'gemini-2.5-pro'
      : 'gemini-2.5-flash';

    // 7. 시스템 프롬프트
    const systemPrompt = `당신은 사주와 명리학에 정통한 최고의 전문가입니다.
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
- 조언 및 권고사항`;

    // 8. Google Generative AI 초기화
    const google = createGoogleGenerativeAI({
      apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY!,
    });

    // 9. 스트리밍 시작
    console.log('[Stream] Starting AI streaming', { userId, modelName });

    const result = streamText({
      model: google(modelName),
      system: systemPrompt,
      prompt,
      temperature: 0.7,
      onError: (error) => {
        console.error('[Stream] AI Error:', error);
      }
    });

    return result.toUIMessageStreamResponse();

  } catch (error) {
    console.error('[Stream] Error:', error);
    return Response.json(
      { error: '사주 분석 스트리밍 중 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}
