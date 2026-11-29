import { expect, test } from '@playwright/test';

test('collections → set → quick view → card deep link survives a refresh', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/collections$/);
  await expect(page.getByText('2 of 5 · 40.00%')).toBeVisible();

  await page.getByRole('link', { name: /Metal Raiders/ }).click();
  await expect(page).toHaveURL(/\/sets\/mrd$/);
  await expect(page.getByRole('heading', { name: 'Metal Raiders (sample)' })).toBeVisible();

  await page.getByRole('button', { name: /Pot of Greed, MRD-125, Secret Rare/ }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('No price data for this printing yet.')).toBeVisible();
  await dialog.getByRole('link', { name: 'Open full card page' }).click();

  await expect(page).toHaveURL(/\/sets\/mrd\/cards\/mrd-mrd-125-secret_rare-en$/);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Pot of Greed' })).toBeVisible();
  await expect(page.getByText('Secret Rare').first()).toBeAttached();
  await expect(page.getByRole('heading', { name: 'Other printings' })).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/\/sets\/mrd$/);
});

test('filters survive a view switch and a reload', async ({ page }) => {
  await page.goto('/sets/lob');
  await page.getByLabel('Show').selectOption('owned');
  await expect(page).toHaveURL(/ownership=owned/);
  await page.getByRole('radio', { name: 'Table view' }).click();
  await expect(page).toHaveURL(/view=table/);
  await page.reload();
  await expect(page.getByLabel('Show')).toHaveValue('owned');
  await expect(page.getByRole('table')).toBeVisible();
  await expect(page.getByRole('table').getByText('Missing')).toHaveCount(0);
});

test('unknown routes show a not-found page', async ({ page }) => {
  await page.goto('/sets/mrd/cards/does-not-exist');
  await expect(page.getByText('Page not found')).toBeVisible();
});
