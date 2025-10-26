import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { chargeAutoPayment } from '@/lib/tosspayments/server';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  // 1. Cron 인증 검증
  const cronSecret = request.headers.get('x-cron-secret');

  if (cronSecret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  try {
    // 2. 오늘이 결제일인 활성 구독 조회
    const today = new Date().toISOString().split('T')[0];

    const { data: subscriptions, error } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('status', 'active')
      .lte('next_billing_date', today);

    if (error) {
      throw error;
    }

    const results = [];

    // 3. 각 구독에 대해 결제 처리
    for (const subscription of subscriptions || []) {
      try {
        // 자동결제 API 직접 호출 (서버 유틸리티 사용)
        const orderId = `ORDER_${Date.now()}_${subscription.id.slice(0, 8)}`;

        await chargeAutoPayment(
          subscription.billing_key,
          subscription.customer_key,
          9900,
          orderId,
          'Saju맛피아 Pro 구독'
        );

        // 결제 성공: 다음 결제일 및 검사 횟수 업데이트
        const nextBillingDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

        await supabase
          .from('subscriptions')
          .update({
            last_billing_date: new Date().toISOString(),
            next_billing_date: nextBillingDate.toISOString(),
          })
          .eq('id', subscription.id);

        await supabase
          .from('users')
          .update({ test_count: 10 })
          .eq('id', subscription.user_id);

        results.push({
          subscriptionId: subscription.id,
          success: true,
        });
      } catch (error: any) {
        // 결제 실패: 구독 해지 처리
        await supabase
          .from('subscriptions')
          .update({ status: 'payment_failed' })
          .eq('id', subscription.id);

        await supabase
          .from('users')
          .update({ tier: 'free', test_count: 0 })
          .eq('id', subscription.user_id);

        results.push({
          subscriptionId: subscription.id,
          success: false,
          error: error.message,
        });
      }
    }

    return NextResponse.json({
      success: true,
      processed: results.length,
      results,
    });
  } catch (error: any) {
    console.error('정기 결제 처리 실패:', error);
    return NextResponse.json(
      { error: error.message || '정기 결제 처리에 실패했습니다.' },
      { status: 500 }
    );
  }
}
