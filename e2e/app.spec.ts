import { expect, test, type Page } from 'playwright/test';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

async function samplePdf(pages = 4): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= pages; i++) {
    const p = doc.addPage([420, 594]);
    p.drawText(`Sample page ${i}`, { x: 40, y: 520, size: 28, font, color: rgb(0.1, 0.1, 0.4) });
    p.drawText('PDFCut end-to-end fixture. The quick brown fox.', { x: 40, y: 480, size: 12, font });
  }
  return Buffer.from(await doc.save());
}

/** Skips the first-run tour and pins English so assertions are stable. */
async function skipOnboarding(page: Page): Promise<void> {
  await page.addInitScript(() => {
    localStorage.setItem(
      'pdfcut-settings',
      JSON.stringify({ state: { onboardingDone: true, language: 'en', animations: false }, version: 1 }),
    );
  });
}

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text());
  });
  return errors;
}

test.beforeEach(async ({ page }) => {
  await skipOnboarding(page);
});

test('dashboard loads with no runtime errors', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'What would you like to do?' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Split/ }).first()).toBeVisible();
  await page.waitForTimeout(500);
  expect(errors).toEqual([]);
});

test('split a PDF by page range and download the result', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/');
  await page.locator('aside').getByRole('button', { name: 'Split', exact: true }).click();
  await page.locator('input[type="file"]').first().setInputFiles({
    name: 'sample.pdf',
    mimeType: 'application/pdf',
    buffer: await samplePdf(4),
  });
  await expect(page.getByText('4 pages', {exact:true})).toBeVisible();
  await page.getByLabel('Pages', { exact: true }).fill('1-2');
  await expect(page.getByText('Will create 1 file')).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Split PDF' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('sample-split.pdf');
  expect(errors).toEqual([]);
});

test('viewer renders an uploaded PDF on a canvas', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/');
  await page.locator('aside').getByRole('button', { name: 'Viewer' }).click();
  await page.locator('input[type="file"]').first().setInputFiles({
    name: 'viewer.pdf',
    mimeType: 'application/pdf',
    buffer: await samplePdf(3),
  });
  await expect(page.getByRole('tab', { name: /viewer\.pdf/ })).toBeVisible();
  await expect(page.locator('canvas[aria-label="Page 1"]').first()).toBeVisible({ timeout: 20_000 });
  // A blank canvas is a failure: poll until the page has visible ink on it.
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const c = document.querySelector('canvas[aria-label="Page 1"]') as HTMLCanvasElement | null;
          if (!c || c.width === 0) return 0;
          const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
          let painted = 0;
          for (let i = 0; i < d.length; i += 64) if (d[i] < 250 || d[i + 1] < 250 || d[i + 2] < 250) painted++;
          return painted;
        }),
      { timeout: 20_000 },
    )
    .toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('command palette opens with Ctrl+K and filters tools', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'What would you like to do?' })).toBeVisible();
  await page.keyboard.press('Control+k');
  const search = page.getByRole('combobox');
  await expect(search).toBeVisible();
  await search.fill('compress');
  await expect(page.getByRole('option').first()).toContainText('Compress');
  await page.keyboard.press('Escape');
});

test('theme switches to dark mode from settings', async ({ page }) => {
  await page.goto('/');
  await page.locator('aside').getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('radio', { name: 'Dark', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
});

test('switching to Arabic flips the layout to right-to-left', async ({ page }) => {
  await page.goto('/');
  await page.locator('aside').getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: /العربية/ }).first().click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
});

test('visual cuts preview and export the same page order', async ({page})=>{
  const {default: JSZip} = await import('jszip');
  const {readFile} = await import('node:fs/promises');
  const source=await PDFDocument.create();
  for(let i=1;i<=8;i++)source.addPage([400+i,550]);
  await page.goto('/');
  await page.locator('aside').getByRole('button',{name:'Split',exact:true}).click();
  await page.locator('input[type=file]').first().setInputFiles({name:'Book.pdf',mimeType:'application/pdf',buffer:Buffer.from(await source.save())});
  const workspace=page.getByRole('region',{name:'Visual split workspace'});
  await workspace.getByRole('button',{name:'Cut after page 3',exact:true}).click();
  await expect(page.getByLabel('Pages',{exact:true})).toHaveValue('1-3, 4-8');
  await workspace.getByText('Save preset').click();
  await workspace.getByText('Cut every page').click();
  await workspace.getByRole('button',{name:'Undo cut plan'}).click();
  await workspace.getByRole('button',{name:'Redo cut plan'}).click();
  await workspace.getByText('Load preset').click();
  await workspace.getByLabel('Zoom').selectOption('180');
  await workspace.getByLabel('Jump to page').fill('7');
  await expect(workspace.getByText('Page 8',{exact:true})).toBeVisible();
  const download=page.waitForEvent('download');
  await page.getByRole('button',{name:'Split PDF',exact:true}).click();
  const zip=await JSZip.loadAsync(await readFile((await (await download).path())!));
  const widths:number[][]=[];
  for(const filename of ['Book-part-001.pdf','Book-part-002.pdf']){
    await expect(workspace.getByText(filename)).toBeVisible();
    const part=await PDFDocument.load(await zip.file(filename)!.async('uint8array'));
    widths.push(part.getPages().map(p=>p.getWidth()));
  }
  expect(widths).toEqual([[401,402,403],[404,405,406,407,408]]);
});

