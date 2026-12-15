import { useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { z } from '@/lib/zod';
import { Button } from '@/components/actions';
import { Alert } from '@/components/feedback';
import { Field, fieldErrors, focusFirstError, Input } from '@/components/forms';
import { supabase } from '@/lib/supabase';
import { AuthShell, authMessage, Divider, GoogleButton, useAfterSignIn } from '@/pages/auth/shared';

const schema = z.object({
  email: z.email('Enter your email address, like name@example.com'),
  password: z.string().min(1, 'Enter your password'),
});

export function Login() {
  const [params] = useSearchParams();
  const afterSignIn = useAfterSignIn();
  const form = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const parsed = schema.safeParse(values);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      focusFirstError(form.current);
      return;
    }
    setErrors({});
    setFormError(undefined);
    setBusy(true);
    const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
    if (error) {
      setBusy(false);
      setFormError(authMessage(error));
      return;
    }
    try {
      await afterSignIn(data.user.id, params.get('next'));
    } catch (err) {
      setBusy(false);
      setFormError(
        err instanceof Error ? err.message : 'Signed in, but your profile could not be loaded.',
      );
    }
  }

  const set = (key: keyof typeof values) => (e: { target: { value: string } }) =>
    setValues({ ...values, [key]: e.target.value });

  return (
    <AuthShell title="Sign In">
      <form ref={form} noValidate onSubmit={submit} className="flex flex-col gap-4">
        {formError && <Alert tone="danger">{formError}</Alert>}
        <Field label="Email" error={errors.email}>
          {(p) => (
            <Input
              {...p}
              type="email"
              autoComplete="email"
              value={values.email}
              onChange={set('email')}
            />
          )}
        </Field>
        <Field label="Password" error={errors.password}>
          {(p) => (
            <Input
              {...p}
              type="password"
              autoComplete="current-password"
              value={values.password}
              onChange={set('password')}
            />
          )}
        </Field>
        <Button type="submit" busy={busy}>
          Sign In
        </Button>
        <Link to="/reset-password" className="self-start text-small">
          Forgot your password?
        </Link>
      </form>
      <Divider label="or" />
      <GoogleButton />
      <p className="text-center text-muted">
        New here? <Link to="/signup">Create an account</Link>
      </p>
    </AuthShell>
  );
}
