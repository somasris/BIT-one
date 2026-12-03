import { expect, test } from '@playwright/test';

test.describe('BITone Web RBAC permission-aware routing', () => {
  test('unauthenticated user navigating to /roles is redirected to /login', async ({ page }) => {
    await page.goto('/roles');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('unauthenticated user navigating to /permissions is redirected to /login', async ({
    page,
  }) => {
    await page.goto('/permissions');
    await expect(page).toHaveURL(/\/login$/);
  });
});
