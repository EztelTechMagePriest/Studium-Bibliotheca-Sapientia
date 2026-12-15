import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { domAnimation, LazyMotion } from 'motion/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider, homeFor, safeNext, type Profile } from '@/app/auth';
import { routes } from '@/app/routes';
import { ToastProvider } from '@/components/feedback';

const auth = vi.hoisted(() => ({
  session: null as null | { access_token: string; user: { id: string } },
  profile: undefined as undefined | Profile,
  verifyOtp: vi.fn(),
}));

vi.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: () => Promise.resolve({ data: { session: auth.session } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
      verifyOtp: auth.verifyOtp,
      signOut: vi.fn(),
    },
  },
}));

vi.mock('@/lib/api', async (original) => ({
  ...(await original<typeof import('@/lib/api')>()),
  api: (path: string) =>
    // lists come back empty
    Promise.resolve(path === '/me' ? auth.profile : { items: [], nextCursor: null }),
}));

function signedInAs(role: Profile['role']) {
  auth.session = { access_token: 't', user: { id: 'u1' } };
  auth.profile = { id: 'u1', email: 'a@b.test', name: 'Ada Lovelace', role, timezone: 'UTC' };
}

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <AuthProvider>
        <LazyMotion features={domAnimation}>
          <ToastProvider>
            <RouterProvider router={router} />
          </ToastProvider>
        </LazyMotion>
      </AuthProvider>
    </QueryClientProvider>,
  );
  return router;
}

beforeEach(() => {
  auth.session = null;
  auth.profile = undefined;
  auth.verifyOtp.mockReset();
});

describe('redirect safety', () => {
  it.each(['/study', '/courses/1?tab=chat'])('keeps same-site path %s', (path) => {
    expect(safeNext(path)).toBe(path);
  });

  it.each(['//evil.example', '/\\evil.example', 'https://evil.example', null])(
    'drops %s',
    (path) => {
      expect(safeNext(path)).toBeNull();
    },
  );

  it('sends each role home', () => {
    expect([homeFor('student'), homeFor('instructor'), homeFor('admin'), homeFor(null)]).toEqual([
      '/study',
      '/teach',
      '/admin',
      '/welcome',
    ]);
  });
});

describe('guards', () => {
  it('sends a visitor to sign in, remembering the page', async () => {
    const router = renderAt('/study');
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(router.state.location.search).toBe('?next=%2Fstudy');
  });

  it('sends a student away from the admin pages to their own home', async () => {
    signedInAs('student');
    const router = renderAt('/admin');
    await waitFor(() => expect(router.state.location.pathname).toBe('/study'));
  });

  it('sends a user without a role to Choose Your Path', async () => {
    signedInAs(null);
    const router = renderAt('/teach');
    await waitFor(() => expect(router.state.location.pathname).toBe('/welcome'));
    expect(await screen.findByRole('heading', { name: 'Choose Your Path' })).toBeInTheDocument();
  });

  it('sends a signed-in user away from the sign-in page', async () => {
    signedInAs('instructor');
    const router = renderAt('/login');
    await waitFor(() => expect(router.state.location.pathname).toBe('/teach'));
  });
});

describe('account screens', () => {
  it('shows field errors and focuses the first one', async () => {
    renderAt('/login');
    await userEvent.click(await screen.findByRole('button', { name: 'Sign In' }));
    expect(
      await screen.findByText('Enter your email address, like name@example.com'),
    ).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText('Email')).toHaveFocus());
  });

  it('uses an email link only when the button is pressed, and takes the token out of the address bar', async () => {
    const router = renderAt('/auth/confirm?token_hash=abc123&type=recovery');
    const button = await screen.findByRole('button', { name: 'Choose a New Password' });
    await waitFor(() => expect(router.state.location.search).toBe(''));
    expect(auth.verifyOtp).not.toHaveBeenCalled();
    auth.verifyOtp.mockResolvedValue({ data: { user: { id: 'u1' } }, error: null });
    await userEvent.click(button);
    expect(auth.verifyOtp).toHaveBeenCalledWith({ token_hash: 'abc123', type: 'recovery' });
  });

  it('shows the landing headline', async () => {
    renderAt('/');
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Dare to know.');
  });

  it('shows a 404 page for unknown paths', async () => {
    renderAt('/no/such/page');
    expect(await screen.findByRole('heading', { name: 'Page Not Found' })).toBeInTheDocument();
  });
});
