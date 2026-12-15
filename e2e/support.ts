// Shared helpers for the end-to-end tests. Everything a test creates is tagged "E2E" so the
// global teardown can remove it: course titles start with "E2E ", accounts are e2e-…@studium.test,
// chat messages start with "E2E ".
import { readFileSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';

export const password = 'Sapere-aude-local';
export const seed = {
  admin: 'admin@studium.test',
  instructor: 'instructor@studium.test',
  student: 'student1@studium.test', // enrolled in the published seed course
  outsider: 'student2@studium.test',
  course: 'c0000000-0000-4000-8000-000000000001',
};

export const tag = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** The local stack's URL and secret key, from the API project's .env (tests run on the developer's machine). */
export function localStack() {
  const env: Record<string, string> = Object.fromEntries(
    readFileSync('../studium-api/.env', 'utf8')
      .split('\n')
      .filter((line) => /^\w+=/.test(line))
      .map((line): [string, string] => {
        const [key = '', value = ''] = line.split(/=(.*)/s);
        return [key.trim(), value.trim()];
      }),
  );
  return { url: env.SUPABASE_URL!, secret: env.SUPABASE_SECRET_KEY! };
}

/** Calls Supabase's Auth admin API with the secret key. */
export async function authAdmin(path: string, init: RequestInit = {}) {
  const { url, secret } = localStack();
  const res = await fetch(`${url}/auth/v1/admin/${path}`, {
    ...init,
    headers: {
      apikey: secret,
      Authorization: `Bearer ${secret}`,
      'Content-Type': 'application/json',
    },
  });
  if (!res.ok) throw new Error(`auth admin ${path}: ${res.status} ${await res.text()}`);
  return res.status === 204 ? null : ((await res.json()) as Record<string, unknown>);
}

/** A confirmed throwaway account (cleaned up by the teardown). */
export async function createUser(role?: 'student' | 'instructor') {
  const email = `e2e-${tag()}@studium.test`;
  const user = await authAdmin('users', {
    method: 'POST',
    body: JSON.stringify({
      email,
      password,
      email_confirm: true,
      user_metadata: { name: `E2E ${role ?? 'user'}`, role },
    }),
  });
  return { email, id: user!.id as string };
}

export async function signIn(page: Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

/** A local date-time for `<input type="datetime-local">`, `minutes` from now. */
export function localInput(minutes: number) {
  const d = new Date(Date.now() + minutes * 60_000);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

/** The newest email to `address` in Mailpit (the local stack's mail catcher), as its confirm link. */
export async function emailLink(address: string): Promise<string> {
  const mailpit = 'http://127.0.0.1:54324/api/v1';
  for (let i = 0; i < 40; i++) {
    const list = (await (
      await fetch(`${mailpit}/search?query=${encodeURIComponent(`to:${address}`)}`)
    ).json()) as {
      messages?: { ID: string }[];
    };
    const id = list.messages?.[0]?.ID;
    if (id) {
      const message = (await (await fetch(`${mailpit}/message/${id}`)).json()) as { HTML: string };
      await fetch(`${mailpit}/messages`, { method: 'DELETE', body: JSON.stringify({ IDs: [id] }) });
      const href = /href="([^"]+auth\/confirm[^"]+)"/.exec(message.HTML)?.[1];
      if (!href) throw new Error('no confirm link in the email');
      return href.replaceAll('&amp;', '&');
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`no email to ${address}`);
}
