import { expect, it } from 'vitest';
import { parseEnv } from '@/lib/env';

const valid = {
  VITE_API_URL: 'http://localhost:3000/api/v1',
  VITE_SUPABASE_URL: 'http://127.0.0.1:54321',
  VITE_SUPABASE_PUBLISHABLE_KEY: 'publishable',
};

it('accepts valid settings', () => {
  expect(parseEnv(valid)).toEqual(valid);
});

it('names a missing setting', () => {
  expect(() => parseEnv({ ...valid, VITE_API_URL: '' })).toThrow('VITE_API_URL');
});

it('refuses a secret key', () => {
  const key = ['sb', 'secret', 'example'].join('_');
  expect(() => parseEnv({ ...valid, VITE_SUPABASE_PUBLISHABLE_KEY: key })).toThrow('secret key');
});
