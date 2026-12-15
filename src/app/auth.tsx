import type { Session } from '@supabase/auth-js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { api, ApiError } from '@/lib/api';
import { supabase } from '@/lib/supabase';

export type Role = 'student' | 'instructor' | 'admin';

export interface Profile {
  id: string;
  email: string | null;
  name: string;
  role: Role | null;
  timezone: string;
}

interface Auth {
  /** false until the stored session has been read */
  ready: boolean;
  session: Session | null;
  profile: Profile | undefined;
  profileError: Error | null;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<Auth | null>(null);

export const meKey = (userId: string | undefined) => ['me', userId] as const;

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      if (event === 'SIGNED_OUT') queryClient.clear();
    });
    return () => data.subscription.unsubscribe();
  }, [queryClient]);

  const userId = session?.user.id;
  const me = useQuery({
    queryKey: meKey(userId),
    queryFn: () => api<Profile>('/me'),
    enabled: userId !== undefined,
  });

  // the account was deleted or the session revoked: the stored session is useless
  useEffect(() => {
    if (me.error instanceof ApiError && me.error.status === 401) void supabase.auth.signOut();
  }, [me.error]);

  const value: Auth = {
    ready,
    session,
    profile: me.data,
    profileError: me.error,
    signOut: async () => {
      await supabase.auth.signOut();
    },
  };
  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth(): Auth {
  const auth = use(AuthContext);
  if (!auth) throw new Error('useAuth needs AuthProvider');
  return auth;
}

/** Where a user lands after signing in. */
export function homeFor(role: Role | null | undefined): string {
  if (role === 'student') return '/study';
  if (role === 'instructor') return '/teach';
  if (role === 'admin') return '/admin';
  return '/welcome';
}

/** Only same-site paths, so `?next=` cannot send anyone to another website. */
export function safeNext(next: string | null): string | null {
  return next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\')
    ? next
    : null;
}
