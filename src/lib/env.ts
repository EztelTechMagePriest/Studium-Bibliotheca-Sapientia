import { z } from 'zod';

const schema = z.object({
  VITE_API_URL: z.url(),
  VITE_SUPABASE_URL: z.url(),
  VITE_SUPABASE_PUBLISHABLE_KEY: z
    .string()
    .min(1)
    // Everything here ships to the browser, so a secret key must never get in.
    .refine((key) => !key.startsWith('sb_secret'), 'This is a secret key. Use the publishable key'),
});

export function parseEnv(source: Record<string, unknown>) {
  const result = schema.safeParse(source);
  if (!result.success) {
    const problems = result.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`);
    throw new Error(`Invalid environment variables:\n${problems.join('\n')}`);
  }
  return result.data;
}

export const env = parseEnv(import.meta.env);
