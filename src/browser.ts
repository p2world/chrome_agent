import puppeteer from 'puppeteer-core';
import type { Browser, Page } from 'puppeteer-core';

export async function connectFirstTab(): Promise<{ browser: Browser; page: Page }> {
  const browserURL = process.env.CHROME_BROWSER_URL || 'http://127.0.0.1:9223';
  const browser = await puppeteer.connect({ browserURL, defaultViewport: null });
  const pages = await browser.pages();
  if (!pages.length) throw new Error('Chrome 9223 没有可用 tab。');
  return { browser, page: pages[0] };
}
