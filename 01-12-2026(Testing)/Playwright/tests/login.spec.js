
import { test, expect } from '@playwright/test';

// Exercise 1: Login and Logout

test('Login with valid credentials', async ({ page }) => {
  await page.goto('/');

  await page.getByLabel('Email', { exact: true }).fill('employee@example.com');
  await page.getByLabel('Password', { exact: true }).fill('Password@123');

  await page.getByRole('button', { name: 'Login', exact: true }).click();

  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
});

test('Login with invalid credentials', async ({ page }) => {
  await page.goto('/');

  await page.getByLabel('Email', { exact: true }).fill('wrong@example.com');
  await page.getByLabel('Password', { exact: true }).fill('wrongpassword');

  await page.getByRole('button', { name: 'Login', exact: true }).click();

  await expect(page.getByRole('alert')).toHaveText('Invalid email or password');
  await expect(page.getByRole('heading', { name: 'Login' })).toBeVisible();
});

test('Logout after successful login', async ({ page }) => {
  await page.goto('/');

  await page.getByLabel('Email', { exact: true }).fill('employee@example.com');
  await page.getByLabel('Password', { exact: true }).fill('Password@123');

  await page.getByRole('button', { name: 'Login', exact: true }).click();

  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();

  await page.getByRole('button', { name: 'Logout' }).click();

  await expect(page.getByRole('heading', { name: 'Login' })).toBeVisible();
});

// Exercise 2: Registration

test('Register with valid data', async ({ page }) => {
  await page.goto('/');

  await page.getByRole('button', { name: 'Go to Register' }).click();

  await page.getByLabel('Name', { exact: true }).fill('Dhara Patel');
  await page.getByLabel('Email', { exact: true }).fill('dhara@example.com');
  await page.getByLabel('Password', { exact: true }).fill('Password@123');
  await page.getByLabel('Confirm Password').fill('Password@123');

  await page.getByRole('button', { name: 'Register' }).click();

  await expect(page.getByRole('status')).toHaveText('Registration successful');
});

test('Register with mismatched passwords', async ({ page }) => {
  await page.goto('/');

  await page.getByRole('button', { name: 'Go to Register' }).click();

  await page.getByLabel('Name', { exact: true }).fill('Dhara Patel');
  await page.getByLabel('Email', { exact: true }).fill('dhara@example.com');
  await page.getByLabel('Password', { exact: true }).fill('Password@123');
  await page.getByLabel('Confirm Password').fill('WrongPassword@123');

  await page.getByRole('button', { name: 'Register' }).click();

  await expect(page.getByRole('status')).toHaveText('Passwords do not match');
});

// Exercise 3: Required Field Validation

test('Login email field is required', async ({ page }) => {
  await page.goto('/');

  await page.getByLabel('Password', { exact: true }).fill('Password@123');
  await page.getByRole('button', { name: 'Login', exact: true }).click();

  await expect(page.getByLabel('Email', { exact: true })).toBeFocused();
});

test('Login password field is required', async ({ page }) => {
  await page.goto('/');

  await page.getByLabel('Email', { exact: true }).fill('employee@example.com');
  await page.getByRole('button', { name: 'Login', exact: true }).click();

  await expect(page.getByLabel('Password', { exact: true })).toBeFocused();
});

test('Registration name field is required', async ({ page }) => {
  await page.goto('/');

  await page.getByRole('button', { name: 'Go to Register' }).click();

  await page.getByLabel('Email', { exact: true }).fill('dhara@example.com');
  await page.getByLabel('Password', { exact: true }).fill('Password@123');
  await page.getByLabel('Confirm Password').fill('Password@123');

  await page.getByRole('button', { name: 'Register' }).click();

  await expect(page.getByLabel('Name', { exact: true })).toBeFocused();
});

test('Registration email field is required', async ({ page }) => {
  await page.goto('/');

  await page.getByRole('button', { name: 'Go to Register' }).click();

  await page.getByLabel('Name', { exact: true }).fill('Dhara Patel');
  await page.getByLabel('Password', { exact: true }).fill('Password@123');
  await page.getByLabel('Confirm Password').fill('Password@123');

  await page.getByRole('button', { name: 'Register' }).click();

  await expect(page.locator('#register-email')).toBeFocused();
});

