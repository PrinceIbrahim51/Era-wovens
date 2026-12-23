// =====================================================================================================
// LEGACY (disabled 2026-12-23) — end-to-end tests for the backend checkout (COD, bulk bag, order tracking)
// Kept for reference at the owner's request; it does not run. The live site now uses the Order-now
// flow (browser bag → /order → email + WhatsApp to the owner). To restore: uncomment this block and
// remove the new implementation below it.
// =====================================================================================================
// import { expect, test } from '@playwright/test';
//
// test('browse, filter and open a product @mobile', async ({ page }) => {
//   await page.goto('/');
//   await expect(page.getByRole('heading', { level: 1 })).toContainText('Woven for the moments');
//   await page.goto('/collections/handloom-cottons');
//   await expect(page.getByRole('heading', { level: 1, name: 'Handloom Cottons' })).toBeVisible();
//   await page.goto('/collections/handloom-cottons?color=blue');
//   await expect(page.getByText(/\d+ styles?/).first()).toBeVisible();
//   await page.getByRole('link', { name: 'Kora Check Handloom Cotton' }).first().click();
//   await expect(page.getByRole('heading', { level: 1, name: 'Kora Check Handloom Cotton' })).toBeVisible();
//   await expect(page.getByText('Inclusive of GST. Shipping calculated at checkout.')).toBeVisible();
// });
//
// test('search finds by colour and handles no results', async ({ page }) => {
//   await page.goto('/search?q=maroon');
//   await expect(page.getByRole('heading', { name: /Results for/ })).toBeVisible();
//   await expect(page.locator('article').first()).toBeVisible();
//   await page.goto('/search?q=zzzznotathing');
//   await expect(page.getByText('No styles match these filters').first()).toBeVisible();
// });
//
// test('guest COD checkout places exactly one confirmed order', async ({ page }) => {
//   await page.goto('/products/mitti-block-print-cotton');
//   await page.getByRole('button', { name: 'Increase quantity' }).first().click();
//   await page.getByRole('button', { name: 'Add to bag' }).first().click();
//   await expect(page.getByText('Added to your bag')).toBeVisible();
//
//   await page.goto('/cart');
//   await expect(page.getByRole('heading', { name: 'Mitti Block-Print Cotton' })).toBeVisible();
//   await page.getByRole('link', { name: 'Checkout' }).click();
//
//   await page.getByLabel('Full name').fill('Asha Rao');
//   await page.getByLabel('Email', { exact: true }).fill('asha.e2e@example.com');
//   // Unique number per run: COD limits pending orders per phone (by design).
//   await page.getByLabel('Mobile number').fill(`9${String(Date.now()).slice(-9)}`);
//   await page.getByLabel('House / flat and street').fill('12 MG Road');
//   await page.getByLabel('City').fill('Bengaluru');
//   await page.getByLabel('State / UT').selectOption('Karnataka');
//   await page.getByLabel('PIN code', { exact: true }).fill('560001');
//   await expect(page.getByText('Includes GST of')).toBeVisible();
//
//   await page.getByLabel('Coupon code').fill('NOPE');
//   await page.getByRole('button', { name: 'Apply' }).click();
//   await expect(page.getByText('This coupon code is not valid.')).toBeVisible();
//
//   await page.getByRole('radio', { name: /Cash on delivery/ }).check();
//   await expect(page.getByText('COD fee').first()).toBeVisible();
//   await page.getByRole('button', { name: 'Place COD order' }).click();
//
//   await expect(page.getByRole('heading', { name: 'Your order is confirmed' })).toBeVisible({ timeout: 20_000 });
//   await expect(page.getByText(/ERA-\d{6}-[A-Z0-9]{6}/).first()).toBeVisible();
//   await expect(page.getByText('Cash on delivery accepted')).toBeVisible();
//
//   await page.goto('/cart');
//   await expect(page.getByText('Your bag is empty')).toBeVisible();
//   await page.goto('/orders');
//   await expect(page.getByText(/ERA-\d{6}-[A-Z0-9]{6}/).first()).toBeVisible();
// });
//
// test('bulk bag enforces the 10-piece minimum', async ({ page }) => {
//   await page.goto('/products/kora-check-handloom');
//   const bulkQty = page.getByRole('textbox', { name: 'Bulk quantity' });
//   await bulkQty.fill('4');
//   await page.getByRole('button', { name: 'Add 4 to bulk order' }).click();
//   await expect(page.getByText('Added 4 to your bulk order')).toBeVisible();
//   await page.goto('/cart?type=bulk');
//   await expect(page.getByText('4 / 10 pieces')).toBeVisible();
//   await expect(page.getByRole('button', { name: 'Checkout' })).toBeDisabled();
//   await page.getByLabel(/Quantity for/).selectOption('10');
//   await expect(page.getByText('10 / 10 pieces')).toBeVisible();
//   await expect(page.getByRole('link', { name: 'Checkout' })).toBeVisible();
// });
//
// test('invalid PIN code and unknown pages show helpful states', async ({ page }) => {
//   await page.goto('/products/does-not-exist');
//   await expect(page.getByRole('heading', { name: 'We couldn’t find that page' })).toBeVisible();
//   await page.goto('/track');
//   await page.getByLabel('Order number').fill('ERA-000000-AAAAAA');
//   await page.getByLabel('Email').fill('nobody@example.com');
//   await page.getByRole('button', { name: 'Track order' }).click();
//   await expect(page.getByText('We couldn’t find an order with those details.')).toBeVisible();
// });
// ===================================================================================================== END LEGACY

