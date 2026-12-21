// Regression tests for screen bugs found in the Purchase and Invoices review (21 Dec 2026).
import { expect, test } from '@playwright/test';
import { api, issuedInvoice, today } from './helpers';

test('typing TDS keeps the amount received (review blocker 2)', async ({ page, request }) => {
  const id = await issuedInvoice(request);
  await page.goto(`/app/invoices/${id}`);
  await page.getByRole('button', { name: 'Record payment' }).first().click();
  const amount = page.locator('#pay-amount');
  await amount.fill('10000');
  await page.locator('#pay-tds').fill('2000');
  await expect(amount).toHaveValue(/10,?000/);
  await expect(page.getByText(/Goes on the invoice: ₹12,000/)).toBeVisible();
});

test('Esc on an open dropdown closes only the dropdown, not the dialog', async ({ page, request }) => {
  const id = await issuedInvoice(request);
  await page.goto(`/app/invoices/${id}`);
  await page.getByRole('button', { name: 'Record payment' }).first().click();
  await page.locator('#pay-amount').fill('1234');
  await page.locator('#pay-mode').focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('.modal-select__menu')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.modal-select__menu')).toHaveCount(0);
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.locator('#pay-amount')).toHaveValue(/1,?234/);
});

test('a payment received opens its own numbered page (review blocker 4)', async ({ page, request }) => {
  const id = await issuedInvoice(request);
  await api(request, 'POST', `/api/invoices/${id}/payments`, { amount: 20000, receivedOn: today(), mode: 'neft', reference: 'UTR-E2E' });
  await page.goto('/app/invoices/payments');
  await page.getByRole('row').filter({ hasText: '₹20,000.00' }).first().click();
  await expect(page).toHaveURL(/\/app\/invoices\/payments\/i\//);
  await expect(page.getByRole('heading', { name: /^PR-\d{4} · Asha Kulkarni/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Edit' })).toBeVisible();
});

test('a sent purchase order can be edited (review blocker 5)', async ({ page, request }) => {
  const { order } = await api<{ order: { id: string } }>(request, 'POST', '/api/purchase-orders', {});
  await api(request, 'PUT', `/api/purchase-orders/${order.id}`, { vendorName: 'Shree Hardware', vendorState: 'MH', orderDate: today(), items: [{ description: 'Hinges', unit: 'nos', quantity: 10, rate: 100, gstRate: 18 }] });
  await api(request, 'POST', `/api/purchase-orders/${order.id}/status`, { status: 'sent' });
  await page.goto(`/app/purchase/${order.id}`);
  await page.getByRole('button', { name: 'Edit' }).click();
  await expect(page.getByRole('button', { name: 'Save' })).toBeVisible();
});

test('the printed invoice counts a credit note once (review 2, blocker 2)', async ({ page, request }) => {
  const id = await issuedInvoice(request);
  await api(request, 'POST', `/api/invoices/${id}/payments`, { amount: 35400, receivedOn: today(), mode: 'neft' });
  const { invoice: cn } = await api<{ invoice: { id: string } }>(request, 'POST', `/api/invoices/${id}/credit-note`, {});
  await api(request, 'PUT', `/api/invoices/${cn.id}`, { clientName: 'Asha Kulkarni', placeOfSupply: 'MH', invoiceDate: today(), creditReason: 'deficiency', items: [{ description: 'Design fee reduced', hsnSac: '998391', unit: 'lumpsum', quantity: 1, rate: 20000, gstRate: 18 }] });
  await api(request, 'POST', `/api/invoices/${cn.id}/issue`, {});
  await page.goto(`/app/invoices/${id}/print`);
  const totals = page.locator('.print-totals');
  await expect(totals.getByRole('row').filter({ hasText: 'Paid' })).toContainText('₹35,400.00');
  await expect(totals.getByRole('row').filter({ hasText: /credit/i })).toContainText('₹23,600.00');
  await expect(totals.getByRole('row').filter({ hasText: /balance/i })).toContainText('₹0.00');
});

test('editing a paid invoice shows the new balance while editing (review 3)', async ({ page, request }) => {
  const id = await issuedInvoice(request);
  await api(request, 'POST', `/api/invoices/${id}/payments`, { amount: 59000, receivedOn: today(), mode: 'neft' });
  await page.goto(`/app/invoices/${id}`);
  await page.getByRole('button', { name: 'Edit' }).click();
  const rate = page.getByRole('textbox', { name: 'Rate 1' });
  await rate.fill('55000');
  // ₹55,000 + 18% = ₹64,900, of which ₹59,000 is paid.
  await expect(page.getByText(/Balance ₹5,900\.00/).first()).toBeVisible();
});

test('"Add to invoice" puts the unbilled expense on the draft at once (review 3)', async ({ page, request }) => {
  const { project } = await api<{ project: { id: string } }>(request, 'POST', '/api/projects', { name: 'Kharadi flat', clientName: 'Asha Kulkarni', siteAddress: 'Kharadi, Pune 411014' });
  await api(request, 'POST', '/api/expenses', { date: today(), projectId: project.id, costCode: 'Labour', description: 'Site cleaning', amount: 1200, mode: 'cash', paidThrough: 'Petty cash', billable: true });
  const { invoice } = await api<{ invoice: { id: string } }>(request, 'POST', '/api/invoices', { kind: 'tax', projectId: project.id });
  await page.goto(`/app/invoices/${invoice.id}`);
  await page.getByRole('button', { name: 'Add to invoice' }).click();
  await expect(page.getByRole('textbox', { name: 'Item 1' })).toHaveValue(/Site cleaning/);
});

test('dark mode stays set across pages and reloads (review 3)', async ({ page, request }) => {
  const id = await issuedInvoice(request);
  await page.goto('/app');
  await page.evaluate(() => localStorage.setItem('archcrm.colorMode', 'dark'));
  for (const url of ['/app/invoices', `/app/invoices/${id}`, `/app/invoices/${id}/print`, '/app/purchase', '/app/invoices']) {
    await page.goto(url);
    await page.waitForLoadState('networkidle');
  }
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-color-mode', 'dark');
  expect(await page.evaluate(() => localStorage.getItem('archcrm.colorMode'))).toBe('dark');
});