test('Registration password field is required', async ({ page }) => {
  await page.goto('/');

  await page.getByRole('button', { name: 'Go to Register' }).click();

  await page.getByLabel('Name', { exact: true }).fill('Dhara Patel');
  await page.getByLabel('Email', { exact: true }).fill('dhara@example.com');
  await page.getByLabel('Confirm Password').fill('Password@123');

  await page.getByRole('button', { name: 'Register' }).click();

  await expect(page.locator('#register-password')).toBeFocused();
});

test('Confirm password field is required', async ({ page }) => {
  await page.goto('/');

  await page.getByRole('button', { name: 'Go to Register' }).click();

  await page.getByLabel('Name', { exact: true }).fill('Dhara Patel');
  await page.getByLabel('Email', { exact: true }).fill('dhara@example.com');
  await page.getByLabel('Password', { exact: true }).fill('Password@123');

  await page.getByRole('button', { name: 'Register' }).click();

  await expect(page.getByLabel('Confirm Password')).toBeFocused();
});

// Exercise 4: Form Controls

test.describe('Exercise 4 - Form Controls', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');

    await page.getByLabel('Email', { exact: true }).fill('employee@example.com');
    await page.getByLabel('Password', { exact: true }).fill('Password@123');

    await page.getByRole('button', { name: 'Login', exact: true }).click();

    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();

    await page.getByRole('button', { name: 'Employee Details' }).click();
  });

  test('Select department from dropdown', async ({ page }) => {
    await page.getByLabel('Department').selectOption('IT');

    await expect(page.getByLabel('Department')).toHaveValue('IT');
  });

  test('Select employee skills', async ({ page }) => {
    await page.getByRole('checkbox', { name: 'React' }).check();
    await page.getByRole('checkbox', { name: 'Node.js' }).check();

    await expect(page.getByRole('checkbox', { name: 'React' })).toBeChecked();
    await expect(page.getByRole('checkbox', { name: 'Node.js' })).toBeChecked();
  });

  test('Select employment type', async ({ page }) => {
    await page.getByRole('radio', { name: 'Full-time' }).check();

    await expect(page.getByRole('radio', { name: 'Full-time' })).toBeChecked();
  });

  test('Select joining date', async ({ page }) => {
    await page.getByLabel('Joining Date').fill('2026-12-20');

    await expect(page.getByLabel('Joining Date')).toHaveValue('2026-12-20');
  });

  test('Submit employee details', async ({ page }) => {
    await page.getByLabel('Department').selectOption('IT');
    await page.getByRole('checkbox', { name: 'React' }).check();
    await page.getByRole('checkbox', { name: 'Node.js' }).check();
    await page.getByRole('radio', { name: 'Full-time' }).check();
    await page.getByLabel('Joining Date').fill('2026-12-20');

    page.on('dialog', async (dialog) => {
      await dialog.accept();
    });

    await page.getByRole('button', { name: 'Submit' }).click();
  });
});

// Exercise 5: User CRUD

