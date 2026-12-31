// 目で見るための撮影。PW_PATH=… node scripts/peek.cjs <出力先> <幅x高さ> <手順…>
//   手順: u=2.0（ステージの位置）/ y=#app（節へ）/ tap=x,y（割合）/ click=セレクタ / wait=ms / until=式 / pk=01221（5 本の向き）/ shot=名前
const { chromium } = require(process.env.PW_PATH || 'playwright');
const { launchHeadless } = require('./headless-browser.cjs');
(async () => {
  const [out, size, ...steps] = process.argv.slice(2);
  const [width, height] = size.split('x').map(Number);
  const { browser, close } = await launchHeadless(chromium);
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: width < 700 ? 2 : 1, hasTouch: width < 700, isMobile: width < 700, reducedMotion: process.env.STILL ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('JS ERROR', e.message));
  page.on('console', (m) => m.type() === 'error' && console.log('console', m.text()));
  page.on('response', (r) => r.status() >= 400 && console.log(r.status(), r.url()));
  await page.goto(process.env.URL || 'http://localhost:4321/scmon-web/', { waitUntil: 'load' });
  await page.waitForTimeout(1200);
  for (const s of steps) {
    const [k, v] = [s.slice(0, s.indexOf('=')), s.slice(s.indexOf('=') + 1)];
    if (k === 'u') await page.evaluate((u) => { const l = document.querySelector('.level'); scrollTo({ top: ((l.offsetHeight - innerHeight) * u) / 7, behavior: 'instant' }); }, Number(v));
    if (k === 'stop') await page.evaluate((n) => document.querySelectorAll('.stop')[n].scrollIntoView({ behavior: 'instant' }), Number(v));
    if (k === 'y') await page.evaluate((q) => document.querySelector(q).scrollIntoView({ behavior: 'instant' }), v);
    if (k === 'tap') { const [x, y] = v.split(',').map(Number); await page.mouse.click(x * width, y * height); }
    if (k === 'click') await page.click(v, { timeout: 4000 });
    if (k === 'wait') await page.waitForTimeout(Number(v));
    if (k === 'until') await page.waitForFunction(v, null, { timeout: 25000 });
    if (k === 'pk') { for (const a of v) { await page.waitForFunction(() => !document.querySelector('[data-aim]').disabled, null, { timeout: 15000 }); await page.evaluate((n) => document.querySelector(`[data-aim="${n}"]`).click(), a); } }
    if (k === 'eval') console.log(await page.evaluate(v));
    if (k === 'shot') { await page.screenshot({ path: `${out}/${v}.png` }); }
  }
  await close();
})().catch((e) => { console.error(e.message); process.exit(1); });
