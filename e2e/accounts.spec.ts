import { expect, test } from '@playwright/test';
import { createUser, emailLink, password, seed, signIn, tag } from './support';

test('a visitor is sent to sign in and back to the page they wanted', async ({ page }) => {
  await page.goto('/teach/grading');
  await expect(page).toHaveURL('/login?next=%2Fteach%2Fgrading');
  await page.getByLabel('Email').fill(seed.instructor);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(page).toHaveURL('/teach/grading');
});

test('a wrong password says so without revealing more', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill(seed.student);
  await page.getByLabel('Password').fill('not-the-password');
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(page.getByText('That email and password do not match')).toBeVisible();
});

test('sign up, confirm by email, land on the right home', async ({ page }) => {
  const email = `e2e-${tag()}@studium.test`;
  await page.goto('/signup');
  await page.getByLabel('Name').fill('E2E Newcomer');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('E2E-password-123');
  await page.getByText('Student', { exact: true }).click();
  await page.getByRole('button', { name: 'Create Account' }).click();
  await expect(page.getByRole('heading', { name: 'Check Your Email' })).toBeVisible();

  await page.goto(await emailLink(email));
  // the token leaves the address bar before anything is done with it
  await expect(page).toHaveURL('/auth/confirm');
  await page.getByRole('button', { name: 'Confirm My Email' }).click();
  await expect(page).toHaveURL('/study');
});

test('reset a forgotten password by email', async ({ page }) => {
  const { email } = await createUser('student');
  await page.goto('/reset-password');
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Send Reset Link' }).click();
  await expect(page.getByText(/a link to reset its password is on its way/)).toBeVisible();

  await page.goto(await emailLink(email));
  await page.getByRole('button', { name: 'Choose a New Password' }).click();
  await page.getByLabel('New password', { exact: true }).fill('E2E-new-password-456');
  await page.getByLabel('Repeat the new password').fill('E2E-new-password-456');
  await page.getByRole('button', { name: 'Save Password' }).click();
  await expect(page).toHaveURL('/study');
});

test('a user without a role chooses one, once', async ({ page }) => {
  const { email } = await createUser();
  await signIn(page, email);
  await expect(page).toHaveURL('/welcome');
  await page.getByText('Instructor', { exact: true }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page).toHaveURL('/teach');
  await page.goto('/welcome');
  await expect(page).toHaveURL('/teach');
});

test('a student cannot open instructor or admin pages', async ({ page }) => {
  await signIn(page, seed.student);
  await page.goto('/teach');
  await expect(page).toHaveURL('/study');
  await page.goto('/admin/users');
  await expect(page).toHaveURL('/study');
});

test('the profile saves a name and time zone', async ({ page }) => {
  const { email } = await createUser('student');
  await signIn(page, email);
  await page.goto('/profile');
  await page.getByLabel('Name').fill('E2E Renamed');
  await page.getByLabel('Time zone').selectOption('Asia/Manila');
  await page.getByRole('button', { name: 'Save Profile' }).click();
  await expect(page.getByText('Profile saved')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Name')).toHaveValue('E2E Renamed');
});