import { expect, test } from '@playwright/test';

// Order-now flow. Runs against `pnpm start` with OWNER_WHATSAPP_NUMBER / OWNER_EMAIL / RESEND_API_KEY set
// (point RESEND_API_URL at a local stub in tests so no real email is sent).

test('browse, open a product and see its price @mobile', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.goto('/collections/all');
  await expect(page.getByText(/\d+ styles?/).first()).toBeVisible();
  const first = page.locator('article h3 a').first();
  const name = (await first.textContent())!.trim();
  await first.click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  await expect(page.getByText('/ piece').first()).toBeVisible();
});

test('order now: bag → order form → email + WhatsApp link', async ({ page, context }) => {
  await page.goto('/collections/all');
  await page.locator('article h3 a').first().click();
  // Order-wide minimum (10 sarees, any designs): add 9 first and check the bag blocks ordering.
  await page.getByRole('textbox', { name: 'Quantity' }).fill('9');
  await page.getByRole('button', { name: /^Add (\d+ )?to bag$|^Add to bag$/ }).first().click();
  await expect(page.getByText(/Added \d+ to your bag/)).toBeVisible();
  await page.goto('/cart');
  await expect(page.getByText('9 / 10 sarees')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Order now' })).toBeDisabled();
  await page.getByRole('spinbutton').first().fill('10');
  await expect(page.getByText('Minimum reached — you can order now.')).toBeVisible();

  await page.goto('/cart');
  await expect(page.getByText(/Subtotal \(\d+ pieces?\)/)).toBeVisible();
  await page.getByRole('link', { name: 'Order now' }).click();
  await expect(page).toHaveURL(/\/order$/);

  // client-side validation
  await page.getByRole('button', { name: 'Order now' }).click();
  await expect(page.getByText('Enter a 10-digit Indian mobile number.')).toBeVisible();

  await page.getByLabel('Full name').fill('Asha Rao');
  await page.getByLabel('Mobile / WhatsApp number').fill('9876543210');
  await page.getByLabel('Email').fill('asha.e2e@example.com');
  await page.getByLabel('House / flat, street and area').fill('12 MG Road, Indiranagar');
  await page.getByLabel('City').fill('Bengaluru');
  await page.getByLabel('State / UT').selectOption('Karnataka');
  await page.getByLabel('PIN code').fill('560001');

  // Serve wa.me locally so the test never reaches WhatsApp (and works offline).
  await context.route('https://wa.me/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<p>WhatsApp stub</p>' }));
  // Capture the FormSubmit email relay instead of sending a real email.
  const relayed: Record<string, string>[] = [];
  await context.route('https://formsubmit.co/**', async (r) => {
    relayed.push(JSON.parse(r.request().postData() ?? '{}'));
    await r.fulfill({ status: 200, contentType: 'application/json', body: '{"success":"true","message":"The form was submitted successfully."}' });
  });
  const popup = context.waitForEvent('page', { timeout: 10_000 }).catch(() => null);
  await page.getByRole('button', { name: 'Order now' }).click();
  await expect(page.getByRole('heading', { name: 'Thank you!' })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/ERA-\d{6}-[0-9A-F]{6}/).first()).toBeVisible();
  const wa = page.getByRole('link', { name: 'Send order on WhatsApp' });
  await expect(wa).toHaveAttribute('href', /^https:\/\/wa\.me\/\d{10,15}\?text=.*New%20order%20ERA-/);
  await expect(page.getByText('We also emailed your order to our team.')).toBeVisible();
  if (!process.env.E2E_EXPECT_RESEND) {
    expect(relayed).toHaveLength(1);
    expect(relayed[0]!['Order reference']).toMatch(/^ERA-/);
    expect(relayed[0]!['Customer name']).toBe('Asha Rao');
    expect(relayed[0]!['Total pieces']).toBe('10');
    expect(relayed[0]!.Sarees).toContain('× 10');
    expect(relayed[0]!._subject).toContain('New order ERA-');
  }
  const opened = await popup;
  expect(opened, 'WhatsApp should open in a new tab').not.toBeNull();
  expect(opened!.url()).toMatch(/^https:\/\/wa\.me\/\d+\?text=/);

  await page.goto('/cart');
  await expect(page.getByText('Your bag is empty')).toBeVisible();
});

test('legacy checkout and tracking pages redirect to the new flow', async ({ page }) => {
  await page.goto('/checkout');
  await expect(page).toHaveURL(/\/order$/);
  await page.goto('/track');
  await expect(page).toHaveURL(/\/orders$/);
  await expect(page.getByRole('heading', { name: 'Your orders' })).toBeVisible();
});

test('unknown pages show the not-found state', async ({ page }) => {
  await page.goto('/products/does-not-exist');
  await expect(page.getByRole('heading', { name: 'We couldn’t find that page' })).toBeVisible();
});
