import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const PAGES = ['/', '/work/helpdesk/', '/work/tricore/', '/work/skien-suite/', '/work/almadina-website/', '/work/spendsheet/', '/404.html'];

/** Fails the test on any script error or console error. */
function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
}

for (const path of PAGES) {
  for (const theme of ['dark', 'light'] as const) {
    test(`${path} (${theme}): accessible, no errors, no sideways scroll`, async ({ page }) => {
      const errors = watchErrors(page);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.addInitScript((t) => localStorage.setItem('theme', t), theme);
      await page.goto(path);
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([]);
      for (const width of [1440, 1024, 768, 390, 320]) {
        await page.setViewportSize({ width, height: 800 });
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, `at ${width}px`).toBeLessThanOrEqual(0);
      }
      expect(errors).toEqual([]);
    });
  }
}

test('the name intro plays on the first home view, even after a project page', async ({ page }) => {
  await page.goto('/work/helpdesk/');
  await page.goto('/');
  await expect(page.locator('html')).toHaveClass(/\bintro\b/);
  await page.reload();
  await expect(page.locator('html')).not.toHaveClass(/\bintro\b/);
});

test('figures count up to the number in the content', async ({ page }) => {
  await page.goto('/');
  const first = page.locator('.figure-count').first();
  await expect(first).toHaveText('0');
  await first.scrollIntoViewIfNeeded();
  await expect(first).toHaveText('19');
});

test('reduced motion leaves the figures alone and never loads Motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const first = page.locator('.figure-count').first();
  await expect(first).toHaveText('19');
  await first.scrollIntoViewIfNeeded();
  await page.waitForLoadState('networkidle');
  const loaded = await page.evaluate(() => performance.getEntriesByType('resource').some((r) => r.name.includes('motion-animate')));
  expect(loaded).toBe(false);
});

test('a link to a row opens its case study, and its page leads back to it', async ({ page }) => {
  await page.goto('/#work/tricore');
  const row = page.locator('[data-work-row="tricore"]');
  await expect(row.getByRole('button', { name: 'Read the case study' })).toHaveAttribute('aria-expanded', 'true');
  await row.getByRole('link', { name: 'Project page' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tricore ERP migration');
  await page.getByRole('link', { name: 'All work' }).click();
  await expect(page).toHaveURL(/#work\/tricore$/);
});

test('SpendSheet links to its code from the home page', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-work-row="spendsheet"]').getByRole('link', { name: /Code on GitHub/ })).toHaveAttribute('href', 'https://github.com/aslammhdms/SpendApp');
});

test('Copy link gives the address of the project page', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  await page.getByRole('button', { name: 'Copy link to HelpDesk platform' }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('http://localhost:4174/work/helpdesk/');
});

test('the palette finds a project, and the terminal answers', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^Search/ }).first().click();
  await page.getByRole('combobox').fill('spendsheet');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#work\/spendsheet$/);
  await page.keyboard.press('Control+`');
  await expect(page.locator('#term-drawer input')).toBeFocused();
  await page.keyboard.type('work');
  await page.keyboard.press('Enter');
  await expect(page.locator('#term-drawer')).toContainText('SpendSheet');
});
