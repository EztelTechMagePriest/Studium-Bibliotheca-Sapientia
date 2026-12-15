// Plain checks, not zod: this module is in the first download, and zod would add tens of KB to it.
interface Env {
  VITE_API_URL: string;
  VITE_SUPABASE_URL: string;
  VITE_SUPABASE_PUBLISHABLE_KEY: string;
}

const isUrl = (value: unknown) =>
  typeof value === 'string' && URL.canParse(value) && /^https?:/.test(value);

export function parseEnv(source: Record<string, unknown>): Env {
  const problems: string[] = [];
  for (const name of ['VITE_API_URL', 'VITE_SUPABASE_URL'] as const) {
    if (!isUrl(source[name])) problems.push(`  ${name}: must be a URL`);
  }
  const key = source.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (typeof key !== 'string' || key === '')
    problems.push('  VITE_SUPABASE_PUBLISHABLE_KEY: required');
  // Everything here ships to the browser, so a secret key must never get in.
  else if (key.startsWith('sb_secret')) {
    problems.push('  VITE_SUPABASE_PUBLISHABLE_KEY: This is a secret key. Use the publishable key');
  }
  if (problems.length) throw new Error(`Invalid environment variables:\n${problems.join('\n')}`);
  return {
    VITE_API_URL: source.VITE_API_URL as string,
    VITE_SUPABASE_URL: source.VITE_SUPABASE_URL as string,
    VITE_SUPABASE_PUBLISHABLE_KEY: key as string,
  };
}

// A build without its settings would show a blank page. Instead it starts with harmless
// placeholders, and main.tsx shows which settings are missing (names only).
let problem: string | undefined;
function load(): Env {
  try {
    return parseEnv(import.meta.env);
  } catch (err) {
    problem = (err as Error).message;
    return {
      VITE_API_URL: 'http://misconfigured.invalid',
      VITE_SUPABASE_URL: 'http://misconfigured.invalid',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'missing',
    };
  }
}

export const env = load();

/** The missing or invalid settings, by name, or undefined when the build is configured. */
export const envProblem = problem;
