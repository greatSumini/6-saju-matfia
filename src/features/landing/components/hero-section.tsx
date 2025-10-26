'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';

export function HeroSection() {
  return (
    <section className="py-20 md:py-32 bg-gradient-to-br from-indigo-50 to-purple-50">
      <div className="container mx-auto px-6">
        <div className="grid md:grid-cols-2 gap-12 items-center">
          <div className="space-y-6">
            <h1 className="text-4xl md:text-6xl font-bold text-gray-900">
              AI가 풀어주는 당신의 운명
            </h1>
            <p className="text-lg md:text-xl text-gray-600">
              생년월일만 입력하면 끝! 실시간 사주 분석
            </p>
            <Button size="lg" asChild className="transition-transform hover:scale-105">
              <Link href="/sign-up">무료로 시작하기</Link>
            </Button>
          </div>

          <div className="relative">
            <img
              src="https://picsum.photos/seed/saju-hero/600/400"
              alt="사주 분석 일러스트레이션"
              className="rounded-lg shadow-2xl w-full h-auto"
              loading="lazy"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
