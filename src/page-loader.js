export async function loadPage(page, url, config) {
  await page.goto(url, {
    waitUntil: 'domcontentloaded',
    timeout: config.NAVIGATION_TIMEOUT_MS
  });
  // Estabilização inicial: espera o evento load (com tolerância) e um respiro extra.
  await page.waitForLoadState('load', { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(3000);
}

export async function countVisibleItems(page) {
  return page
    .evaluate(
      () => document.querySelectorAll('article, [class*="card" i], main li').length
    )
    .catch(() => 0);
}

export async function autoScroll(page, config) {
  let lastHeight = 0;
  let stableRounds = 0;
  let scrolls = 0;

  while (scrolls < config.MAX_SCROLLS) {
    const items = await countVisibleItems(page);
    if (items >= config.MAX_ITEMS_PER_PAGE) break;

    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)).catch(() => {});
    scrolls++;
    await page.waitForTimeout(config.SCROLL_DELAY_MS);

    const height = await page
      .evaluate(() => document.body.scrollHeight)
      .catch(() => lastHeight);

    if (height <= lastHeight) {
      stableRounds++;
      if (stableRounds >= 3) break;
    } else {
      stableRounds = 0;
      lastHeight = height;
    }
  }

  await page.evaluate(() => window.scrollTo(0, 0)).catch(() => {});
  await page.waitForTimeout(500);
  return scrolls;
}
