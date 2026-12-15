import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { z } from '@/lib/zod';
import { Button } from '@/components/actions';
import { Alert } from '@/components/feedback';
import { Field, fieldErrors, focusFirstError, Input, RadioCards } from '@/components/forms';
import { supabase } from '@/lib/supabase';
import { AuthShell, authMessage, Divider, GoogleButton, useAfterSignIn } from '@/pages/auth/shared';

export const roleOptions = [
  {
    value: 'student' as const,
    title: 'Student',
    description: 'Enroll, submit work and get feedback',
  },
  {
    value: 'instructor' as const,
    title: 'Instructor',
    description: 'Create courses and grade work',
  },
];

const schema = z.object({
  name: z.string().trim().min(1, 'Enter your name').max(100, 'Use 100 characters or fewer'),
  email: z.email('Enter your email address, like name@example.com'),
  password: z.string().min(8, 'Use at least 8 characters'),
  role: z.enum(['student', 'instructor'], 'Choose student or instructor'),
});

export function Signup() {
  const afterSignIn = useAfterSignIn();
  const form = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<{
    name: string;
    email: string;
    password: string;
    role?: 'student' | 'instructor';
  }>({
    name: '',
    email: '',
    password: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string>();
  const [sentTo, setSentTo] = useState<string>();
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
    const { name, email, password, role } = parsed.data;
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      // the database accepts only student or instructor from here (requirement 1)
      options: { data: { name, role }, emailRedirectTo: `${window.location.origin}/auth/confirm` },
    });
    setBusy(false);
    if (error) {
      if (error.code === 'weak_password') setErrors({ password: authMessage(error) });
      else setFormError(authMessage(error));
      return;
    }
    // with email confirmation off (some environments) the user is signed in at once
    if (data.session) await afterSignIn(data.session.user.id);
    // the same answer whether or not the email already had an account
    else setSentTo(email);
  }

  if (sentTo) {
    return (
      <AuthShell title="Check Your Email">
        <Alert tone="success" title="Almost there">
          We sent a confirmation link to <strong>{sentTo}</strong>. Open it on any device to finish
          creating your account.
        </Alert>
        <p className="text-muted">
          Nothing arrived after a few minutes? Check your spam folder, or{' '}
          <Link to="/signup" reloadDocument>
            try again
          </Link>
          .
        </p>
      </AuthShell>
    );
  }

  const set = (key: 'name' | 'email' | 'password') => (e: { target: { value: string } }) =>
    setValues({ ...values, [key]: e.target.value });

  return (
    <AuthShell title="Create an Account">
      <form ref={form} noValidate onSubmit={submit} className="flex flex-col gap-4">
        {formError && <Alert tone="danger">{formError}</Alert>}
        <Field label="Name" error={errors.name}>
          {(p) => <Input {...p} autoComplete="name" value={values.name} onChange={set('name')} />}
        </Field>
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
        <Field label="Password" hint="At least 8 characters." error={errors.password}>
          {(p) => (
            <Input
              {...p}
              type="password"
              autoComplete="new-password"
              value={values.password}
              onChange={set('password')}
            />
          )}
        </Field>
        <RadioCards
          legend="I am joining as"
          name="role"
          value={values.role}
          onChange={(role) => setValues({ ...values, role })}
          options={roleOptions}
          error={errors.role}
        />
        <Button type="submit" busy={busy}>
          Create Account
        </Button>
      </form>
      <Divider label="or" />
      <GoogleButton />
      <p className="text-center text-muted">
        Already have an account? <Link to="/login">Sign in</Link>
      </p>
    </AuthShell>
  );
}
