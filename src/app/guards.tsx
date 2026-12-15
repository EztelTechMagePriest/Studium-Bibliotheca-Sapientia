import { useQueryClient } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Navigate, useLocation, useSearchParams } from 'react-router';
import { homeFor, safeNext, useAuth, type Role } from '@/app/auth';
import { ErrorState, PageLoading } from '@/components/feedback';

/**
 * Signed-in users only (optionally with one of `roles`). The API checks every request again;
 * this only decides which screen to show.
 */
export function RequireAuth({ roles, children }: { roles?: Role[]; children: ReactNode }) {
  const { ready, session, profile, profileError } = useAuth();
  const location = useLocation();
  const queryClient = useQueryClient();
  if (!ready) return <PageLoading />;
  if (!session) {
    return (
      <Navigate
        to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`}
        replace
      />
    );
  }
  if (profileError)
    return (
      <ErrorState
        error={profileError}
        onRetry={() => void queryClient.invalidateQueries({ queryKey: ['me'] })}
      />
    );
  if (!profile) return <PageLoading />;
  // users without a role (Google sign-ups) choose one before anything else
  if (profile.role === null && location.pathname !== '/welcome')
    return <Navigate to="/welcome" replace />;
  if (roles && (profile.role === null || !roles.includes(profile.role))) {
    return <Navigate to={homeFor(profile.role)} replace />;
  }
  return children;
}

/** Sign-in and sign-up pages: a signed-in user is sent on to where they were going. */
export function GuestOnly({ children }: { children: ReactNode }) {
  const { ready, session, profile } = useAuth();
  const [params] = useSearchParams();
  if (!ready) return <PageLoading />;
  if (session && profile)
    return <Navigate to={safeNext(params.get('next')) ?? homeFor(profile.role)} replace />;
  return children;
}
