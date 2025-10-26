import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';

// 공개 라우트 정의 (인증 불필요)
const isPublicRoute = createRouteMatcher([
  '/',
  '/sign-in(.*)',
  '/sign-up(.*)',
  '/api/webhooks(.*)',
]);

export default clerkMiddleware(async (auth, request) => {
  // 공개 라우트가 아닌 경우 인증 필요
  if (!isPublicRoute(request)) {
    await auth.protect();
  }
});

export const config = {
  runtime: 'nodejs',
  matcher: [
    // Next.js 내부 파일 및 정적 파일 제외
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    // API 라우트는 항상 실행
    '/(api|trpc)(.*)',
  ],
};
