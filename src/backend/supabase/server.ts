import { createServiceClient } from './client';
import { getAppConfig } from '@/backend/config';
import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Server-side Supabase client for Next.js Server Components
 * Uses service role key for full database access
 */
export const createServerClient = async (): Promise<SupabaseClient> => {
  const config = getAppConfig();
  return createServiceClient(config.supabase);
};
