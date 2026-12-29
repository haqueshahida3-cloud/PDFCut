import { expect, test } from 'playwright/test';
import { PDFDocument } from 'pdf-lib';

test('guides, existing text reflow, and the table workflow', async ({ page }) => {
  const doc = await PDFDocument.create();
  const input = doc.addPage([400, 500]);
  input.drawText('First text object', { x: 42, y: 220 });
  input.drawText('Second text object', { x: 180, y: 220 });
  await page.addInitScript(() => localStorage.setItem('pdfcut-settings',
    JSON.stringify({ state: { onboardingDone: true, language: 'en', animations: false }, version: 1 })));
  await page.goto('/');
  await page.locator('aside').getByRole('button', { name: 'Object editor', exact: true }).click();
  await page.getByLabel('Open PDF').setInputFiles({ name: 'test.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await doc.save()) });
  const object = page.getByRole('combobox', { name: 'Page object', exact: true });
  await expect(object.getByRole('option', { name: /First text object/ })).toHaveCount(1);
  await page.getByLabel('Align to nearby object edges').check();
  await page.getByLabel('X', { exact: true }).fill('42');
  await expect(page.locator('span.border-l-2.border-dashed')).toBeVisible();
  await page.getByLabel('Align to nearby object edges').uncheck();
  const selected = page.getByRole('listbox', { name: 'Select multiple objects', exact: true });
  await selected.selectOption(['0', '1']);
  await page.getByText('Table editor', { exact: true }).click();
  await page.getByRole('button', { name: 'Load selected table cells' }).click();
  const cells = page.getByLabel('Table cells (tab-separated)');
  await expect(cells).toHaveValue(/^First text object *\tSecond text object *$/);
  await cells.fill('Name\tPrice\nPaper\t5');
  await page.getByRole('button', { name: 'Replace selected cells' }).click();
  await expect(object.getByRole('option', { name: /text \d+ Paper/ })).toHaveCount(1);
  await expect(object.getByRole('option', { name: /First text object/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(object.getByRole('option', { name: /First text object/ })).toHaveCount(1);
  await selected.selectOption(['0', '1']);
  await page.getByLabel('Width', { exact: true }).fill('80');
  await page.getByRole('button', { name: 'Reflow selected text', exact: true }).click();
  await expect(object.getByRole('option', { name: /First text$/ })).toHaveCount(1);
  await expect(object.getByRole('option', { name: /First text object/ })).toHaveCount(0);
});
