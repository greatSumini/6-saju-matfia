import { SupabaseClient } from '@supabase/supabase-js';
import { success, failure } from '@/backend/http/response';
import { ErrorCodes } from './error';
import type { AppLogger } from '@/backend/hono/context';
import { issueBillingKey, chargeAutoPayment } from '@/lib/tosspayments/server';
import { v4 as uuidv4 } from 'uuid';
import type {
  SubscriptionStatusResponse,
  CancelSubscriptionResponse,
  ResumeSubscriptionResponse,
  ConfirmSubscriptionResponse,
} from './schema';

/**
 * 구독 상태 조회
 */
export async function getSubscriptionStatus(supabase: SupabaseClient, clerkId: string) {
  // 1. 사용자 조회
  const { data: user, error: userError } = await supabase
    .from('users')
    .select('id, tier, test_count')
    .eq('clerk_id', clerkId)
    .single();

  if (userError || !user) {
    return failure(404, ErrorCodes.USER_NOT_FOUND, '사용자를 찾을 수 없습니다.');
  }

  // 2. 구독 정보 조회 (Pro인 경우)
  let subscription = null;
  if (user.tier === 'pro') {
    const { data: subData } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('user_id', user.id)
      .single();

    if (subData) {
      subscription = {
        status: subData.status,
        billingKey: subData.billing_key,
        nextBillingDate: subData.next_billing_date,
        lastBillingDate: subData.last_billing_date,
        cardNumber: subData.card_number,
        cardCompany: subData.card_company,
      };
    }
  }

  const response: SubscriptionStatusResponse = {
    tier: user.tier,
    testCount: user.test_count,
    maxTestCount: user.tier === 'free' ? 3 : 10,
    subscription,
  };

  return success(response);
}

/**
 * 구독 취소
 */
export async function cancelSubscription(supabase: SupabaseClient, clerkId: string) {
  // 1. 사용자 조회
  const { data: user, error: userError } = await supabase
    .from('users')
    .select('id')
    .eq('clerk_id', clerkId)
    .single();

  if (userError || !user) {
    return failure(404, ErrorCodes.USER_NOT_FOUND, '사용자를 찾을 수 없습니다.');
  }

  // 2. 활성 구독 조회
  const { data: subscription, error: subError } = await supabase
    .from('subscriptions')
    .select('*')
    .eq('user_id', user.id)
    .eq('status', 'active')
    .single();

  if (subError || !subscription) {
    return failure(404, ErrorCodes.NO_ACTIVE_SUBSCRIPTION, '활성 구독이 없습니다.');
  }

  // 3. 구독 상태를 'cancelled'로 변경
  const { error: updateError } = await supabase
    .from('subscriptions')
    .update({ status: 'cancelled', updated_at: new Date().toISOString() })
    .eq('id', subscription.id);

  if (updateError) {
    return failure(500, ErrorCodes.UPDATE_FAILED, '구독 취소에 실패했습니다.');
  }

  const nextBillingDate = new Date(subscription.next_billing_date).toLocaleDateString('ko-KR');

  const response: CancelSubscriptionResponse = {
    success: true,
    message: `구독이 취소되었습니다. ${nextBillingDate}까지 이용 가능합니다.`,
    nextBillingDate: subscription.next_billing_date,
  };

  return success(response);
}

/**
 * 구독 재개
 */
export async function resumeSubscription(supabase: SupabaseClient, clerkId: string) {
  // 1. 사용자 조회
  const { data: user, error: userError } = await supabase
    .from('users')
    .select('id')
    .eq('clerk_id', clerkId)
    .single();

  if (userError || !user) {
    return failure(404, ErrorCodes.USER_NOT_FOUND, '사용자를 찾을 수 없습니다.');
  }

  // 2. 취소 예정 구독 조회
  const { data: subscription, error: subError } = await supabase
    .from('subscriptions')
    .select('*')
    .eq('user_id', user.id)
    .eq('status', 'cancelled')
    .single();

  if (subError || !subscription) {
    return failure(404, ErrorCodes.NO_CANCELLED_SUBSCRIPTION, '취소 예정 구독이 없습니다.');
  }

  // 3. 다음 결제일 검증
  const nextBillingDate = new Date(subscription.next_billing_date);
  if (nextBillingDate < new Date()) {
    return failure(
      400,
      ErrorCodes.SUBSCRIPTION_EXPIRED,
      '구독 기간이 만료되었습니다. 카드를 다시 등록해주세요.'
    );
  }

  // 4. 구독 상태를 'active'로 변경
  const { error: updateError } = await supabase
    .from('subscriptions')
    .update({ status: 'active', updated_at: new Date().toISOString() })
    .eq('id', subscription.id);

  if (updateError) {
    return failure(500, ErrorCodes.UPDATE_FAILED, '구독 재개에 실패했습니다.');
  }

  const response: ResumeSubscriptionResponse = {
    success: true,
    message: '구독이 재개되었습니다.',
  };

  return success(response);
}

