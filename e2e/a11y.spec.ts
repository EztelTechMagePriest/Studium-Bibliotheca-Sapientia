// WCAG 2.2 AA checks (docs/REQUIREMENTS.md): axe on every main screen in both themes, keyboard
// paths, reduced motion, and no sideways scrolling at 320 px.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { seed, signIn } from './support';

const pages: { who?: string; paths: string[] }[] = [
  {
    paths: [
      '/',
      '/courses',
      `/courses/${seed.course}`,
      '/login',
      '/signup',
      '/reset-password',
      '/no-such-page',
    ],
  },
  {
    who: seed.student,
    paths: [
      '/study',
      '/study/grades',
      `/courses/${seed.course}/assignments`,
      `/courses/${seed.course}/chat`,
      `/courses/${seed.course}/live`,
      '/profile',
    ],
  },
  {
    who: seed.instructor,
    paths: [
      '/teach',
      '/teach/grading',
      `/teach/courses/${seed.course}`,
      `/teach/courses/${seed.course}/lectures`,
    ],
  },
  { who: seed.admin, paths: ['/admin', '/admin/users', '/admin/content'] },
];

async function useTheme(page: Page, theme: 'light' | 'dark') {
  await page.addInitScript((t) => localStorage.setItem('theme', t), theme);
}

/** Waits for the page's content, not its skeleton. */
async function settle(page: Page) {
  await page.locator('main h1').first().waitFor();
  await expect(page.locator('main [aria-hidden].animate-pulse')).toHaveCount(0);
  // entrances fade in; contrast is measured once they have finished
  await page.waitForFunction(() =>
    document.getAnimations().every((anim) => anim.playState !== 'running'),
  );
}

for (const theme of ['light', 'dark'] as const) {
  for (const { who, paths } of pages) {
    test(`axe: ${who ?? 'visitor'} pages, ${theme} theme`, async ({ page }) => {
      await useTheme(page, theme);
      if (who) await signIn(page, who);
      for (const path of paths) {
        await page.goto(path);
        await settle(page);
        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          // the 3D canvas is hidden from assistive technology on purpose
          .exclude('canvas')
          .analyze();
        const found = results.violations.map(
          (v) => `${path}: ${v.id} (${v.nodes.length}) ${v.nodes[0]?.target.join(' ')}`,
        );
        expect(found, found.join('\n')).toEqual([]);
      }
    });
  }
}

test('the skip link comes first and moves focus to the content', async ({ page }) => {
  await page.goto('/courses');
  await settle(page);
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to content' });
  await expect(skip).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#main$/);
});

test('a dialog opens from the keyboard, closes on Escape and returns focus', async ({ page }) => {
  await signIn(page, seed.instructor);
  const create = page.getByRole('button', { name: 'Create Course' }).first();
  await create.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Create Course' });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(create).toBeFocused();
});

test('a new page moves focus to its title', async ({ page }) => {
  await page.goto('/');
  await settle(page);
  await page.getByRole('link', { name: 'Browse Courses' }).click();
  await expect(page.getByRole('heading', { name: 'Course Catalog' })).toBeFocused();
});

test('reduced motion shows the still image instead of 3D', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('main img[src*="/images/study-"]')).toBeVisible();
  await page.waitForTimeout(2500);
  await expect(page.locator('main canvas')).toHaveCount(0);
});

test.describe('at 320 px wide', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  const noSidewaysScroll = async (page: Page, path: string) => {
    await page.goto(path);
    await settle(page);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow, `${path} scrolls sideways by ${overflow}px`).toBeLessThanOrEqual(0);
  };

  test('visitor pages fit', async ({ page }) => {
    for (const path of ['/', '/courses', `/courses/${seed.course}`, '/login', '/signup'])
      await noSidewaysScroll(page, path);
  });

  test('signed-in pages fit, and the menu opens', async ({ page }) => {
    await signIn(page, seed.admin);
    for (const path of ['/admin', '/admin/users', '/teach', `/teach/courses/${seed.course}`])
      await noSidewaysScroll(page, path);
    await page.getByRole('button', { name: 'Open menu' }).click();
    await expect(page.locator('#mobile-menu').getByRole('link', { name: 'Catalog' })).toBeVisible();
  });
});