test.describe('Exercise 5 - User CRUD', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');

    await page.getByLabel('Email', { exact: true }).fill('employee@example.com');
    await page.getByLabel('Password', { exact: true }).fill('Password@123');

    await page.getByRole('button', { name: 'Login', exact: true }).click();

    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();

    await page.getByRole('button', { name: 'User Management' }).click();
  });

  test('Create a new user', async ({ page }) => {
    await page.getByLabel('Name', { exact: true }).fill('Rahul Patel');
    await page.getByLabel('Email', { exact: true }).fill('rahul@example.com');

    await page.getByRole('button', { name: 'Add User' }).click();

    await expect(page.getByText('Rahul Patel')).toBeVisible();
    await expect(page.getByText('rahul@example.com')).toBeVisible();
  });

  test('Display users in user list', async ({ page }) => {
    await page.getByLabel('Name', { exact: true }).fill('Dhara Patel');
    await page.getByLabel('Email', { exact: true }).fill('dhara@example.com');

    await page.getByRole('button', { name: 'Add User' }).click();

    await expect(page.getByRole('heading', { name: 'User List' })).toBeVisible();
    await expect(page.getByText('Dhara Patel')).toBeVisible();
    await expect(page.getByText('dhara@example.com')).toBeVisible();
  });

  test('Update existing user', async ({ page }) => {
    await page.getByLabel('Name', { exact: true }).fill('Rahul Patel');
    await page.getByLabel('Email', { exact: true }).fill('rahul@example.com');

    await page.getByRole('button', { name: 'Add User' }).click();
    await page.getByRole('button', { name: 'Edit' }).click();

    await page.getByLabel('Name', { exact: true }).fill('Rahul Sharma');
    await page.getByRole('button', { name: 'Update User' }).click();

    await expect(page.getByText('Rahul Sharma')).toBeVisible();
    await expect(page.getByText('Rahul Patel')).toHaveCount(0);
  });

  test('Delete an existing user', async ({ page }) => {
    await page.getByLabel('Name', { exact: true }).fill('Rahul Patel');
    await page.getByLabel('Email', { exact: true }).fill('rahul@example.com');

    await page.getByRole('button', { name: 'Add User' }).click();
    await page.getByRole('button', { name: 'Delete' }).click();

    await expect(page.getByText('No users found')).toBeVisible();
  });

  test('Complete user CRUD workflow', async ({ page }) => {
    await page.getByLabel('Name', { exact: true }).fill('Amit Patel');
    await page.getByLabel('Email', { exact: true }).fill('amit@example.com');

    await page.getByRole('button', { name: 'Add User' }).click();

    await expect(page.getByText('Amit Patel')).toBeVisible();
    await expect(page.getByText('amit@example.com')).toBeVisible();

    await page.getByRole('button', { name: 'Edit' }).click();

    await page.getByLabel('Name', { exact: true }).fill('Amit Shah');
    await page.getByRole('button', { name: 'Update User' }).click();

    await expect(page.getByText('Amit Shah')).toBeVisible();

    await page.getByRole('button', { name: 'Delete' }).click();

    await expect(page.getByText('No users found')).toBeVisible();
  });
});

// Exercise 6: Search, Sorting and Pagination

test.describe('Exercise 6 - Search, Sorting and Pagination', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');

    await page.getByLabel('Email', { exact: true }).fill('employee@example.com');
    await page.getByLabel('Password', { exact: true }).fill('Password@123');

    await page.getByRole('button', { name: 'Login', exact: true }).click();

    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();

    await page.getByRole('button', { name: 'User Management' }).click();
  });

  async function createUser(page, name, email) {
    await page.getByLabel('Name', { exact: true }).fill(name);
    await page.getByLabel('Email', { exact: true }).fill(email);

    await page.getByRole('button', { name: 'Add User' }).click();
  }

  test('Search users by name', async ({ page }) => {
    await createUser(page, 'Rahul Patel', 'rahul@example.com');
    await createUser(page, 'Dhara Patel', 'dhara@example.com');

    await page.getByLabel('Search Users').fill('Rahul');

    await expect(page.getByText('Rahul Patel')).toBeVisible();
    await expect(page.getByText('Dhara Patel')).toHaveCount(0);
  });

  test('Search users by email', async ({ page }) => {
    await createUser(page, 'Rahul Patel', 'rahul@example.com');
    await createUser(page, 'Dhara Patel', 'dhara@example.com');

    await page.getByLabel('Search Users').fill('dhara@example.com');

    await expect(page.getByText('Dhara Patel')).toBeVisible();
    await expect(page.getByText('Rahul Patel')).toHaveCount(0);
  });

  test('Sort users alphabetically', async ({ page }) => {
    await createUser(page, 'Zoya Patel', 'zoya@example.com');
    await createUser(page, 'Amit Patel', 'amit@example.com');
    await createUser(page, 'Rahul Patel', 'rahul@example.com');

    const firstUser = page.locator('div.border.p-3.mb-2.rounded').first();

    await page.getByLabel('Sort by Name').selectOption('asc');
    await expect(firstUser).toContainText('Amit Patel');

    await page.getByLabel('Sort by Name').selectOption('desc');
    await expect(firstUser).toContainText('Zoya Patel');
  });

  test('Navigate between user pages', async ({ page }) => {
    for (let i = 1; i <= 7; i++) {
      await createUser(page, `User ${i}`, `user${i}@example.com`);
    }

    await expect(page.getByText('Page 1 of 3')).toBeVisible();
    await expect(page.getByText('User 1', { exact: true })).toBeVisible();
    await expect(page.getByText('User 4', { exact: true })).toHaveCount(0);

    await page.getByRole('button', { name: 'Next' }).click();

    await expect(page.getByText('Page 2 of 3')).toBeVisible();
    await expect(page.getByText('User 4', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Previous' }).click();

    await expect(page.getByText('Page 1 of 3')).toBeVisible();
  });
});

