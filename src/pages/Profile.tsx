import { useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { meKey, useAuth, type Profile as ProfileData } from '@/app/auth';
import { Button } from '@/components/actions';
import { Alert, useToast } from '@/components/feedback';
import { Field, Input, Select } from '@/components/forms';
import { PageHeader } from '@/components/themed';
import { api } from '@/lib/api';

const zones = ['UTC', ...Intl.supportedValuesOf('timeZone')];
const roleName = { student: 'Student', instructor: 'Instructor', admin: 'Admin' };

export function Profile() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [name, setName] = useState(profile!.name);
  const [timezone, setTimezone] = useState(
    profile!.timezone === 'UTC'
      ? Intl.DateTimeFormat().resolvedOptions().timeZone
      : profile!.timezone,
  );
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError('Enter your name.');
    setError(undefined);
    setBusy(true);
    try {
      const updated = await api<ProfileData>('/me', {
        method: 'PATCH',
        body: { name: name.trim(), timezone },
      });
      queryClient.setQueryData(meKey(profile!.id), updated);
      toast('Profile saved');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-xl">
      <PageHeader title="Profile" />
      <form onSubmit={save} noValidate className="flex flex-col gap-4">
        {error && <Alert tone="danger">{error}</Alert>}
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1">
          <dt className="text-muted">Email</dt>
          <dd>{profile!.email}</dd>
          <dt className="text-muted">Role</dt>
          <dd>{profile!.role ? roleName[profile!.role] : 'Not chosen'}</dd>
        </dl>
        <Field label="Name">
          {(p) => (
            <Input
              {...p}
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          )}
        </Field>
        <Field label="Time zone" hint="Due dates and live classes show in this zone.">
          {(p) => (
            <Select {...p} value={timezone} onChange={(e) => setTimezone(e.target.value)}>
              {zones.map((z) => (
                <option key={z}>{z}</option>
              ))}
            </Select>
          )}
        </Field>
        <Button type="submit" busy={busy} className="self-start">
          Save Profile
        </Button>
      </form>
      <p className="mt-8">
        <Link to="/update-password">Change your password</Link>
      </p>
    </div>
  );
}
