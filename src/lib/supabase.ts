import { AuthClient } from '@supabase/auth-js';
import { env } from '@/lib/env';

/**
 * Sign-in only: the Auth client alone, not the full supabase-js client, whose realtime part
 * would add to the first download (budget, DESIGN.md section 13). All data goes through the API;
 * the chat page loads a realtime client of its own, using this session's token.
 */
export const supabase = {
  auth: new AuthClient({
    url: `${env.VITE_SUPABASE_URL}/auth/v1`,
    headers: { apikey: env.VITE_SUPABASE_PUBLISHABLE_KEY },
    // the key supabase-js would use, so a full client made later finds the same session
    storageKey: `sb-${new URL(env.VITE_SUPABASE_URL).hostname.split('.')[0]}-auth-token`,
    flowType: 'pkce', // no token ever appears in a URL
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false, // /auth/callback exchanges the code itself
  }),
};
