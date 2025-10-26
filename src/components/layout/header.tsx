'use client';

import { UserButton, useUser } from '@clerk/nextjs';
import Link from 'next/link';

export function Header() {
  const { user } = useUser();

  return (
    <header className="border-b bg-white">
      <div className="flex items-center justify-between px-6 py-4">
        <Link href="/dashboard" className="text-xl font-bold">
          Saju맛피아
        </Link>

        <nav className="flex items-center gap-6">
          <Link href="/dashboard">대시보드</Link>
          <Link href="/subscription">구독 관리</Link>
          <UserButton afterSignOutUrl="/" />
        </nav>
      </div>
    </header>
  );
}
