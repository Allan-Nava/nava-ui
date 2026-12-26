import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// The documentation page embeds fragments: a second <h1>, several <header>
// and <footer>. Those are right in a real page and wrong only because they sit
// side by side here, so the page-structure rules are off. Everything about the
// components themselves stays on: contrast, names, roles, ARIA.
const STRUCTURE = [
  'heading-order',
  'page-has-heading-one',
  'landmark-banner-is-top-level',
  'landmark-contentinfo-is-top-level',
  'landmark-no-duplicate-banner',
  'landmark-no-duplicate-contentinfo',
  'landmark-unique',
  'region',
];

test('no accessibility violations', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => document.fonts.ready);

  const results = await new AxeBuilder({ page }).disableRules(STRUCTURE).analyze();
  const summary = results.violations.map((v) => ({
    rule: v.id,
    impact: v.impact,
    help: v.help,
    nodes: v.nodes.map((n) => n.target.join(' ')),
  }));
  expect(summary).toEqual([]);
});

test('the theme toggle switches and remembers the theme', async ({ page }) => {
  await page.goto('/index.html');
  const html = page.locator('html');
  const before = await page.evaluate(() => window.navaUI.theme());
  await page.locator('[data-nv-theme-toggle]').first().click();
  const after = before === 'dark' ? 'light' : 'dark';
  await expect(html).toHaveAttribute('data-theme', after);

  await page.reload();
  await expect(html).toHaveAttribute('data-theme', after);
});

test('a toast is announced, can be dismissed, and goes away by itself', async ({ page }) => {
  await page.goto('/index.html');

  await page.evaluate(() => window.navaUI.toast('Saved.', { tone: 'success', timeout: 0 }));
  const region = page.locator('.nv-toasts');
  await expect(region).toHaveAttribute('role', 'status');
  const toast = region.locator('.nv-toast');
  await expect(toast).toHaveText(/Saved\./);

  await toast.getByRole('button', { name: 'Dismiss' }).click();
  await expect(toast).toHaveCount(0);

  // The pointer is still where the Dismiss button was, and a toast under the
  // pointer keeps its timer stopped: move it away first.
  await page.mouse.move(0, 0);
  await page.evaluate(() => window.navaUI.toast('Gone soon.', { timeout: 300 }));
  await expect(region.locator('.nv-toast')).toHaveCount(1);
  await expect(region.locator('.nv-toast')).toHaveCount(0);

  await page.evaluate(() => window.navaUI.toast('<img src=x onerror=alert(1)>', { timeout: 0 }));
  await expect(region.locator('img')).toHaveCount(0);
});

test('a dialog opens as a modal, closes on Escape and outside, and gives the focus back', async ({ page }) => {
  await page.goto('/index.html');
  const opener = page.getByRole('button', { name: 'Open the dialog' });
  const dialog = page.locator('#doc-dialog');

  await opener.click();
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate((el) => el.matches(':modal'))).toBe(true);
  // The browser moves the focus into the dialog: the first focusable is its close button.
  await expect(dialog.getByRole('button', { name: 'Close' })).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();

  // closedby="any": a click on the backdrop, outside the box, closes it.
  await opener.click();
  await expect(dialog).toBeVisible();
  await page.mouse.click(5, 5);
  await expect(dialog).toBeHidden();

  // The close button works without the script: it is in a <form method="dialog">.
  await opener.click();
  await dialog.getByRole('button', { name: 'Keep it' }).click();
  await expect(dialog).toBeHidden();
});

test('tabs select on click and move with the arrow keys, Home and End', async ({ page }) => {
  await page.goto('/index.html');
  const list = page.getByRole('tablist', { name: 'Deploy details' });
  const tab = (name) => list.getByRole('tab', { name });
  const panel = (n) => page.locator(`#doc-panel-${n}`);

  await tab('Logs').click();
  await expect(tab('Logs')).toHaveAttribute('aria-selected', 'true');
  await expect(tab('Overview')).toHaveAttribute('aria-selected', 'false');
  await expect(panel(2)).toBeVisible();
  await expect(panel(1)).toBeHidden();

  await page.keyboard.press('ArrowRight');
  await expect(tab('Settings')).toBeFocused();
  await expect(panel(3)).toBeVisible();

  await page.keyboard.press('ArrowRight');
  await expect(tab('Overview')).toBeFocused();
  await expect(panel(1)).toBeVisible();

  await page.keyboard.press('End');
  await expect(tab('Settings')).toBeFocused();
  await page.keyboard.press('Home');
  await expect(tab('Overview')).toBeFocused();

  // One tab in the tab order: Tab leaves the list and goes to the panel.
  await expect(list.locator('[tabindex="0"]')).toHaveCount(1);
  await page.keyboard.press('Tab');
  await expect(panel(1)).toBeFocused();
});