/**
 * 빌링키 발급 및 첫 결제
 */
export async function confirmSubscription(
  supabase: SupabaseClient,
  clerkId: string,
  authKey: string,
  customerKey: string,
  config: { tosspayments: { secretKey: string } }
) {
  // 1. 사용자 조회
  const { data: user, error: userError } = await supabase
    .from('users')
    .select('id, tier, email')
    .eq('clerk_id', clerkId)
    .single();

  if (userError || !user) {
    return failure(404, ErrorCodes.USER_NOT_FOUND, '사용자를 찾을 수 없습니다.');
  }

  // 2. 이미 구독 중인지 확인
  if (user.tier === 'pro') {
    const { data: existingSub } = await supabase
      .from('subscriptions')
      .select('status')
      .eq('user_id', user.id)
      .single();

    if (existingSub && existingSub.status === 'active') {
      return failure(400, ErrorCodes.ALREADY_SUBSCRIBED, '이미 Pro 구독 중입니다.');
    }
  }

  // 3. 빌링키 발급
  const encodedKey = Buffer.from(`${config.tosspayments.secretKey}:`).toString('base64');

  const billingKeyResponse = await fetch('https://api.tosspayments.com/v1/billing/authorizations/issue', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${encodedKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      authKey,
      customerKey,
    }),
  });

  if (!billingKeyResponse.ok) {
    const error = await billingKeyResponse.json();
    return failure(
      500,
      ErrorCodes.BILLING_KEY_ISSUE_FAILED,
      error.message || '빌링키 발급에 실패했습니다.'
    );
  }

  const billingData = await billingKeyResponse.json();
  const billingKey = billingData.billingKey;

  // 4. 첫 결제 시도
  const orderId = `ORDER_${Date.now()}_${user.id.slice(0, 8)}`;

  const paymentResponse = await fetch(`https://api.tosspayments.com/v1/billing/${billingKey}`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${encodedKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      customerKey,
      amount: 9900,
      orderId,
      orderName: 'Saju맛피아 Pro 구독',
      customerEmail: user.email,
      customerName: '사용자',
    }),
  });

  if (!paymentResponse.ok) {
    const error = await paymentResponse.json();

    // 결제 실패 시 빌링키 삭제
    await fetch(`https://api.tosspayments.com/v1/billing/authorizations/${billingKey}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Basic ${encodedKey}`,
      },
    });

    return failure(400, ErrorCodes.PAYMENT_FAILED, error.message || '첫 결제에 실패했습니다.');
  }

  // 5. DB 업데이트 (트랜잭션)
  try {
    // 구독 레코드 삽입/업데이트
    const nextBillingDate = new Date();
    nextBillingDate.setDate(nextBillingDate.getDate() + 30);

    const { error: subInsertError } = await supabase.from('subscriptions').upsert(
      {
        user_id: user.id,
        billing_key: billingKey,
        customer_key: customerKey,
        card_number: billingData.card?.number || null,
        card_company: billingData.card?.company || billingData.cardCompany || null,
        status: 'active',
        next_billing_date: nextBillingDate.toISOString(),
        last_billing_date: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );

    if (subInsertError) {
      throw subInsertError;
    }

    // 사용자 tier 및 test_count 업데이트
    const { error: userUpdateError } = await supabase
      .from('users')
      .update({
        tier: 'pro',
        test_count: 10,
        updated_at: new Date().toISOString(),
      })
      .eq('id', user.id);

    if (userUpdateError) {
      throw userUpdateError;
    }

    const response: ConfirmSubscriptionResponse = {
      success: true,
      message: 'Pro 구독이 활성화되었습니다!',
      billingKey,
    };

    return success(response);
  } catch (dbError: any) {
    // DB 에러 시 빌링키 삭제 (롤백)
    await fetch(`https://api.tosspayments.com/v1/billing/authorizations/${billingKey}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Basic ${encodedKey}`,
      },
    });

    return failure(500, ErrorCodes.UPDATE_FAILED, 'DB 업데이트에 실패했습니다.');
  }
}

/**
 * 빌링키 발급 + 첫 결제 (계획 문서용 - RPC 함수 사용)
 */
