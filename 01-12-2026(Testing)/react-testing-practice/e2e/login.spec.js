
import { test, expect } from '@playwright/test';

test.describe('Login Workflow', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('should login successfully with valid credentials', async ({ page }) => {
    await page.getByLabel('Email').fill('test@example.com');

    await page.getByLabel('Password').fill('Password123');

    await page.getByRole('button', { name: 'Login' }).click();

    await expect(
      page.getByRole('status')
    ).toHaveText('Login successful!');
  });

  test('should show error for invalid credentials', async ({ page }) => {
    await page.getByLabel('Email').fill('wrong@example.com');

    await page.getByLabel('Password').fill('WrongPassword123');

    await page.getByRole('button', { name: 'Login' }).click();

    await expect(
      page.getByRole('alert')
    ).toHaveText('Invalid email or password');
  });

  test('should show validation errors for empty fields', async ({ page }) => {
    await page.getByRole('button', { name: 'Login' }).click();

    await expect(page.getByText('Email is required')).toBeVisible();

    await expect(page.getByText('Password is required')).toBeVisible();
  });
});