test('a menu opens under its button, moves with the keys, and gives the focus back', async ({ page }) => {
  await page.goto('/index.html');
  const button = page.getByRole('button', { name: 'Playlist', exact: true });
  const list = page.locator('#doc-menu-1');
  const item = (name) => list.getByRole('button', { name });

  await expect(list).toBeHidden();
  await button.click();
  await expect(list).toBeVisible();
  // Under the button and aligned with it, not with the other menu's: anchor-scope keeps them apart.
  const [b, l] = [await button.boundingBox(), await list.boundingBox()];
  expect(Math.abs(l.x - b.x)).toBeLessThanOrEqual(1);
  expect(l.y).toBeGreaterThanOrEqual(b.y + b.height);
  expect(l.y - (b.y + b.height)).toBeLessThanOrEqual(8);
  await expect(list).toHaveCSS('opacity', '1');
  const results = await new AxeBuilder({ page }).include('.nv-menu').analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);

  // Tab goes from the button into the list, as without the script.
  await page.keyboard.press('Tab');
  await expect(item('Rename')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(list).toBeHidden();
  await expect(button).toBeFocused();

  // The arrows open it, wrap around, and skip the disabled item.
  await page.keyboard.press('ArrowDown');
  await expect(item('Rename')).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(item('Delete')).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(item('Duplicate')).toBeFocused();
  await page.keyboard.press('Home');
  await expect(item('Rename')).toBeFocused();
  await page.keyboard.press('End');
  await expect(item('Delete')).toBeFocused();

  // A choice closes it and gives the focus back.
  await page.keyboard.press('Enter');
  await expect(list).toBeHidden();
  await expect(button).toBeFocused();

  // So does a click outside; the button closes what it opened.
  await button.click();
  await expect(list).toBeVisible();
  await button.click();
  await expect(list).toBeHidden();
  await button.click();
  await page.mouse.click(2, 2);
  await expect(list).toBeHidden();

  // Tab past the last item: the focus goes on and the list does not stay open behind it.
  await button.focus();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Tab');
  await expect(list).toBeHidden();
});

test('an accordion opens with the keyboard, one item at a time, and still without motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/index.html');
  const items = page.locator('.nv-accordion').first().locator('.nv-accordion__item');
  const title = (n) => items.nth(n).locator('.nv-accordion__title');
  const body = (n) => items.nth(n).locator('.nv-accordion__body');

  await expect(body(0)).toBeVisible();
  await expect(body(1)).toBeHidden();
  await title(1).focus();
  await page.keyboard.press('Enter');
  await expect(body(1)).toBeVisible();
  await expect(body(0)).toBeHidden(); // the same name: opening one closes the other
  await page.keyboard.press('Space');
  await expect(body(1)).toBeHidden();
  await title(2).click();
  await expect(body(2)).toBeVisible();

  // One marker, the kit's: the browser's own triangle is gone.
  expect(await title(0).evaluate((el) => getComputedStyle(el).listStyleType)).toBe('none');
  const motion = () => title(0).evaluate((el) => parseFloat(getComputedStyle(el, '::after').transitionDuration));
  expect(await motion()).toBeLessThan(0.001); // base.css sets 0.001ms, not zero
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  expect(await motion()).toBeGreaterThan(0.05);
});

test('a table row is selected by its checkbox, and the table box takes the focus', async ({ page }) => {
  await page.goto('/index.html');
  const box = page.getByRole('region', { name: 'Regions' });
  await box.focus();
  await expect(box).toBeFocused();

  const row = page.getByRole('row', { name: /eu-south-1/ });
  const bg = () => row.evaluate((el) => getComputedStyle(el).backgroundColor);
  const before = await bg();
  // The row's background has a short transition: wait for it to settle.
  await row.getByRole('checkbox', { name: 'Select eu-south-1' }).check();
  await expect.poll(bg).not.toBe(before);
  await row.getByRole('checkbox', { name: 'Select eu-south-1' }).uncheck();
  await page.mouse.move(0, 0);
  await expect.poll(bg).toBe(before);
});

