// 共有リンクの画像 48 枚と サイトの OGP 2 枚を書き出す。絵を描くのは src/scripts/card.ts（カードと同じ関数）。
//   npx astro dev --port 4321 を立ててから: PW_PATH="$(ls -d ~/.npm/_npx/*/node_modules/playwright | head -1)" node scripts/make-ogp.cjs
const { chromium } = require(process.env.PW_PATH || 'playwright');
const { launchHeadless } = require('./headless-browser.cjs');
const fs = require('fs');
const path = require('path');
const OUT = path.join(__dirname, '../public');
const save = (name, url) => fs.writeFileSync(path.join(OUT, name), Buffer.from(url.split(',')[1], 'base64'));
(async () => {
  fs.mkdirSync(path.join(OUT, 'og'), { recursive: true });
  const { browser, close } = await launchHeadless(chromium);
  const page = await browser.newPage();
  page.on('pageerror', (e) => { console.error('NG', e.message); process.exitCode = 1; });
  await page.goto(process.env.URL || 'http://localhost:4321/scmon-web/og-lab', { waitUntil: 'load' });
  await page.waitForSelector('html[data-lab=ready]', { state: 'attached' });
  let n = 0;
  for (const sex of ['boy', 'girl']) for (const type of ['speed', 'technique', 'power', 'balance']) for (let pk = 0; pk <= 5; pk++) {
    save(`og/${sex}-${type}-${pk}.jpg`, await page.evaluate(([s, t, k]) => window.og(s, t, k), [sex, type, pk])); n++;
  }
  for (const [lang, name] of [['ja', 'ogp.jpg'], ['en', 'ogp-en.jpg']]) { save(name, await page.evaluate((l) => window.site(l), lang)); n++; }
  await close();
  console.log(`OK: ${n} 枚`);
})().catch((e) => { console.error(e.message); process.exit(1); });
