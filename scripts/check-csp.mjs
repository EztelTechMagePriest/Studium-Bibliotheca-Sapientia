// Serves the production build with the headers from vercel.json (production hosts swapped for the
// local stack's) and walks Chrome through the app, failing on any CSP violation or page error.
// Needs: `vite build --mode csp`, the local Supabase stack, and the API on VITE_API_URL.
// Run: pnpm check:csp
import { chromium } from 'playwright-core';
import { serveDist } from './serve-dist.mjs';

const server = serveDist();

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage();
const problems = [];
await page.addInitScript(() => {
  document.addEventListener('securitypolicyviolation', (e) =>
    console.error(`CSP violation: ${e.violatedDirective} blocked ${e.blockedURI || 'inline code'}`),
  );
});
page.on(
  'console',
  (msg) => msg.type() === 'error' && problems.push(`${page.url()}: ${msg.text()}`),
);
page.on('pageerror', (err) => problems.push(`${page.url()}: ${err.message}`));

const base = 'http://localhost:5173';
const visit = async (path, check) => {
  await page.goto(base + path, { waitUntil: 'networkidle' });
  await check();
  console.log(`ok  ${path}`);
};

try {
  // the landing's 3D scene: Three.js starts on the first interaction, under the CSP
  await visit('/', async () => {
    await page.getByRole('heading', { level: 1 }).waitFor();
    await page.mouse.move(400, 300);
    await page.locator('main canvas').waitFor({ timeout: 20_000 });
    await page.waitForTimeout(1500);
  });
  await visit('/signup', () => page.getByRole('button', { name: 'Create Account' }).waitFor());
  await visit('/reset-password', () =>
    page.getByRole('button', { name: 'Send Reset Link' }).waitFor(),
  );
  await visit('/auth/confirm?token_hash=x&type=email', () =>
    page.getByRole('button', { name: 'Confirm My Email' }).waitFor(),
  );
  await visit('/no-such-page', () =>
    page.getByRole('heading', { name: 'Page Not Found' }).waitFor(),
  );
  // sign in as a seed student: Supabase Auth, then the API, both under the CSP
  await visit('/login', async () => {
    await page.getByLabel('Email').fill('student1@studium.test');
    await page.getByLabel('Password').fill('Sapere-aude-local');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL(`${base}/study`);
    await page.getByText('Welcome back, Livia Drusilla.').waitFor();
  });
  // a course page with its 3D book, then the chat: realtime over a websocket under the CSP
  const seedCourse = '/courses/c0000000-0000-4000-8000-000000000001';
  await visit(seedCourse, () => page.getByRole('link', { name: 'Chat' }).waitFor());
  await visit(`${seedCourse}/chat`, async () => {
    await page.getByRole('heading', { name: 'Course Chat' }).waitFor();
    await page.waitForTimeout(1500);
  });
  await visit('/study', async () => {
    await page
      .getByRole('button', { name: /Switch to (dark|light) theme/ })
      .first()
      .click();
    await page.waitForTimeout(400);
  });
} finally {
  await browser.close();
  server.close();
}

const real = problems.filter((p) => !p.includes('favicon'));
if (real.length) {
  console.error(`\n${real.length} problem(s):\n${real.join('\n')}`);
  process.exit(1);
}
console.log('\nNo CSP violations or page errors.');
