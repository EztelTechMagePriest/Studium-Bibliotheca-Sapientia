import type { EmailOtpType } from '@supabase/auth-js';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Button } from '@/components/actions';
import { Alert, PageLoading } from '@/components/feedback';
import { supabase } from '@/lib/supabase';
import { AuthShell, authMessage, useAfterSignIn } from '@/pages/auth/shared';

const linkTypes = {
  email: 'Confirm My Email',
  signup: 'Confirm My Email',
  recovery: 'Choose a New Password',
} as const;
type LinkType = keyof typeof linkTypes;

/**
 * /auth/confirm?token_hash=…&type=… from a confirmation or reset email (ADR-7). Nothing happens
 * until the button is pressed, so email scanners that open links cannot use them up; the hash
 * leaves the address bar at once.
 */
export function AuthConfirm() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const afterSignIn = useAfterSignIn();
  // read once; the effect below removes them from the URL
  const [link] = useState(() => ({ hash: params.get('token_hash'), type: params.get('type') }));
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (params.has('token_hash')) void navigate('/auth/confirm', { replace: true });
  }, [params, navigate]);

  if (!link.hash || !link.type || !(link.type in linkTypes)) {
    return (
      <AuthShell title="This Link Does Not Work">
        <Alert tone="danger">
          The link is incomplete. Open it again from your email, or ask for a new one.
        </Alert>
        <p>
          <Link to="/reset-password">Send a new password reset link</Link>
        </p>
      </AuthShell>
    );
  }
  const type = link.type as LinkType;
  const hash = link.hash;

  return (
    <AuthShell title={type === 'recovery' ? 'Reset Your Password' : 'Confirm Your Email'}>
      {error && <Alert tone="danger">{error}</Alert>}
      <p>
        {type === 'recovery'
          ? 'Continue to choose a new password for your account.'
          : 'One more step: confirm that this email address is yours.'}
      </p>
      <Button
        busy={busy}
        onClick={async () => {
          setBusy(true);
          setError(undefined);
          const { data, error } = await supabase.auth.verifyOtp({
            token_hash: hash,
            type: type as EmailOtpType,
          });
          if (error || !data.user) {
            setBusy(false);
            setError(
              error?.code === 'otp_expired'
                ? 'This link has expired or was already used. Ask for a new one.'
                : error
                  ? authMessage(error)
                  : 'This link did not work.',
            );
            return;
          }
          if (type === 'recovery') await navigate('/update-password', { replace: true });
          else await afterSignIn(data.user.id);
        }}
      >
        {linkTypes[type]}
      </Button>
    </AuthShell>
  );
}

/** /auth/callback?code=… after Google: the one-time PKCE code becomes a session. */
export function AuthCallback() {
  const [params] = useSearchParams();
  const afterSignIn = useAfterSignIn();
  const [error, setError] = useState<string | null>(params.get('error_description'));
  const started = useRef(false);

  useEffect(() => {
    const code = params.get('code');
    // once only: a code works a single time (StrictMode runs effects twice in development)
    if (!code || started.current) return;
    started.current = true;
    void supabase.auth.exchangeCodeForSession(code).then(async ({ data, error }) => {
      if (error) setError(authMessage(error));
      else await afterSignIn(data.user.id);
    });
  }, [params, afterSignIn]);

  if (error || !params.get('code')) {
    return (
      <AuthShell title="Sign-In Did Not Finish">
        <Alert tone="danger">{error ?? 'The sign-in link is incomplete.'}</Alert>
        <p>
          <Link to="/login">Back to sign in</Link>
        </p>
      </AuthShell>
    );
  }
  return <PageLoading label="Signing you in" />;
}
