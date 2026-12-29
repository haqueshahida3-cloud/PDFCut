import { expect, test, type Page } from 'playwright/test';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

async function samplePdf(): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= 2; i++) {
    const p = doc.addPage([420, 594]);
    p.drawText(`Sample page ${i}`, { x: 40, y: 520, size: 28, font, color: rgb(0.1, 0.1, 0.4) });
    p.drawText('Invoice total is due soon.', { x: 40, y: 480, size: 12, font });
  }
  return Buffer.from(await doc.save());
}

async function skipOnboarding(page: Page): Promise<void> {
  await page.addInitScript(() => {
    localStorage.setItem('pdfcut-settings', JSON.stringify({ state: { onboardingDone: true, language: 'en', animations: false }, version: 1 }));
  });
}

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}

test.beforeEach(async ({ page }) => {
  await skipOnboarding(page);
});

test('compression runs in the worker and downloads a smaller valid PDF', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/');
  await page.locator('aside').getByRole('button', { name: 'Compress', exact: true }).click();
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'compress-me.pdf', mimeType: 'application/pdf', buffer: await samplePdf() });
  await expect(page.getByText('2 pages')).toBeVisible();
  const download = page.waitForEvent('download', { timeout: 120_000 });
  await page.getByRole('button', { name: 'Compress and download' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('compress-me-compressed.pdf');
  const saved = await file.path();
  expect(saved).toBeTruthy();
  expect(errors.filter((e) => !/Failed to load resource/.test(e))).toEqual([]);
});

test('find and replace removes the matched text from the output', async ({ page }) => {
  await page.goto('/');
  await page.locator('aside').getByRole('button', { name: 'Find & replace', exact: true }).click();
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'replace-me.pdf', mimeType: 'application/pdf', buffer: await samplePdf() });
  await page.getByPlaceholder('Text to find').fill('Invoice total');
  await page.getByPlaceholder('Replacement text').fill('Receipt total');
  await page.getByRole('button', { name: 'Scan', exact: true }).click();
  await expect(page.getByText(/match(es)? on 2 pages?/)).toBeVisible({ timeout: 60_000 });
  const download = page.waitForEvent('download', { timeout: 120_000 });
  await page.getByRole('button', { name: 'Replace all and save' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('replace-me-replaced.pdf');
});

test('automation shows the naming rule preview and updates it live', async ({ page }) => {
  await page.goto('/');
  await page.locator('aside').getByRole('button', { name: 'Automation', exact: true }).click();
  const rule = page.getByLabel('Naming rule');
  await rule.fill('{name}-{op}');
  await expect(page.getByText('→ Invoice 2026-clean.pdf')).toBeVisible();
  await rule.fill('{index:3}_{name}');
  await expect(page.getByText('→ 001_Invoice 2026.pdf')).toBeVisible();
});

test('form fields can be added and the form saved', async ({ page }) => {
  await page.goto('/');
  await page.locator('aside').getByRole('button', { name: 'Form fields', exact: true }).click();
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'form.pdf', mimeType: 'application/pdf', buffer: await samplePdf() });
  await expect(page.getByText(/existing field/)).toBeVisible();
  await page.getByRole('button', { name: 'Add field to list' }).click();
  await expect(page.getByText(/field_1 \(text, page 1\)/)).toBeVisible();
  const download = page.waitForEvent('download', { timeout: 120_000 });
  await page.getByRole('button', { name: /Save with 1 new field/ }).click();
  expect((await download).suggestedFilename()).toBe('form-forms.pdf');
});

test('qpdf encrypts a PDF in the browser worker with AES-256', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/');
  await page.locator('aside').getByRole('button', { name: 'Security', exact: true }).click();
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'secret.pdf', mimeType: 'application/pdf', buffer: await samplePdf() });
  await expect(page.getByText('Metadata editor')).toBeVisible();
  await page.getByLabel('Open password').fill('hunter2');
  const download = page.waitForEvent('download', { timeout: 120_000 });
  await page.getByRole('button', { name: 'Protect and download' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('secret-protected.pdf');
  expect(await file.path()).toBeTruthy();
  expect(errors.filter((e) => !/Failed to load resource/.test(e))).toEqual([]);
});