export async function confirmBillingService(
  supabase: SupabaseClient,
  logger: AppLogger,
  userId: string,
  authKey: string,
  customerKey: string
) {
  // 1. 사용자 조회
  const { data: user, error: userError } = await supabase
    .from('users')
    .select('id, clerk_id, email, tier')
    .eq('clerk_id', userId)
    .single();

  if (userError || !user) {
    throw { code: ErrorCodes.USER_NOT_FOUND, message: '사용자를 찾을 수 없습니다.' };
  }

  // 2. 기존 구독 확인 (멱등성 보장)
  const { data: existingSubscription } = await supabase
    .from('subscriptions')
    .select('billing_key, status, card_number, card_company')
    .eq('user_id', user.id)
    .single();

  if (existingSubscription) {
    if (existingSubscription.status === 'active') {
      logger.info(`이미 활성화된 구독 존재: userId=${userId}`);
      return {
        success: true,
        billingKey: existingSubscription.billing_key,
        cardNumber: existingSubscription.card_number,
        cardCompany: existingSubscription.card_company,
        message: '이미 Pro 구독이 활성화되어 있습니다.',
      };
    } else if (existingSubscription.status === 'pending') {
      logger.warn(`중복 요청 감지 - pending 상태 구독 존재: userId=${userId}`);
      throw { code: ErrorCodes.ALREADY_PROCESSING, message: '이미 결제 처리 중입니다. 잠시 후 다시 시도해주세요.' };
    }
  }

  if (user.tier === 'pro') {
    logger.info(`이미 Pro 등급: userId=${userId}`);
    throw { code: ErrorCodes.ALREADY_PRO, message: '이미 Pro 구독 중입니다.' };
  }

  // 3. 빌링키 발급
  logger.info(`빌링키 발급 시작: userId=${userId}, customerKey=${customerKey}`);

  const billingData = await issueBillingKey(authKey, customerKey);

  const { billingKey, cardCompany, cardNumber } = billingData;

  // 4. Supabase에 구독 레코드 INSERT
  const nextBillingDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  const { error: subscriptionError } = await supabase
    .from('subscriptions')
    .insert({
      user_id: user.id,
      billing_key: billingKey,
      customer_key: customerKey,
      card_number: cardNumber,
      card_company: cardCompany,
      status: 'pending', // 첫 결제 전 상태
      next_billing_date: nextBillingDate.toISOString(),
    });

  if (subscriptionError) {
    logger.error('구독 레코드 저장 실패:', subscriptionError);
    // 23505는 unique constraint 위반 (동시 요청 시 발생 가능)
    if (subscriptionError.code === '23505') {
      throw { code: ErrorCodes.ALREADY_PROCESSING, message: '이미 결제 처리 중입니다. 잠시 후 다시 시도해주세요.' };
    }
    throw { code: ErrorCodes.DB_ERROR, message: '구독 정보 저장에 실패했습니다.' };
  }

  // 4. 첫 결제 수행
  const orderId = `ORDER_${Date.now()}_${uuidv4().slice(0, 8)}`;
  const orderName = 'Saju맛피아 Pro 구독';
  const amount = 9900;

  logger.info(`첫 결제 시작: orderId=${orderId}, amount=${amount}`);

  try {
    const paymentResult = await chargeAutoPayment(
      billingKey,
      customerKey,
      amount,
      orderId,
      orderName
    );

    logger.info(`첫 결제 성공: paymentKey=${paymentResult.paymentKey}`);
  } catch (paymentError: any) {
    // 결제 실패 시 구독 레코드 삭제
    logger.error('첫 결제 실패, 구독 레코드 삭제:', paymentError);

    await supabase
      .from('subscriptions')
      .delete()
      .eq('billing_key', billingKey);

    throw { code: ErrorCodes.PAYMENT_FAILED, message: paymentError.message };
  }

  // 5. 트랜잭션: Pro 활성화 + 검사 횟수 부여
  const { error: updateError } = await supabase.rpc('activate_pro_subscription', {
    p_user_id: user.id,
    p_billing_key: billingKey,
  });

  if (updateError) {
    logger.error('Pro 활성화 실패:', updateError);
    throw { code: ErrorCodes.ACTIVATION_FAILED, message: 'Pro 활성화에 실패했습니다.' };
  }

  logger.info(`Pro 활성화 완료: userId=${userId}`);

  return {
    success: true,
    billingKey,
    cardNumber,
    cardCompany,
    message: 'Pro 구독이 성공적으로 활성화되었습니다.',
  };
}
