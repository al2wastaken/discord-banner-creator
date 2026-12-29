// Opens the Chrome or Edge that is already installed; falls back to a Playwright Chromium.
export async function launch(extra = {}) {
  let chromium;
  try { ({ chromium } = await import('playwright-core')); }
  catch { throw new Error('playwright-core is missing. Run `npm install` in the skill folder first.'); }
  const tries = [{ channel: 'chrome' }, { channel: 'msedge' }, {}];
  if (process.env.BROWSER_PATH) tries.unshift({ executablePath: process.env.BROWSER_PATH });
  for (const o of tries) { try { return await chromium.launch({ ...extra, ...o }); } catch {} }
  throw new Error('No Chrome, Edge or Chromium found. Install Chrome, run `npx playwright-core install chromium`, or set BROWSER_PATH.');
}
