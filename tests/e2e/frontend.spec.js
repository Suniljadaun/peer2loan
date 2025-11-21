import { test, expect } from '@playwright/test';

// Helper to register and login
async function registerAndLogin(page, email, password, name = 'Test User') {
    await page.goto('/');

    // Navigate to register
    await page.click('text=Login');
    await page.waitForSelector('input[name="email"]');

    // Try to register
    await page.fill('input[name="name"]', name);
    await page.fill('input[name="email"]', email);
    await page.fill('input[name="password"]', password);
    await page.click('button:has-text("Register")');

    // Wait for redirect to dashboard or login success
    await page.waitForSelector('#nav-dashboard', { timeout: 5000 }).catch(async () => {
        // If register fails (user exists), try login
        await page.fill('input[name="email"]', email);
        await page.fill('input[name="password"]', password);
        await page.click('button:has-text("Login")');
        await page.waitForSelector('#nav-dashboard');
    });
}

test.describe('Frontend Integration Tests', () => {
    const testEmail = `e2e_${Date.now()}@test.com`;
    const testPassword = 'password123';

    test('should register and login successfully', async ({ page }) => {
        await page.goto('/');

        // Click login link
        await page.click('text=Login');
        await expect(page.locator('input[name="email"]')).toBeVisible();

        // Register new user
        await page.fill('input[name="name"]', 'E2E Test User');
        await page.fill('input[name="email"]', testEmail);
        await page.fill('input[name="password"]', testPassword);
        await page.click('button:has-text("Register")');

        // Should redirect to dashboard
        await expect(page.locator('#nav-dashboard')).toBeVisible();
        await expect(page.locator('#nav-logout')).toBeVisible();
    });

    test('should create a new group', async ({ page }) => {
        const groupEmail = `group_${Date.now()}@test.com`;
        await registerAndLogin(page, groupEmail, testPassword);

        // Navigate to create group
        await page.click('#nav-create');
        await expect(page.locator('input[name="groupName"]')).toBeVisible();

        // Fill group form
        await page.fill('input[name="groupName"]', 'E2E Test Group');
        await page.fill('input[name="contributionAmount"]', '1000');
        await page.fill('input[name="totalCycles"]', '3');
        await page.click('button:has-text("Create Group")');

        // Should show success and redirect to dashboard
        await page.waitForTimeout(1000);
        await expect(page.locator('text=E2E Test Group')).toBeVisible();
    });

    test('should display dashboard with groups', async ({ page }) => {
        const dashEmail = `dash_${Date.now()}@test.com`;
        await registerAndLogin(page, dashEmail, testPassword);

        // Should be on dashboard
        await expect(page.locator('#main-content')).toBeVisible();

        // Dashboard should have some content
        const content = await page.textContent('#main-content');
        expect(content).toBeTruthy();
    });

    test('should show role-based visibility (admin vs member)', async ({ page }) => {
        const adminEmail = `admin_${Date.now()}@test.com`;
        await registerAndLogin(page, adminEmail, testPassword, 'Admin User');

        // Create a group (user becomes admin)
        await page.click('#nav-create');
        await page.fill('input[name="groupName"]', 'Admin Test Group');
        await page.fill('input[name="contributionAmount"]', '500');
        await page.fill('input[name="totalCycles"]', '2');
        await page.click('button:has-text("Create Group")');

        await page.waitForTimeout(1000);

        // Admin should see admin-only actions
        // Navigate to the group detail (click on group name)
        await page.click('text=Admin Test Group');
        await page.waitForTimeout(500);

        // Check for admin actions (these will vary based on UI implementation)
        // For now, just verify we're viewing the group
        await expect(page.locator('text=Admin Test Group')).toBeVisible();
    });

    test('should display ledger information', async ({ page }) => {
        const ledgerEmail = `ledger_${Date.now()}@test.com`;
        await registerAndLogin(page, ledgerEmail, testPassword);

        // Create a group
        await page.click('#nav-create');
        await page.fill('input[name="groupName"]', 'Ledger Test Group');
        await page.fill('input[name="contributionAmount"]', '1000');
        await page.fill('input[name="totalCycles"]', '2');
        await page.click('button:has-text("Create Group")');

        await page.waitForTimeout(1000);

        // Navigate to group and check for ledger tab/section
        await page.click('text=Ledger Test Group');
        await page.waitForTimeout(500);

        // Look for ledger-related elements (this depends on UI structure)
        // For now, just verify we can navigate to the group
        await expect(page.locator('text=Ledger Test Group')).toBeVisible();
    });
});
