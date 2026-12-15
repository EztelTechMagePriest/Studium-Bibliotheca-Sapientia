import type { AuthError } from '@supabase/auth-js';
import { useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { homeFor, meKey, safeNext, type Profile } from '@/app/auth';
import { Button } from '@/components/actions';
import { Alert } from '@/components/feedback';
import { PageHeader } from '@/components/themed';
import { api } from '@/lib/api';
import { supabase } from '@/lib/supabase';

/** The narrow centered column every account screen uses. */
export function AuthShell({
  title,
  latin,
  children,
}: {
  title: string;
  latin?: string;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto flex max-w-md flex-col">
      <PageHeader latin={latin} title={title} />
      <div className="flex flex-col gap-5 rounded-card bg-surface p-6 shadow-card">{children}</div>
    </div>
  );
}

/** Supabase's messages are written for developers; these say what to do next. */
export function authMessage(error: AuthError): string {
  switch (error.code) {
    case 'invalid_credentials':
      return 'That email and password do not match. Check them and try again.';
    case 'email_not_confirmed':
      return 'Confirm your email first. The link is in the email we sent when you signed up.';
    case 'weak_password':
      return 'Choose a longer password: at least 8 characters.';
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Too many attempts. Wait a few minutes and try again.';
    case 'same_password':
      return 'Choose a password different from your current one.';
  }
  if (error.status === 0 || error.name === 'AuthRetryableFetchError') {
    return 'Could not reach the server. Check your connection and try again.';
  }
  return 'That did not work. Try again in a moment.';
}

/** After any sign-in: read the profile once, then go where the user was going or to their home. */
export function useAfterSignIn() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return async (userId: string, next?: string | null) => {
    const profile = await queryClient.fetchQuery({
      queryKey: meKey(userId),
      queryFn: () => api<Profile>('/me'),
    });
    await navigate((profile.role && safeNext(next ?? null)) || homeFor(profile.role), {
      replace: true,
    });
  };
}

export function GoogleButton() {
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  return (
    <>
      <Button
        variant="secondary"
        busy={busy}
        onClick={async () => {
          setBusy(true);
          setError(undefined);
          const { error } = await supabase.auth.signInWithOAuth({
            provider: 'google',
            // PKCE: Google returns a one-time code to this page, never a token
            options: { redirectTo: `${window.location.origin}/auth/callback` },
          });
          if (error) {
            setBusy(false);
            setError(
              error.code === 'validation_failed'
                ? 'Google sign-in is not available right now. Use your email instead.'
                : authMessage(error),
            );
          }
        }}
      >
        Continue with Google
      </Button>
      {error && <Alert tone="danger">{error}</Alert>}
    </>
  );
}

export function Divider({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3 text-small text-muted">
      <span className="h-px flex-1 bg-line" />
      {label}
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}
