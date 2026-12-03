
import { test, expect } from '@playwright/test';

test.describe('Product CRUD Workflow', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('/');

        await page.getByRole('button', {
            name: 'Go to Products',
            exact: true,
        }).click();
    });

    // 1. Display products
    test('should display the initial product list', async ({ page }) => {
        await expect(
            page.getByRole('heading', { name: 'Laptop', exact: true })
        ).toBeVisible();

        await expect(
            page.getByRole('heading', { name: 'Mobile', exact: true })
        ).toBeVisible();
    });

    // 2. Create product
    test('should create a new product', async ({ page }) => {
        await page.getByLabel('Product Name').fill('Keyboard');
        await page.getByLabel('Product Price').fill('100');

        await page.getByRole('button', {
            name: 'Add Product',
            exact: true,
        }).click();

        await expect(
            page.getByRole('heading', { name: 'Keyboard', exact: true })
        ).toBeVisible();
    });

    // 3. Validate product form

    test('should show validation error for empty product fields', async ({ page }) => {
        await page.getByRole('button', {
            name: 'Add Product',
            exact: true,
        }).click();

        await expect(
            page.getByRole('alert')
        ).toHaveText('Please enter a valid product name and price');
    });


    // 4. Update product
    test('should update an existing product', async ({ page }) => {
        await page.getByRole('button', {
            name: 'Edit Laptop',
            exact: true,
        }).click();

        await page.getByLabel('Product Name').fill('Gaming Laptop');
        await page.getByLabel('Product Price').fill('1500');

        await page.getByRole('button', {
            name: 'Update Product',
            exact: true,
        }).click();

        await expect(
            page.getByRole('heading', {
                name: 'Gaming Laptop',
                exact: true,
            })
        ).toBeVisible();
    });

    // 5. Delete product
    test('should delete an existing product', async ({ page }) => {
        await page.getByRole('button', {
            name: 'Delete Laptop',
            exact: true,
        }).click();

        await expect(
            page.getByRole('heading', {
                name: 'Laptop',
                exact: true,
            })
        ).not.toBeVisible();
    });
});
