import { createMiddleware } from 'hono/factory';
import { auth } from '@clerk/nextjs/server';
import type { AppEnv } from '@/backend/hono/context';

export const withClerkAuth = () =>
  createMiddleware<AppEnv>(async (c, next) => {
    const authResult = await auth();
    const userId = authResult.userId;
    c.set('userId', userId);
    await next();
  });

export const requireAuth = () =>
  createMiddleware<AppEnv>(async (c, next) => {
    const userId = c.get('userId');
    if (!userId) {
      return c.json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } }, 401);
    }
    await next();
  });
