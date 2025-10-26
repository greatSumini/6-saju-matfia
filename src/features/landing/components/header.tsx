'use client';

import Link from 'next/link';
import { Menu } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';

export function Header() {
  return (
    <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b">
      <div className="container mx-auto flex items-center justify-between px-6 py-4">
        <div className="text-xl font-bold">Saju맛피아</div>

        <nav className="hidden md:flex items-center gap-6">
          <a href="#features" className="text-gray-700 hover:text-gray-900 transition-colors">
            기능
          </a>
          <a href="#pricing" className="text-gray-700 hover:text-gray-900 transition-colors">
            가격
          </a>
          <a href="#faq" className="text-gray-700 hover:text-gray-900 transition-colors">
            FAQ
          </a>
        </nav>

        <div className="hidden md:flex items-center gap-3">
          <Button variant="outline" asChild>
            <Link href="/sign-in">로그인</Link>
          </Button>
          <Button asChild>
            <Link href="/sign-up">시작하기</Link>
          </Button>
        </div>

        <Sheet>
          <SheetTrigger asChild className="md:hidden">
            <Button variant="ghost" size="icon">
              <Menu className="h-6 w-6" />
              <span className="sr-only">메뉴 열기</span>
            </Button>
          </SheetTrigger>
          <SheetContent>
            <SheetHeader>
              <SheetTitle>Saju맛피아</SheetTitle>
            </SheetHeader>
            <nav className="flex flex-col gap-4 mt-6">
              <a href="#features" className="text-lg text-gray-700 hover:text-gray-900">
                기능
              </a>
              <a href="#pricing" className="text-lg text-gray-700 hover:text-gray-900">
                가격
              </a>
              <a href="#faq" className="text-lg text-gray-700 hover:text-gray-900">
                FAQ
              </a>
              <div className="flex flex-col gap-3 mt-4">
                <Button variant="outline" asChild>
                  <Link href="/sign-in">로그인</Link>
                </Button>
                <Button asChild>
                  <Link href="/sign-up">시작하기</Link>
                </Button>
              </div>
            </nav>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
}
