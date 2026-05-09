const fs = require('node:fs/promises');
const path = require('node:path');

function timestamp() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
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

async function makeRunDir(rootDir) {
  const dir = path.join(rootDir, 'log', timestamp());
  await fs.mkdir(dir, { recursive: true });
  return dir;
}

async function captureState(page, runDir, roundNo) {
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

class RoundLogger {
  constructor(runDir, roundNo) {
    this.filePath = path.join(runDir, `${roundNo}.jsonl`);
  }

  async write(obj) {
    const line = JSON.stringify({ time: new Date().toISOString(), ...obj }) + '\n';
    await fs.appendFile(this.filePath, line);
  }
}

module.exports = {
  RoundLogger,
  captureState,
  makeRunDir,
};
