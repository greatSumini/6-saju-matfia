"use client";

import { type ReactNode } from "react";

type ProtectedLayoutProps = {
  children: ReactNode;
};

export default function ProtectedLayout({ children }: ProtectedLayoutProps) {
  // Clerk middleware가 인증을 처리하므로 여기서는 추가 로직이 필요 없습니다
  return <>{children}</>;
}
