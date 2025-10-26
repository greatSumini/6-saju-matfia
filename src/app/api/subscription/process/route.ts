import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { chargeAutoPayment } from '@/lib/tosspayments/server';

export async function POST(request: NextRequest) {
  const cronSecret = request.headers.get('x-cron-secret');

  if (cronSecret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const today = new Date().toISOString().split('T')[0];

  const { data: subscriptions } = await supabase
    .from('subscriptions')
    .select('*')
    .eq('status', 'active')
    .lte('next_billing_date', today);

  const results = [];

  for (const subscription of subscriptions || []) {
    try {
      await chargeAutoPayment(
        subscription.billing_key,
        subscription.customer_key,
        9900,
        `ORDER_${Date.now()}_${subscription.id}`,
        'Saju맛피아 Pro 구독'
      );

      await supabase
        .from('subscriptions')
        .update({
          last_billing_date: new Date().toISOString(),
          next_billing_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        })
        .eq('id', subscription.id);

      await supabase
        .from('users')
        .update({ test_count: 10 })
        .eq('id', subscription.user_id);

      results.push({ subscriptionId: subscription.id, success: true });
    } catch (error: any) {
      await supabase
        .from('subscriptions')
        .update({ status: 'payment_failed' })
        .eq('id', subscription.id);

      await supabase
        .from('users')
        .update({ tier: 'free', test_count: 0 })
        .eq('id', subscription.user_id);

      results.push({ subscriptionId: subscription.id, success: false, error: error.message });
    }
  }

  return NextResponse.json({ success: true, processed: results.length, results });
}
