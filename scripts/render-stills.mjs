// Saves the landing scene's fallback images (one per theme) to public/images/.
// Needs the dev server: pnpm dev, then pnpm render:stills
import { writeFileSync, mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
mkdirSync('public/images', { recursive: true });
try {
  for (const theme of ['light', 'dark']) {
    const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
    await page.addInitScript((t) => localStorage.setItem('theme', t), theme);
    await page.goto('http://localhost:5173/dev/still');
    await page.waitForSelector('body[data-still-ready="yes"]', { timeout: 30_000 });
    const dataUrl = await page.$eval('#still canvas', (canvas) =>
      canvas.toDataURL('image/webp', 0.8),
    );
    const bytes = Buffer.from(dataUrl.split(',')[1], 'base64');
    writeFileSync(`public/images/study-${theme}.webp`, bytes);
    console.log(`study-${theme}.webp  ${(bytes.length / 1024).toFixed(1)} KB`);
    await page.close();
  }
} finally {
  await browser.close();
}
