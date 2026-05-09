import type { Page } from 'puppeteer-core';
import type { RoundResult } from '../types.js';

export async function applyRoundNavigation(page: Page, roundResult: RoundResult): Promise<void> {
  if (roundResult.nextUrl) {
    await page.goto(roundResult.nextUrl, { waitUntil: 'domcontentloaded' });
  }

  if (!roundResult.waitType) {
    return;
  }

  if (roundResult.waitType === 'time') {
    const waitMs = Number(roundResult.waitParam);
    const delay = Number.isFinite(waitMs) ? waitMs : 1000;
    await new Promise((resolve) => setTimeout(resolve, delay));
    return;
  }

  if (roundResult.waitType === 'selector') {
    if (!roundResult.waitParam) return;
    await page.waitForSelector(String(roundResult.waitParam), { timeout: 30_000 });
    return;
  }

  if (roundResult.waitType === 'text') {
    if (!roundResult.waitParam) return;
    const text = String(roundResult.waitParam);
    await page.waitForFunction(
      (text: string) => document.body && document.body.innerText.includes(text),
      { timeout: 30_000 },
      text,
    );
  }
}
