import { useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { z } from '@/lib/zod';
import { homeFor, useAuth } from '@/app/auth';
import { Button } from '@/components/actions';
import { Alert, useToast } from '@/components/feedback';
import { Field, fieldErrors, focusFirstError, Input } from '@/components/forms';
import { supabase } from '@/lib/supabase';
import { AuthShell, authMessage } from '@/pages/auth/shared';

const emailSchema = z.object({ email: z.email('Enter your email address, like name@example.com') });

export function ResetPassword() {
  const form = useRef<HTMLFormElement>(null);
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string>();
  const [formError, setFormError] = useState<string>();
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const parsed = emailSchema.safeParse({ email });
    if (!parsed.success) {
      setError(fieldErrors(parsed.error).email);
      focusFirstError(form.current);
      return;
    }
    setError(undefined);
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
      redirectTo: `${window.location.origin}/auth/confirm`,
    });
    setBusy(false);
    // only problems on our side are shown; whether the account exists never is
    if (error && (error.status === 429 || error.status === 0)) setFormError(authMessage(error));
    else setSent(true);
  }

  if (sent) {
    return (
      <AuthShell title="Check Your Email">
        <Alert tone="success">
          If an account uses {email}, a link to reset its password is on its way. It works once, for
          an hour.
        </Alert>
        <p>
          <Link to="/login">Back to sign in</Link>
        </p>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Reset Your Password">
      <form ref={form} noValidate onSubmit={submit} className="flex flex-col gap-4">
        {formError && <Alert tone="danger">{formError}</Alert>}
        <p className="text-muted">
          Enter the email you signed up with, and we will send you a link to choose a new password.
        </p>
        <Field label="Email" error={error}>
          {(p) => (
            <Input
              {...p}
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          )}
        </Field>
        <Button type="submit" busy={busy}>
          Send Reset Link
        </Button>
      </form>
    </AuthShell>
  );
}

const passwordSchema = z
  .object({ password: z.string().min(8, 'Use at least 8 characters'), confirm: z.string() })
  .refine((v) => v.password === v.confirm, {
    message: 'The two passwords do not match',
    path: ['confirm'],
  });

export function UpdatePassword() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const form = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState({ password: '', confirm: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const parsed = passwordSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      focusFirstError(form.current);
      return;
    }
    setErrors({});
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
    setBusy(false);
    if (error) {
      setFormError(authMessage(error));
      return;
    }
    toast('Password updated');
    await navigate(homeFor(profile?.role), { replace: true });
  }

  return (
    <AuthShell title="Choose a New Password">
      <form ref={form} noValidate onSubmit={submit} className="flex flex-col gap-4">
        {formError && <Alert tone="danger">{formError}</Alert>}
        <Field label="New password" hint="At least 8 characters." error={errors.password}>
          {(p) => (
            <Input
              {...p}
              type="password"
              autoComplete="new-password"
              value={values.password}
              onChange={(e) => setValues({ ...values, password: e.target.value })}
            />
          )}
        </Field>
        <Field label="Repeat the new password" error={errors.confirm}>
          {(p) => (
            <Input
              {...p}
              type="password"
              autoComplete="new-password"
              value={values.confirm}
              onChange={(e) => setValues({ ...values, confirm: e.target.value })}
            />
          )}
        </Field>
        <Button type="submit" busy={busy}>
          Save Password
        </Button>
      </form>
    </AuthShell>
  );
}
