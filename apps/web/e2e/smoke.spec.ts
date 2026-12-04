import { expect, test } from '@playwright/test';
import { signIn } from './session';

test.describe('signed in', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page);
  });

  test('collections → set → quick view → card deep link survives a refresh', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/collections$/);
    await expect(page.getByText('2 of 5 · 40.00%')).toBeVisible();
    await expect(page.getByText(/Sample data for development/)).toBeVisible();

    await page.getByRole('link', { name: /Metal Raiders/ }).click();
    await expect(page).toHaveURL(/\/sets\/mrd$/);
    await expect(page.getByRole('heading', { name: 'Metal Raiders (sample)' })).toBeVisible();
    // The view preference is saved per user, so pick the grid explicitly.
    await page.getByRole('radio', { name: 'Grid view' }).click();

    await page.getByRole('button', { name: /Pot of Greed, MRD-125, Secret Rare/ }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('No price data for this printing yet.')).toBeVisible();
    await dialog.getByRole('link', { name: 'Open full card page' }).click();

    await expect(page).toHaveURL(/\/sets\/mrd\/cards\/mrd-125-secret_rare-unlimited-en$/);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Pot of Greed' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Other printings' })).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL(/\/sets\/mrd(\?view=grid)?$/);
  });

  test('filters survive a view switch and a reload', async ({ page }) => {
    await page.goto('/sets/lob');
    await page.getByLabel('Show').selectOption('owned');
    await expect(page).toHaveURL(/ownership=owned/);
    await page.getByRole('radio', { name: 'Binder view' }).click();
    await page.getByRole('radio', { name: 'Table view' }).click();
    await expect(page).toHaveURL(/view=table/);
    await page.reload();
    await expect(page.getByLabel('Show')).toHaveValue('owned');
    await expect(page.getByRole('table')).toBeVisible();
    await expect(page.getByRole('table').getByText('Missing')).toHaveCount(0);
  });

  test('tracking a set adds it to the home page and untracking removes it', async ({ page }) => {
    await page.goto('/sets/srl');
    await page.getByRole('button', { name: 'Tracking' }).click();
    await expect(page.getByRole('button', { name: 'Track this set' })).toBeVisible();
    await page.goto('/collections');
    await expect(page.getByRole('link', { name: /Spell Ruler/ })).toHaveCount(0);

    await page.goto('/sets/srl');
    await page.getByRole('button', { name: 'Track this set' }).click();
    await expect(page.getByRole('button', { name: 'Tracking' })).toBeVisible();
    await page.goto('/collections');
    await expect(page.getByRole('link', { name: /Spell Ruler/ })).toBeVisible();
  });

  test('signing out returns to the login page', async ({ page }) => {
    await page.goto('/settings');
    await expect(page.getByText('e2e@example.test')).toBeVisible();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/login$/);
  });

  test('unknown routes show a not-found page', async ({ page }) => {
    await page.goto('/sets/mrd/cards/does-not-exist');
    await expect(page.getByText('Page not found')).toBeVisible();
  });
});

test('a new user sees an empty collection, not someone else’s', async ({ page }) => {
  await signIn(page, '33333333-3333-4333-8333-333333333333');
  await page.goto('/collections');
  await expect(page.getByText('You are not tracking any sets yet')).toBeVisible();
  await page.goto('/sets/lob');
  await expect(page.getByText('0 of 12 · 0.00%')).toBeVisible();
});

test('signed-out visitors are sent to login with the page they wanted', async ({ page }) => {
  await page.goto('/sets/mrd?view=binder');
  await expect(page).toHaveURL(/\/login\?redirect=/);
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
});
