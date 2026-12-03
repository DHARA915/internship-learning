
import { test, expect } from '@playwright/test';

test.describe('Registration Workflow', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Go to Register' }).click();
  });

  test('should register successfully with valid details', async ({ page }) => {
    await page.getByLabel('Full Name').fill('John Doe');
    await page.getByLabel('Email').fill('john@example.com');
    await page.getByLabel('Password').fill('Password123');

    await page.getByRole('button', { name: 'Register' ,exact: true,}).click();

    await expect(page.getByRole('status')).toHaveText(
      'Registration successful for John Doe!'
    );
  });

  test('should show validation errors for empty fields', async ({ page }) => {
    await page.getByRole('button', { name: 'Register' , exact: true, }).click();

    await expect(page.getByText('Name is required')).toBeVisible();
    await expect(page.getByText('Email is required')).toBeVisible();
    await expect(page.getByText('Password is required')).toBeVisible();
  });

  test('should show an error for invalid email', async ({ page }) => {
    await page.getByLabel('Full Name').fill('John Doe');
    await page.getByLabel('Email').fill('invalid-email');
    await page.getByLabel('Password').fill('Password123');

    await page.getByRole('button', { name: 'Register', exact: true, }).click();

    await expect(
      page.getByText('Please enter a valid email')
    ).toBeVisible();
  });

  test('should show an error for a short password', async ({ page }) => {
    await page.getByLabel('Full Name').fill('John Doe');
    await page.getByLabel('Email').fill('john@example.com');
    await page.getByLabel('Password').fill('12345');

    await page.getByRole('button', { name: 'Register' , exact: true, }).click();

    await expect(
      page.getByText('Password must be at least 8 characters')
    ).toBeVisible();
  });
});
