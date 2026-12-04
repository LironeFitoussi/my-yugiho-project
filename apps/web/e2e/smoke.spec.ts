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

  test('the catalog finds cards and sets, and a set opens for tracking', async ({ page }) => {
    await page.goto('/catalog');
    await page.getByRole('searchbox', { name: 'Search' }).fill('pot of greed');
    await expect(page).toHaveURL(/q=pot\+of\+greed|q=pot%20of%20greed/);
    await page.getByRole('radio', { name: 'Grid view' }).click();
    await page.getByRole('button', { name: /Pot of Greed, MRD-125, Secret Rare/ }).click();
    await expect(page.getByRole('dialog').getByText('Pot of Greed').first()).toBeVisible();
    await page.keyboard.press('Escape');

    await page.getByLabel('Show').selectOption('owned');
    await expect(page.getByText(/^\d+ printings?$/)).toBeVisible();
    await page.reload();
    await expect(page.getByLabel('Show')).toHaveValue('owned');

    await page.getByRole('radio', { name: 'Sets' }).click();
    await page.getByRole('searchbox', { name: 'Search' }).fill('spell ruler');
    await page.getByRole('link', { name: /Spell Ruler \(sample\)/ }).click();
    await expect(page).toHaveURL(/\/sets\/srl$/);
    await expect(page.getByRole('heading', { name: 'Spell Ruler (sample)' })).toBeVisible();
  });

  test('valuation never counts unpriced copies as zero', async ({ page }) => {
    await page.goto('/valuation');
    await expect(page.getByRole('heading', { name: 'Valuation' })).toBeVisible();
    // The sample catalog has no prices: the value is unknown, not $0.00.
    await expect(page.getByText('No price data').first()).toBeVisible();
    await expect(page.locator('dl').getByText(/^0 of \d+$/)).toBeVisible();
    await expect(page.getByText(/count as unknown, not as zero/)).toBeVisible();
    await expect(page.getByText('$0.00')).toHaveCount(0);
    await page.getByRole('link', { name: 'Metal Raiders (sample)' }).click();
    await expect(page).toHaveURL(/\/sets\/mrd$/);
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

test('a user records copies of a printing by edition and condition', async ({ page }) => {
  await signIn(page, '44444444-4444-4444-8444-444444444444');
  await page.goto('/sets/srl/cards/srl-097-super_rare-unlimited-en');
  const editor = page.getByRole('form', { name: 'Add copies' });
  await editor.getByLabel('Edition').selectOption('first');
  await editor.getByLabel('Quantity').fill('2');
  await editor.getByRole('button', { name: 'Add copies' }).click();

  const row = page.getByRole('row', { name: /1st Edition\s+Near Mint/ });
  await expect(row).toContainText('2');
  await page.getByRole('button', { name: 'One more: 1st Edition, Near Mint' }).click();
  await expect(row).toContainText('3');

  await page.goto('/sets/srl');
  await expect(page.getByText(/^1 of \d+ · /)).toBeVisible();

  // Back on the card, remove the copies one by one; the lot disappears at zero.
  await page.goto('/sets/srl/cards/srl-097-super_rare-unlimited-en');
  for (let i = 0; i < 3; i++) {
    await page.getByRole('button', { name: 'One fewer: 1st Edition, Near Mint' }).click();
    await expect(page.getByRole('button', { name: /One (fewer|more)/ }).first()).toBeEnabled();
  }
  await expect(page.getByText('You do not own this printing yet.')).toBeVisible();
});

test('a pack from a box gets its share of the price and adds its cards', async ({ page }) => {
  // A fresh user each run: the e2e database keeps data between runs and projects.
  await signIn(page, crypto.randomUUID());
  await page.goto('/openings');
  await expect(page.getByText('No packs recorded yet')).toBeVisible();

  await page.getByRole('button', { name: 'Add a purchase' }).click();
  const purchase = page.getByRole('form', { name: 'Add a purchase' });
  await purchase.getByLabel('What did you buy').fill('Spell Ruler mini box');
  await purchase.getByLabel('Packs').fill('2');
  await purchase.getByLabel('Price paid').fill('10.01');
  await purchase.getByRole('button', { name: 'Save purchase' }).click();
  await expect(page.getByRole('row', { name: /Spell Ruler mini box.*0 of 2/ })).toBeVisible();
  await page.getByRole('link', { name: 'Record a pack' }).last().click();

  const form = page.getByRole('form', { name: 'Record a pack' });
  await expect(form.getByLabel('From a purchase')).toBeChecked();
  await form.getByRole('searchbox', { name: 'Set' }).fill('spell ruler');
  await form.getByRole('button', { name: /Spell Ruler \(sample\)/ }).click();
  await form.getByRole('searchbox', { name: 'Find a card in this set' }).fill('SRL-097');
  await form.getByRole('button', { name: /^Add .*SRL-097/ }).click();
  await form.getByLabel(/^Edition of/).selectOption('first');
  await form.getByRole('button', { name: 'Save pack' }).click();

  // 10.01 over 2 packs: the first pack carries the extra cent, 5.01; 5.01 / 9 cards = 0.56.
  await expect(page).toHaveURL(/\/openings\/[0-9a-f-]{36}$/);
  await expect(page.locator('dl').getByText('$5.01')).toBeVisible();
  await expect(page.locator('dl').getByText('$0.56')).toBeVisible();
  await expect(page.getByRole('table')).toContainText('1st Edition, Near Mint');

  await page.getByRole('button', { name: 'Remove this opening' }).click();
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(page).toHaveURL(/\/openings$/);
  await expect(page.getByText('No packs recorded yet')).toBeVisible();
  await expect(page.getByRole('row', { name: /Spell Ruler mini box.*0 of 2/ })).toBeVisible();
});

test('signed-out visitors are sent to login with the page they wanted', async ({ page }) => {
  await page.goto('/sets/mrd?view=binder');
  await expect(page).toHaveURL(/\/login\?redirect=/);
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
});