// Exercise 7: File Upload and Download

test.describe('Exercise 7 - File Upload and Download', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');

    await page.getByLabel('Email', { exact: true }).fill('employee@example.com');
    await page.getByLabel('Password', { exact: true }).fill('Password@123');

    await page.getByRole('button', { name: 'Login', exact: true }).click();

    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();

    await page.getByRole('button', { name: 'File Management' }).click();
  });

  test('should upload a file successfully', async ({ page }) => {
    await page.getByLabel('Upload File').setInputFiles('test-data/sample-upload.txt');

    await page.locator('button').filter({ hasText: 'Upload File' }).click();

    await expect(page.getByRole('status')).toHaveText('File uploaded successfully!');
  });

  test('should display the selected filename', async ({ page }) => {
    await page.getByLabel('Upload File').setInputFiles('test-data/sample-upload.txt');

    await expect(page.getByText('Selected file: sample-upload.txt')).toBeVisible();
  });

  test('should download the sample file', async ({ page }) => {
    const downloadPromise = page.waitForEvent('download');

    await page.getByRole('button', { name: 'Download Sample File' }).click();

    const download = await downloadPromise;

    expect(download.suggestedFilename()).toBe('sample.txt');
  });
});

// Exercise 8: Forgot Password and Reset Password

test.describe('Exercise 8 - Forgot Password and Reset Password', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');

    await page.getByRole('button', { name: 'Forgot Password?' }).click();
  });

  test('should open the Forgot Password page', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Forgot Password' })).toBeVisible();
  });

  test('should send password reset link successfully', async ({ page }) => {
    await page.getByLabel('Email').fill('employee@example.com');

    await page.getByRole('button', { name: 'Send Reset Link' }).click();

    await expect(page.getByRole('status')).toHaveText('Password reset link sent successfully!');
  });

  test('should navigate to Reset Password page', async ({ page }) => {
    await page.getByLabel('Email').fill('employee@example.com');

    await page.getByRole('button', { name: 'Send Reset Link' }).click();
    await page.getByRole('button', { name: 'Continue to Reset Password' }).click();

    await expect(page.getByRole('heading', { name: 'Reset Password' })).toBeVisible();
  });

  test('should show error when passwords do not match', async ({ page }) => {
    await page.getByLabel('Email').fill('employee@example.com');

    await page.getByRole('button', { name: 'Send Reset Link' }).click();
    await page.getByRole('button', { name: 'Continue to Reset Password' }).click();

    await page.getByLabel('New Password').fill('NewPassword@123');
    await page.getByLabel('Confirm Password').fill('DifferentPassword@123');

    await page.getByRole('button', { name: 'Reset Password' }).click();

    await expect(page.getByRole('status')).toHaveText('Passwords do not match');
  });

  test('should reset password successfully', async ({ page }) => {
    await page.getByLabel('Email').fill('employee@example.com');

    await page.getByRole('button', { name: 'Send Reset Link' }).click();
    await page.getByRole('button', { name: 'Continue to Reset Password' }).click();

    await page.getByLabel('New Password').fill('NewPassword@123');
    await page.getByLabel('Confirm Password').fill('NewPassword@123');

    await page.getByRole('button', { name: 'Reset Password' }).click();

    await expect(page.getByRole('status')).toHaveText('Password reset successful!');
  });
});

