import { chromium } from 'playwright';
import path from 'node:path';
import fs from 'node:fs';

const [file, outDir] = process.argv.slice(2);
if (!file || !outDir) {
  console.error('usage: node shot.mjs <html> <outDir>');
  process.exit(1);
}
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 });
await page.goto('file://' + path.resolve(file));
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(400);

const slides = await page.$$('.slide');
for (let i = 0; i < slides.length; i++) {
  const name = `slide-${String(i + 1).padStart(2, '0')}.png`;
  await slides[i].screenshot({ path: path.join(outDir, name) });
  console.log(path.join(outDir, name));
}
await browser.close();
