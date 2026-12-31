// X に貼る 縦の動画（1080x1920・無音・約 16 秒）。1 コマずつ 時計を進めて撮るので、機械の速さに関係なく なめらかになる。
//   npx astro dev --port 4321 を立ててから: PW_PATH=… node scripts/make-trailer.cjs [ja|en]   → docs/trailer/scmon-<lang>.mp4（要 ffmpeg）
const { chromium } = require(process.env.PW_PATH || 'playwright');
const { launchHeadless } = require('./headless-browser.cjs');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const lang = process.argv[2] === 'en' ? 'en' : 'ja';
const FPS = 30, W = 432, H = 768;
const dir = path.join(__dirname, '../docs/trailer');
(async () => {
  fs.mkdirSync(dir, { recursive: true });
  const { browser, close } = await launchHeadless(chromium);
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2.5 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('NG', e.message));
  // 時計・毎コマの処理・乱数・CSS の動きを こちらで進める
  await page.addInitScript(() => {
    let now = 1000, q = [], timers = [], id = 1, seed = 7;
    performance.now = () => now;
    Math.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    window.requestAnimationFrame = (f) => { q.push(f); return id++; };
    window.setTimeout = (f, ms = 0) => { timers.push({ f, at: now + ms }); return id++; };
    const born = new WeakMap();
    window.__tick = (ms) => {
      now += ms;
      const due = timers.filter((t) => t.at <= now); timers = timers.filter((t) => t.at > now); due.forEach((t) => t.f());
      const run = q; q = []; run.forEach((f) => f(now));
      for (const a of document.getAnimations()) { if (!born.has(a)) { born.set(a, now); a.pause(); } a.currentTime = now - born.get(a); }
    };
  });
  await page.goto(`${process.env.URL || 'http://localhost:4321/scmon-web/'}${lang === 'en' ? 'en/' : ''}`, { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: '.jump,.hud__snd,.hud__lang{display:none!important} html{scrollbar-width:none}' });
  const out = path.join(dir, `scmon-${lang}.mp4`);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '22', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-r', String(FPS), out], { stdio: ['pipe', 'inherit', 'inherit'] });
  let n = 0;
  const frame = async () => {
    await page.evaluate((ms) => window.__tick(ms), 1000 / FPS);
    const b = await page.screenshot({ type: 'jpeg', quality: 92 });
    if (!ff.stdin.write(b)) await new Promise((r) => ff.stdin.once('drain', r));
    n++;
  };
  const wait = async (sec) => { for (let i = 0; i < sec * FPS; i++) await frame(); };
  const y = (u) => page.evaluate((v) => { const l = document.querySelector('.level'); return ((l.offsetHeight - innerHeight) * v) / 7; }, u);
  const to = async (a, b, sec) => { const [p, q] = [await y(a), await y(b)]; const m = Math.round(sec * FPS); for (let i = 1; i <= m; i++) { const k = i / m, e = k * k * (3 - 2 * k); await page.evaluate((v) => scrollTo({ top: v, behavior: 'instant' }), p + (q - p) * e); await frame(); } };
  const push = (sel) => page.evaluate((s) => document.querySelector(s).click(), sel);
  const tap = (fx, fy) => page.evaluate(([a, b]) => document.querySelector('.level canvas').dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: a * innerWidth, clientY: b * innerHeight })), [fx, fy]);
  const warm = async (sec) => { for (let i = 0; i < sec * FPS; i++) await page.evaluate((ms) => window.__tick(ms), 1000 / FPS); };
  // 絵を先に読んでおく
  await warm(3.2); await page.waitForTimeout(1500); await warm(0.2);

  await wait(0.4); await tap(0.5, 0.3); await wait(0.85);
  await tap(0.45, 0.17); await wait(0.9);
  await to(0, 2, 1.5); await wait(0.15);
  for (let i = 0; i < 5; i++) { await push('[data-train="2"]'); await wait(0.14); }
  await to(2, 3, 0.7); await wait(1.75);
  await to(3, 5, 1.3); await push('[data-call]'); await wait(0.5);
  await to(5, 6, 0.6); await wait(2.1);
  // PK: 決まる 1 本だけを見せる（乱数は固定）
  await page.evaluate(() => { document.querySelector('#pk').scrollIntoView({ behavior: 'instant' }); }); await page.waitForTimeout(300);
  await wait(0.35);
  await page.evaluate(() => { const r = Math.random; Math.random = () => 0.1; document.querySelector('[data-aim="2"]').click(); Math.random = r; }); await wait(1.5);
  await page.evaluate(() => { const r = Math.random; for (let i = 0; i < 4; i++) { let g = 0; while (document.querySelector('[data-aim]').disabled && g++ < 400) window.__tick(33); Math.random = () => 0.1; document.querySelector('[data-aim="2"]').click(); Math.random = r; } for (let i = 0; i < 90; i++) window.__tick(33); });
  await page.evaluate(() => document.querySelector('#card').scrollIntoView({ behavior: 'instant' })); await page.waitForTimeout(600);
  await wait(2.2);
  ff.stdin.end(); await new Promise((r) => ff.on('close', r));
  await close();
  console.log(`OK: ${n} コマ ${(n / FPS).toFixed(1)} 秒 → ${out} ${(fs.statSync(out).size / 1e6).toFixed(1)}MB`);
})().catch((e) => { console.error(e.message); process.exit(1); });
