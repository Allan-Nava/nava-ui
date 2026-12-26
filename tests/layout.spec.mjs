import { test, expect } from '@playwright/test';

// Layout that must hold in every engine, measured instead of screenshotted: the baselines exist
// for Chromium only.

for (const path of ['/index.html', '/examples/landing.html', '/examples/listing.html', '/examples/app.html']) {
  test(`nothing overflows the viewport sideways: ${path}`, async ({ page }) => {
    // Reduced motion: a scroll reveal moves the cards while the page is measured.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
}

// The rows of a bar list share the list's columns (subgrid): every bar starts at the same x.
test('the bars of a bar list start on the same line', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => document.fonts.ready);
  const starts = await page.locator('.nv-bars').first().evaluate((list) =>
    [...list.querySelectorAll('.nv-bar__track')].map((bar) => Math.round(bar.getBoundingClientRect().left)));
  expect(starts.length).toBeGreaterThan(1);
  expect(new Set(starts).size).toBe(1);
});

// The banner's ridges drift only while it scrolls out of view, and the line ends fully drawn.
// Measured on the live page: a screenshot with animations disabled jumps, in Firefox, to the end
// of the scroll-driven ones too, and shows the ridges out of place.
test('the ridges of a banner in view are in place, and its line gets drawn', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/index.html');
  const banner = page.locator('.nv-banner').first();
  await banner.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const line = banner.locator('.nv-banner__line');
  await expect.poll(() => line.evaluate((el) => parseFloat(getComputedStyle(el).strokeDashoffset))).toBe(0);
  const offsets = () => banner.locator('.nv-banner__ridges path').evaluateAll((paths) =>
    paths.map((el) => {
      const { transform, translate } = getComputedStyle(el);
      const m = new DOMMatrix(transform === 'none' ? '' : transform);
      return Math.abs(m.e) + Math.abs(m.f) + (translate === 'none' ? 0 : Math.abs(parseFloat(translate.split(' ').pop())));
    }));
  expect(await offsets()).toEqual([0, 0, 0, 0]);

  // Leaving at the top: where scroll-driven animation exists, the ridges move.
  if (await page.evaluate(() => CSS.supports('animation-timeline: view()'))) {
    await banner.evaluate((el) => window.scrollBy({ top: el.getBoundingClientRect().bottom - 60, behavior: 'instant' }));
    await expect.poll(async () => (await offsets()).some((v) => v > 0)).toBe(true);
  }
});

// Against the bottom right corner there is no room below or to the right: the list turns.
test('a menu in the corner of the screen opens inside it', async ({ page }) => {
  await page.goto('/index.html');
  const menu = page.locator('.nv-menu').first();
  await menu.evaluate((el) => { el.style.cssText = 'position: fixed; right: 4px; bottom: 4px'; });
  await menu.locator('.nv-menu__button').click();
  const list = menu.locator('.nv-menu__list');
  await expect(list).toBeVisible();
  const [box, button] = [await list.boundingBox(), await menu.locator('.nv-menu__button').boundingBox()];
  const { width, height } = page.viewportSize();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(width);
  expect(box.y + box.height).toBeLessThanOrEqual(height);
  expect(box.y + box.height).toBeLessThanOrEqual(button.y);
});
