async function applyRoundNavigation(page, roundResult) {
  if (roundResult.nextUrl) {
    await page.goto(roundResult.nextUrl, { waitUntil: 'domcontentloaded' });
  }

  if (roundResult.waitSelector) {
    await page.waitForSelector(roundResult.waitSelector, {
      timeout: Math.max(roundResult.waitMs || 0, 30_000),
    });
    return;
  }

  if (roundResult.waitText) {
    const timeout = Math.max(roundResult.waitMs || 0, 30_000);
    await page.waitForFunction(
      (text) => document.body && document.body.innerText.includes(text),
      { timeout },
      roundResult.waitText,
    );
    return;
  }

  await new Promise((resolve) => setTimeout(resolve, roundResult.waitMs ?? 1000));
}

module.exports = { applyRoundNavigation };
