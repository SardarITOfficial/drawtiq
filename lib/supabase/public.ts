import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getSupabasePublicEnv } from "@/lib/env";

let publicClient: SupabaseClient | undefined;

/**
 * Read-only Supabase client for public content.
 *
 * This intentionally does not read auth cookies. Row Level Security still
 * limits the anon key to published content.
 */
export function getSupabasePublicClient(): SupabaseClient {
  if (publicClient) {
    return publicClient;
  }

  const env = getSupabasePublicEnv();

  publicClient = createClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      global: {
        // Always read live content. Next's background cache refresh never
        // completes on Hostinger's process manager, so cached reads froze
        // the site at its build-time content and admin edits never appeared.
        fetch: (input, init) =>
          fetch(input, {
            ...init,
            cache: "no-store",
          }),
      },
    }
  );

  return publicClient;
}
