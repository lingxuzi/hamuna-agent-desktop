import { chromium } from 'playwright';
import path from 'node:path';

const file = process.argv[2];
const out = process.argv[3] || 'B-完整版.pdf';

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto('file://' + path.resolve(file));
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(500);
await page.pdf({
  path: out,
  width: '1920px',
  height: '1080px',
  printBackground: true,
  margin: { top: '0', right: '0', bottom: '0', left: '0' },
});
await browser.close();
console.log(out);
