import { Zap, Archive, CreditCard } from 'lucide-react';

export const FEATURES = [
  {
    id: 'realtime-ai',
    icon: Zap,
    title: '실시간 AI 분석',
    description: 'Gemini Pro 모델 사용, 스트리밍으로 생성 과정 확인',
  },
  {
    id: 'history',
    icon: Archive,
    title: '검사 이력 관리',
    description: '가족, 지인의 사주를 저장하고 언제든 다시 확인',
  },
  {
    id: 'subscription',
    icon: CreditCard,
    title: '간편한 구독',
    description: '무료 체험 후 필요시 Pro 요금제로 업그레이드',
  },
] as const;