// The clipboard is a stand-in: a headless browser may leave writeText waiting on a permission
// prompt nobody answers. The stand-in records the text, or refuses when told to.
const FAKE_CLIPBOARD = () => {
  window.__copied = [];
  window.__refuse = false;
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText: (text) => (window.__refuse ? Promise.reject(new Error('denied')) : (window.__copied.push(text), Promise.resolve())),
    },
  });
};

test('a code block gets a copy button that copies its code and says so', async ({ page }) => {
  await page.addInitScript(FAKE_CLIPBOARD);
  await page.goto('/index.html');
  // Every code block of the page has one, the printed sources included.
  const blocks = await page.locator('main pre').count();
  await expect(page.locator('main .nv-code > pre')).toHaveCount(blocks);
  await expect(page.locator('main .nv-code__copy')).toHaveCount(blocks);

  const block = page.locator('.nv-code', { has: page.locator('pre[data-nv-copy]') });
  const button = block.locator('.nv-code__copy');
  const status = block.getByRole('status');
  await button.focus();
  await expect(button).toHaveCSS('opacity', '1');
  await button.press('Enter');
  await expect(button).toHaveText('Copied');
  await expect(status).toHaveText('Copied to the clipboard');
  expect(await page.evaluate(() => window.__copied)).toEqual(['npm install @allan_nava/nava-ui']);
  await expect(button).toHaveText('Copy', { timeout: 3000 });
  await expect(status).toHaveText('');

  // Refused: the code is selected instead, so the keyboard can copy it.
  await page.evaluate(() => { window.__refuse = true; });
  await button.press('Enter');
  await expect(button).toHaveText('Press Ctrl+C');
  await expect(status).toHaveText(/Could not copy/);
  expect(await page.evaluate(() => String(window.getSelection()))).toBe('npm install @allan_nava/nava-ui');
});

// The page templates are whole pages, so here every rule is on, the structure ones included.
for (const name of ['landing', 'listing', 'app']) {
  test(`example page ${name}: no accessibility violations`, async ({ page }) => {
    // Reduced motion: a card half way through its scroll reveal would fail the contrast rule.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(`/examples/${name}.html`);
    await page.evaluate(() => document.fonts.ready);
    const results = await new AxeBuilder({ page }).analyze();
    const summary = results.violations.map((v) => ({
      rule: v.id,
      impact: v.impact,
      nodes: v.nodes.map((n) => n.target.join(' ')),
    }));
    expect(summary).toEqual([]);
  });
}

test('the listing example filters by kind and by search, and says when nothing matches', async ({ page }) => {
  await page.goto('/examples/listing.html');
  const cards = page.locator('[data-filter-list] .nv-card:visible');
  await expect(cards).toHaveCount(8);
  await page.getByRole('button', { name: /Metrics/ }).click();
  await expect(cards).toHaveCount(2);
  await page.getByLabel('Search').fill('zzz');
  await expect(cards).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'No integration matches' })).toBeVisible();
  await page.getByRole('button', { name: 'Clear the filters' }).click();
  await expect(cards).toHaveCount(8);
});

// The motion module (NV-33), on the landing example that loads it.
test('the motion module reveals cards and names the view transitions, and stays off with reduced motion', async ({ page }) => {
  const style = (locator, prop) => locator.evaluate((el, p) => getComputedStyle(el)[p], prop);
  const pseudo = (locator, prop) => locator.evaluate((el, p) => getComputedStyle(el, '::after')[p], prop);
  const tile = page.locator('.nv-tile').last();
  const head = page.locator('.nv-section-head').first();
  const nav = page.locator('.nv-nav');
  const current = page.locator('.nv-nav__link[aria-current="page"]');

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/examples/landing.html');
  // Without scroll-driven animation the module leaves the elements in place, never invisible.
  const scrollDriven = await page.evaluate(() => CSS.supports('animation-timeline: view()'));
  expect(await style(tile, 'animationName')).toBe(scrollDriven ? 'nv-reveal' : 'none');
  if (scrollDriven) expect(await pseudo(head, 'animationName')).toBe('nv-rule-draw');
  else expect(await style(tile, 'opacity')).toBe('1');
  expect(await style(nav, 'viewTransitionName')).toBe('nv-nav');
  expect(await style(current, 'viewTransitionName')).toBe('nv-nav-current');
  // Scrolled into view, the reveal ends with the card in place and opaque.
  await tile.scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect.poll(() => style(tile, 'opacity')).toBe('1');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  expect(await style(tile, 'animationName')).toBe('none');
  expect(await style(tile, 'opacity')).toBe('1');
  expect(await pseudo(head, 'content')).toBe('none');
  expect(await style(nav, 'viewTransitionName')).toBe('none');
});