// Exercise 9: Role-Based Access Control

test.describe('Exercise 9 - Role-Based Access Control', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');

    await page.getByLabel('Email', { exact: true }).fill('employee@example.com');
    await page.getByLabel('Password', { exact: true }).fill('Password@123');

    await page.getByRole('button', { name: 'Login', exact: true }).click();

    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();

    await page.getByRole('button', { name: 'Role-Based Access' }).click();
  });

  test('should open Role-Based Access page', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Role-Based Access' })).toBeVisible();
    await expect(page.getByLabel('Select Role')).toBeVisible();
  });

  test('should allow Admin to access Admin Panel', async ({ page }) => {
    await page.getByLabel('Select Role').selectOption('admin');

    await page.getByRole('button', { name: 'Login', exact: true }).click();
    await page.getByRole('button', { name: 'Admin Panel' }).click();

    await expect(page.getByRole('heading', { name: 'Admin Panel' })).toBeVisible();
    await expect(page.getByText('Welcome, Admin! You have full access.')).toBeVisible();
  });

  test('should deny Employee access to Admin Panel', async ({ page }) => {
    await page.getByLabel('Select Role').selectOption('employee');

    await page.getByRole('button', { name: 'Login', exact: true }).click();
    await page.getByRole('button', { name: 'Admin Panel' }).click();

    await expect(page.getByRole('alert')).toHaveText('Access denied: Admin only!');
    await expect(page.getByRole('heading', { name: 'Protected Dashboard' })).toBeVisible();
  });

  test('should allow Employee to access Employee Panel', async ({ page }) => {
    await page.getByLabel('Select Role').selectOption('employee');

    await page.getByRole('button', { name: 'Login', exact: true }).click();
    await page.getByRole('button', { name: 'Employee Panel' }).click();

    await expect(page.getByRole('heading', { name: 'Employee Panel' })).toBeVisible();
    await expect(page.getByText('Welcome, Employee!')).toBeVisible();
  });

  test('should show error when no role is selected', async ({ page }) => {
    await page.getByRole('button', { name: 'Login', exact: true }).click();

    await expect(page.getByRole('alert')).toHaveText('Please select a role.');
  });

  test('should return to role selection after logout', async ({ page }) => {
    await page.getByLabel('Select Role').selectOption('admin');

    await page.getByRole('button', { name: 'Login', exact: true }).click();
    await page.getByRole('button', { name: 'Logout' }).click();

    await expect(page.getByRole('heading', { name: 'Role-Based Access' })).toBeVisible();
    await expect(page.getByLabel('Select Role')).toBeVisible();
  });
});

// Exercise 10: Responsive Layout Testing

test.describe('Exercise 10 - Responsive Layout Testing', () => {
  test('should display login page correctly on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });

    await page.goto('/');

    await expect(page.getByRole('heading', { name: 'Login' })).toBeVisible();
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByLabel('Password')).toBeVisible();

    await expect(page.getByRole('button', { name: 'Login', exact: true })).toBeVisible();
  });

  test('should display login page correctly on tablet', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });

    await page.goto('/');

    await expect(page.getByRole('heading', { name: 'Login' })).toBeVisible();
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByLabel('Password')).toBeVisible();

    await expect(page.getByRole('button', { name: 'Login', exact: true })).toBeVisible();
  });

  test('should display login page correctly on desktop', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });

    await page.goto('/');

    await expect(page.getByRole('heading', { name: 'Login' })).toBeVisible();
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByLabel('Password')).toBeVisible();

    await expect(page.getByRole('button', { name: 'Login', exact: true })).toBeVisible();
  });

  test('should allow login on mobile screen', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });

    await page.goto('/');

    await page.getByLabel('Email').fill('employee@example.com');
    await page.getByLabel('Password').fill('Password@123');

    await page.getByRole('button', { name: 'Login', exact: true }).click();

    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  });
});