test('visual split tools navigate cuts and export their plan', async ({ page, context }) => {
  const { readFile } = await import('node:fs/promises');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  await page.locator('aside').getByRole('button', { name: 'Split', exact: true }).click();
  await page.locator('input[type=file]').first().setInputFiles({
    name: 'Book.pdf', mimeType: 'application/pdf', buffer: await samplePdf(9),
  });
  const workspace = page.getByRole('region', { name: 'Visual split workspace' });
  const button = (name: string) => workspace.getByRole('button', { name, exact: true });
  const firstPage = workspace.locator('figcaption').first();
  await workspace.getByLabel('Cut interval').fill('3');
  await button('Apply interval').click();
  await expect(page.getByLabel('Pages', { exact: true })).toHaveValue('1-3, 4-6, 7-9');
  await button('Last pages').click();
  await expect(firstPage).toHaveText('Page 4');
  await button('Previous cut').click();
  await expect(firstPage).toHaveText('Page 3');
  await button('Next cut').click();
  await expect(firstPage).toHaveText('Page 6');
  await button('First pages').click();
  await expect(firstPage).toHaveText('Page 1');
  await workspace.getByLabel('Cut page', { exact: true }).fill('8');
  await button('Toggle cut by page').click();
  await expect(firstPage).toHaveText('Page 8');
  await button('Copy ranges').click();
  await expect(workspace.getByRole('status')).toHaveText('Page ranges copied.');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('1-3, 4-6, 7-8, 9');
  const pending = page.waitForEvent('download');
  await button('Export CSV manifest').click();
  const manifest = await pending;
  expect(manifest.suggestedFilename()).toBe('Book-split-manifest.csv');
  expect(await readFile((await manifest.path())!, 'utf8')).toBe(
    'Filename,Pages\r\n"Book-part-001.pdf","1 2 3"\r\n"Book-part-002.pdf","4 5 6"\r\n"Book-part-003.pdf","7 8"\r\n"Book-part-004.pdf","9"',
  );
});

test('v6 split plans round-trip and parity changes actual PDF output', async ({ page, context }) => {
  const { readFile } = await import('node:fs/promises');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const source = await PDFDocument.create();
  for (let i = 1; i <= 5; i++) source.addPage([400 + i, 550]);
  await page.goto('/');
  await page.locator('aside').getByRole('button', { name: 'Split', exact: true }).click();
  await page.locator('input[type=file]').first().setInputFiles({
    name: 'Book.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await source.save()),
  });
  const workspace = page.getByRole('region', { name: 'Visual split workspace' });
  const button = (name: string) => workspace.getByRole('button', { name, exact: true });
  const pages = page.getByLabel('Pages', { exact: true });
  for (const [label, spec, widths] of [
    ['Keep odd pages', '1, 3, 5', [401, 403, 405]],
    ['Keep even pages', '2, 4', [402, 404]],
  ] as const) {
    await button(label).click();
    await expect(pages).toHaveValue(spec);
    const downloaded = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Split PDF', exact: true }).click();
    const pdf = await PDFDocument.load(await readFile((await (await downloaded).path())!));
    expect(pdf.getPages().map(p => p.getWidth())).toEqual(widths);
  }
  await button('Split in half').click();
  await button('Reverse output order').click();
  await expect(pages).toHaveValue('4-5, 1-3');
  await button('Copy output names').click();
  await expect(workspace.getByRole('status')).toHaveText('Output filenames copied.');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('Book-part-001.pdf\nBook-part-002.pdf');
  const plan = page.waitForEvent('download');
  await button('Export split plan').click();
  const planPath = (await (await plan).path())!;
  await button('Reset cuts').click();
  await workspace.getByLabel('Import split plan file').setInputFiles({
    name: 'plan.json', mimeType: 'application/json', buffer: await readFile(planPath),
  });
  await expect(pages).toHaveValue('4-5, 1-3');
  await expect(workspace.getByRole('status')).toHaveText('Split plan imported.');
});
