// Lighthouse on the production build (mobile, throttled, Lighthouse's defaults) for the pages with
// targets in docs/REQUIREMENTS.md: Performance 90+ and Accessibility 95+ on the landing and catalog.
// Needs: `vite build --mode csp`, the local Supabase stack and the API. Run: pnpm lighthouse
import lighthouse from 'lighthouse';
import { chromium } from 'playwright-core';
import { serveDist } from './serve-dist.mjs';

const pages = ['/', '/courses'];
const port = 9223;
const server = serveDist();
const browser = await chromium.launch({
  channel: 'chrome',
  args: [`--remote-debugging-port=${port}`],
});
let failed = false;
try {
  for (const path of pages) {
    const { lhr } = await lighthouse(`http://localhost:5173${path}`, {
      port,
      output: 'json',
      logLevel: 'error',
    });
    const score = (id) => Math.round(lhr.categories[id].score * 100);
    const metric = (id) => lhr.audits[id].displayValue;
    const [perf, a11y, best, seo] = ['performance', 'accessibility', 'best-practices', 'seo'].map(
      score,
    );
    console.log(
      `${path}\n  Performance ${perf}  Accessibility ${a11y}  Best practices ${best}  SEO ${seo}`,
    );
    console.log(
      `  LCP ${metric('largest-contentful-paint')}  CLS ${metric('cumulative-layout-shift')}  TBT ${metric('total-blocking-time')}  FCP ${metric('first-contentful-paint')}`,
    );
    for (const audit of Object.values(lhr.audits)) {
      if (
        audit.score !== null &&
        audit.score < 0.9 &&
        ['opportunity', 'metricSavings'].some((k) => k in audit || audit.details?.type === k)
      ) {
        console.log(
          `    to improve: ${audit.title}${audit.displayValue ? ` (${audit.displayValue})` : ''}`,
        );
      }
    }
    if (perf < 90 || a11y < 95) failed = true;
  }
} finally {
  await browser.close();
  server.close();
}
process.exit(failed ? 1 : 0);
