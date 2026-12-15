import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { homeFor, meKey, useAuth, type Profile } from '@/app/auth';
import { Button } from '@/components/actions';
import { Alert } from '@/components/feedback';
import { RadioCards } from '@/components/forms';
import { api, ApiError } from '@/lib/api';
import { AuthShell } from '@/pages/auth/shared';
import { roleOptions } from '@/pages/auth/Signup';

/** Choose Your Path: users without a role (Google sign-ups) pick one, once. */
export function Welcome() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [role, setRole] = useState<'student' | 'instructor'>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  if (profile?.role) return <Navigate to={homeFor(profile.role)} replace />;

  return (
    <AuthShell title="Choose Your Path" latin="Elige Viam">
      {error && <Alert tone="danger">{error}</Alert>}
      <RadioCards
        legend="I am joining as"
        name="role"
        value={role}
        onChange={setRole}
        options={roleOptions}
      />
      <p className="text-muted">
        You can only choose once. An admin can change it later if needed.
      </p>
      <Button
        busy={busy}
        disabled={!role}
        onClick={async () => {
          if (!role || !profile) return;
          setBusy(true);
          setError(undefined);
          try {
            const updated = await api<Profile>('/me/role', { method: 'POST', body: { role } });
            queryClient.setQueryData(meKey(profile.id), updated);
            await navigate(homeFor(updated.role), { replace: true });
          } catch (err) {
            setBusy(false);
            // already chosen in another tab: load the real role and move on
            if (err instanceof ApiError && err.status === 409)
              await queryClient.invalidateQueries({ queryKey: ['me'] });
            else setError(err instanceof Error ? err.message : 'That did not work. Try again.');
          }
        }}
      >
        Continue
      </Button>
    </AuthShell>
  );
}
