import puppeteer from 'puppeteer-core';

export async function connectFirstTab() {
  const browserURL = process.env.CHROME_BROWSER_URL || 'http://127.0.0.1:9223';
  const browser = await puppeteer.connect({ browserURL, defaultViewport: null });
  const pages = await browser.pages();
  if (!pages.length) throw new Error('Chrome 9223 没有可用 tab。');
  return { browser, page: pages[0] };
}
