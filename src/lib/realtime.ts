// Used only by the chat page, which loads on demand, so this stays out of the first download.
import { RealtimeClient } from '@supabase/realtime-js';
import { env } from '@/lib/env';
import { supabase } from '@/lib/supabase';

let client: RealtimeClient | undefined;

const token = async () => (await supabase.auth.getSession()).data.session?.access_token ?? null;

/**
 * One shared connection that carries the user's token, so RLS decides who receives each message.
 * The token must be set before a channel joins: a join without it subscribes as `anon`, which may
 * not read chat_messages, and the server refuses the subscription.
 */
export async function realtime(): Promise<RealtimeClient> {
  if (!client) {
    client = new RealtimeClient(`${env.VITE_SUPABASE_URL.replace(/^http/, 'ws')}/realtime/v1`, {
      params: { apikey: env.VITE_SUPABASE_PUBLISHABLE_KEY },
      accessToken: token,
    });
    // refreshed sessions get a new token; joined channels pick it up
    supabase.auth.onAuthStateChange(
      (_event, session) => void client?.setAuth(session?.access_token ?? null),
    );
  }
  await client.setAuth(await token());
  return client;
}
