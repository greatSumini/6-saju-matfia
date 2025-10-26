'use client';

import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/card';
import { Check } from 'lucide-react';
import { PRICING, AI_MODELS } from '../constants/subscription';
import { cn } from '@/lib/utils';

interface PricingComparisonProps {
  className?: string;
}

export function PricingComparison({ className }: PricingComparisonProps) {
  const plans = [
    {
      name: 'Free',
      price: 0,
      period: '무료',
      description: '기본 사주 분석을 체험해보세요',
      features: [
        `월 ${PRICING.FREE_MAX_COUNT}회 사주 분석`,
        `${AI_MODELS.FREE} 모델 사용`,
        '기본 분석 결과 제공',
        '검사 이력 조회',
      ],
      isPopular: false,
    },
    {
      name: 'Pro',
      price: PRICING.PRO_MONTHLY,
      period: '월',
      description: '더 정확하고 상세한 분석을 원하신다면',
      features: [
        `월 ${PRICING.PRO_MAX_COUNT}회 사주 분석`,
        `${AI_MODELS.PRO} 모델 사용`,
        '상세한 분석 결과 제공',
        '검사 이력 조회',
        '우선 지원',
      ],
      isPopular: true,
    },
  ];

  return (
    <div className={cn('grid grid-cols-1 md:grid-cols-2 gap-6', className)}>
      {plans.map((plan) => (
        <Card
          key={plan.name}
          className={cn(
            'relative',
            plan.isPopular && 'border-primary shadow-lg scale-105'
          )}
        >
          {plan.isPopular && (
            <div className="absolute -top-3 left-1/2 -translate-x-1/2">
              <span className="bg-primary text-primary-foreground text-xs font-semibold px-3 py-1 rounded-full">
                인기
              </span>
            </div>
          )}

          <CardHeader>
            <CardTitle className="text-2xl">{plan.name}</CardTitle>
            <p className="text-sm text-muted-foreground">{plan.description}</p>
          </CardHeader>

          <CardContent>
            <div className="mb-6">
              <span className="text-4xl font-bold">
                {plan.price === 0 ? '무료' : `₩${plan.price.toLocaleString()}`}
              </span>
              {plan.price > 0 && (
                <span className="text-muted-foreground ml-2">/ {plan.period}</span>
              )}
            </div>

            <ul className="space-y-3">
              {plan.features.map((feature, index) => (
                <li key={index} className="flex items-start gap-2">
                  <Check className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                  <span className="text-sm">{feature}</span>
                </li>
              ))}
            </ul>
          </CardContent>

          <CardFooter>
            {plan.name === 'Free' ? (
              <p className="text-sm text-muted-foreground text-center w-full">
                회원가입 시 자동으로 Free 플랜이 적용됩니다
              </p>
            ) : (
              <p className="text-sm text-muted-foreground text-center w-full">
                언제든지 구독을 취소하실 수 있습니다
              </p>
            )}
          </CardFooter>
        </Card>
      ))}
    </div>
  );
}
