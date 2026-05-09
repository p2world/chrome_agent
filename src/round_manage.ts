import fs from 'node:fs/promises';
import path from 'node:path';
import type { Page } from 'puppeteer-core';
import type { BrowserState, JsonObject } from './types.js';

function timestamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return [
    d.getFullYear(),
    pad(d.getMonth() + 1),
    pad(d.getDate()),
    '_',
    pad(d.getHours()),
    pad(d.getMinutes()),
    pad(d.getSeconds()),
  ].join('');
}

export async function makeRunDir(rootDir: string): Promise<string> {
  const dir = path.join(rootDir, 'log', timestamp());
  await fs.mkdir(dir, { recursive: true });
  return dir;
}

export async function captureState(
  page: Page,
  runDir: string,
  roundNo: number,
): Promise<{ state: BrowserState; screenshotPath: string }> {
  const screenshotPath = path.join(runDir, `${roundNo}.jpeg`);
  await page.screenshot({ path: screenshotPath, type: 'jpeg', quality: 80, fullPage: false });
  const state = await page.evaluate(() => ({
    url: location.href,
    title: document.title,
    scrollX: window.scrollX,
    scrollY: window.scrollY,
    viewport: {
      width: window.innerWidth,
      height: window.innerHeight,
    },
  }));
  return { state, screenshotPath };
}

export class RoundLogger {
  private filePath: string;

  constructor(runDir: string, roundNo: number) {
    this.filePath = path.join(runDir, `${roundNo}.jsonl`);
  }

  async write(obj: JsonObject): Promise<void> {
    const line = JSON.stringify({ time: new Date().toISOString(), ...obj }) + '\n';
    await fs.appendFile(this.filePath, line);
  }
}
