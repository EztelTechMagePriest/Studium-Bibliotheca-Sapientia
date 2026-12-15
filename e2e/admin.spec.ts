import { expect, test } from '@playwright/test';
import { createUser, seed, signIn } from './support';

test.beforeEach(async ({ page }) => {
  await signIn(page, seed.admin);
});

test('an admin switches a user between student and instructor', async ({ page }) => {
  const user = await createUser('student');
  await page.goto('/admin/users');
  await page.getByLabel('Search by name or email').fill(user.email);
  await expect(page.getByRole('row')).toHaveCount(2);
  const role = page.getByRole('row', { name: new RegExp(user.email) }).getByRole('combobox');
  await expect(role).toHaveValue('student');
  await role.selectOption('instructor');
  await expect(page.getByText(/is now an instructor/)).toBeVisible();
});

test('an admin cannot change their own role or delete themselves', async ({ page }) => {
  await page.goto('/admin/users');
  await page.getByLabel('Search by name or email').fill(seed.admin);
  await expect(page.getByRole('row')).toHaveCount(2);
  await expect(page.getByRole('cell', { name: seed.admin })).toBeVisible();
  await expect(page.getByRole('combobox', { name: /Role of/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Delete / })).toHaveCount(0);
});

test('deleting a user needs their email typed, and shows what goes with them', async ({ page }) => {
  const user = await createUser('instructor');
  await page.goto('/admin/users');
  await page.getByLabel('Search by name or email').fill(user.email);
  const row = page.getByRole('row', { name: new RegExp(user.email) });
  await expect(page.getByRole('row')).toHaveCount(2); // the header and this user, once the search applies
  await row.getByRole('button', { name: 'Delete E2E instructor' }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete this account?' });
  await expect(dialog.getByText(/This permanently removes/)).toBeVisible();
  const confirm = dialog.getByRole('button', { name: 'Delete Account' });
  await expect(confirm).toBeDisabled();
  await dialog.getByLabel(`Type ${user.email} to confirm`).fill(user.email);
  await confirm.click();
  await expect(page.getByText(/account was deleted/)).toBeVisible();
  await expect(page.getByRole('cell', { name: user.email })).toHaveCount(0);
});

test('the overview shows counts and newest items', async ({ page }) => {
  await page.goto('/admin');
  await expect(page.getByText('Users by role:')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Newest Courses' })).toBeVisible();
});