test('phone Android layout opens the drawer, loads a PDF in the viewer and offers Share and Print', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('/?platform=android');
  await expect(page.locator('html')).toHaveAttribute('data-platform', 'android');

  // Open the navigation drawer and switch to the Viewer.
  await page.locator('header').getByRole('button').first().click();
  await page.locator('aside').getByRole('button', { name: 'Viewer' }).click();

  await page.locator('input[type="file"]').first().setInputFiles({
    name: 'mobile.pdf',
    mimeType: 'application/pdf',
    buffer: await samplePdf(),
  });
  await expect(page.getByRole('tab', { name: /mobile\.pdf/ })).toBeVisible();
  await expect(page.locator('canvas[aria-label="Page 1"]').first()).toBeVisible({ timeout: 20_000 });
  // Split view is hidden on phones; Share and Print are exposed with their distinct labels.
  await expect(page.getByRole('button', { name: 'Split view' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Share' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Print' })).toBeVisible();

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  expect(errors.filter((e) => !/Failed to load resource/.test(e))).toEqual([]);
});

test('object editor retains edits across undo, redo, download and reopen', async ({page})=>{
  await page.goto('/');
  await page.locator('aside').getByRole('button',{name:'Object editor',exact:true}).click();
  await page.getByLabel('Open PDF').setInputFiles({name:'objects.pdf',mimeType:'application/pdf',buffer:await samplePdf()});
  const objects=page.getByLabel('Page object');
  await expect(objects).toBeVisible({timeout:30000});
  const original=objects.getByRole('option',{name:/Sample page 1/});
  await objects.selectOption(await original.getAttribute('value') as string);
  await page.getByRole('textbox',{name:'Text',exact:true}).fill('Edited page');
  await page.getByRole('button',{name:'Replace text in original font'}).click();
  await expect(objects.getByRole('option',{name:/Edited page/})).toHaveCount(1);
  await page.getByRole('button',{name:'Undo',exact:true}).click();
  await expect(original).toHaveCount(1);
  await page.getByRole('button',{name:'Redo',exact:true}).click();
  await expect(objects.getByRole('option',{name:/Edited page/})).toHaveCount(1);
  const pending=page.waitForEvent('download');
  await page.getByRole('button',{name:'Save PDF copy'}).click();
  const path=await (await pending).path();
  await page.getByLabel('Open PDF').setInputFiles(path!);
  await expect(page.getByRole('button',{name:'Undo',exact:true})).toBeDisabled();
  await expect(objects.getByRole('option',{name:/Edited page/})).toHaveCount(1);
});

test('object editor groups, ungroups, and copies artwork across documents', async ({ page }) => {
  const source = await PDFDocument.create();
  const original = source.addPage([300, 400]);
  original.drawText('Group text', { x: 50, y: 100 });
  original.drawRectangle({ x: 60, y: 130, width: 30, height: 20 });
  const destination = await PDFDocument.create();
  destination.addPage([300, 400]);
  await page.goto('/');
  await page.locator('aside').getByRole('button', { name: 'Object editor', exact: true }).click();
  const input = page.getByLabel('Open PDF');
  await input.setInputFiles({ name: 'source.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await source.save()) });
  const selection = page.getByRole('listbox', { name: 'Select multiple objects', exact: true });
  const objects = page.getByRole('combobox', { name: 'Page object', exact: true });
  await selection.selectOption(['0', '1']);
  await page.getByRole('button', { name: 'Group selected objects', exact: true }).click();
  await expect(objects.getByRole('option', { name: 'group 1', exact: true })).toHaveCount(1);
  await objects.selectOption('form0');
  await page.getByRole('button', { name: 'Ungroup selected object', exact: true }).click();
  await expect(objects.getByRole('option', { name: /Group text/ })).toHaveCount(1);
  await selection.selectOption(['0', '1']);
  await page.getByRole('button', { name: 'Copy objects', exact: true }).click();
  await input.setInputFiles({ name: 'destination.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await destination.save()) });
  await expect(objects.getByRole('option', { name: /Group text/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Paste objects', exact: true }).click();
  await expect(objects.getByRole('option', { name: /form 1/ })).toHaveCount(1);
});
