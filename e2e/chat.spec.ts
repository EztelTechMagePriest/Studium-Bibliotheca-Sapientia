import { expect, test } from '@playwright/test';
import { seed, signIn, tag } from './support';

const chat = `/courses/${seed.course}/chat`;

test('a message reaches another member live, without a reload', async ({ browser }) => {
  const student = await (await browser.newContext()).newPage();
  const teacher = await (await browser.newContext()).newPage();
  await signIn(student, seed.student);
  await signIn(teacher, seed.instructor);
  await student.goto(chat);
  await teacher.goto(chat);
  await expect(student.getByRole('heading', { name: 'Course Chat' })).toBeVisible();

  const text = `E2E live ${tag()}`;
  const box = teacher.getByRole('textbox', { name: 'Message' });
  await box.fill(text);
  await box.press('Enter');
  await expect(student.getByText(text, { exact: true })).toBeVisible({ timeout: 15_000 });
  await expect(teacher.getByText(text, { exact: true })).toBeVisible();
  await student.context().close();
  await teacher.context().close();
});

test('a message that fails to send can be tried again, and is posted once', async ({ page }) => {
  await signIn(page, seed.student);
  await page.goto(chat);
  await expect(page.getByRole('heading', { name: 'Course Chat' })).toBeVisible();

  // the first attempt fails as if the network dropped
  await page.route('**/api/v1/courses/*/chat', (route) =>
    route.request().method() === 'POST' ? route.abort() : route.fallback(),
  );
  const text = `E2E retry ${tag()}`;
  await page.getByRole('textbox', { name: 'Message' }).fill(text);
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByText('Not sent.')).toBeVisible();

  await page.unroute('**/api/v1/courses/*/chat');
  await page.getByRole('button', { name: 'Try Again' }).click();
  await expect(page.getByText('Not sent.')).toBeHidden();
  await page.reload();
  await expect(page.getByText(text, { exact: true })).toHaveCount(1);
});

test('chat is for members only', async ({ page }) => {
  await signIn(page, seed.outsider);
  await page.goto(chat);
  await expect(page.getByText('Enroll in this course to see this section.')).toBeVisible();
});
