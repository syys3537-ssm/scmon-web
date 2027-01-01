// 公開前の機械チェック。`npm run build` → `npx astro preview --port 4329` を立ててから:
//   PW_PATH="$(ls -d ~/.npm/_npx/*/node_modules/playwright | head -1)" node scripts/verify-site.cjs http://localhost:4329/scmon-web/
// 見るもの: 横にはみ出さない（7 幅）/ 404・JS のエラー・外部へのリクエストが 0 / 押せる所は 44px 以上 / 書体が読める /
//   看板のボタンが上の表示や画面の下に隠れない / 通しで遊べる（練習 → 進化 → PK 5 本 → カード → 共有の URL）/
//   練習で選んだとおりのタイプに進化する / 挑戦状 / JS なし・動きを減らす設定で 全部読める / canonical・hreflang・OGP（画像が実在）
//   効果の文字が 看板の裏に入らない / 立ち止まった主人公が 裏返し（背番号が 鏡文字）にならない /
//   主人公が 看板の裏に入らない（場面の間で止めても）・止まる所で 絵が 看板の文に かぶらない /
//   PK で 押した所へ飛ぶ・冒頭の文とボタンの左が そろう・図鑑の 4 人のエースの背が そろう /
//   拾う物・季節の飾りが 看板や ボタンに 隠れない /
//   大会の数と 並ぶ紋章の数が 合う・レジェンドリーグの 10 段を のぼりきれる /
//   カードの層が 全部 描かれ・切れず・傾きで 奥と手前が 逆に動く（許可・拒否・許可の いらない端末・マウス）/
//   「下へスクロール」の案内が いつも見える・何にも重ならない /
//   素材にボールの描き込みが残っていない・ボールの比が 1 つ・地面に場面と合わない線が無い・ロゴのふちが切れていない
// 3 つずつ並べて走らせる（約 2 分。ONLY=0,2,4… と ONLY=1,3,5… の 2 組に分けて 同時に走らせると 約 1 分）。
const { chromium } = require(process.env.PW_PATH || 'playwright');
const { launchHeadless } = require('./headless-browser.cjs');
const fs = require('fs');
const path = require('path');
const base = process.argv[2] || 'http://localhost:4329/scmon-web/';
const origin = new URL(base).origin;
const problems = [];
const note = (m) => { problems.push(m); console.log('NG ' + m); };

(async () => {
  const { browser, close } = await launchHeadless(chromium);
  async function open(tag, url, opts) {
    const ctx = await browser.newContext({ deviceScaleFactor: 1, ...opts });
    const page = await ctx.newPage();
    page.on('request', (r) => { const u = r.url(); if (!u.startsWith(origin) && !/^(data|blob):/.test(u)) note(`${tag}: 外部へのリクエスト ${u}`); });
    page.on('response', (r) => { if (r.status() >= 400) note(`${tag}: ${r.status()} ${r.url()}`); });
    page.on('pageerror', (e) => note(`${tag}: JS のエラー ${e.message}`));
    await page.goto(url, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready.then(() => 1));
    return { ctx, page };
  }
  const at = (page, u) => page.evaluate((v) => { const l = document.querySelector('.level'); scrollTo({ top: ((l.offsetHeight - innerHeight) * v) / 7, behavior: 'instant' }); }, u);
  const settled = (page, i) => page.waitForFunction((n) => { const s = document.querySelectorAll('.stop')[n]; return document.body.dataset.stop === String(n) && /^translate3d\(-?0(\.0)?px/.test(s.style.transform); }, i, { timeout: 15000 }).then(() => page.waitForTimeout(250)); // 止まりきる前に押すと、Playwright の再試行がページをスクロールさせる
  const touch = (w, h) => ({ viewport: { width: w, height: h }, isMobile: w < 700, hasTouch: w < 700 });

  /** PK: ゴールの中の（左から x・下から y の割合）を 押す */
  const ready = (page) => page.waitForFunction(() => !document.querySelector('[data-aim]').disabled, null, { timeout: 15000 });
  const goal = (page, x, y) => page.evaluate(([x, y]) => { const f = document.querySelector('.pk__field'), b = f.getBoundingClientRect(), [l, t, w, h] = f.dataset.goal.split(' ').map(Number); return [b.left + l + w * x, b.top + t + h * (1 - y)]; }, [x, y]);
  const kick = async (page, x, y = 0.5) => { await ready(page); await page.mouse.click(...(await goal(page, x, y))); };

  const layout = (lang, w, h) => async () => {
    const tag = `${lang} ${w}x${h}`;
    const { ctx, page } = await open(tag, base + (lang === 'en' ? 'en/' : ''), touch(w, h));
    for (let i = 0; i <= 7; i++) {
      await at(page, i); await settled(page, i);
      if (i === 4) await page.evaluate(() => document.querySelector('[data-choice="0"]').click());
      const bad = await page.evaluate((n) => {
        const hud = document.querySelector('.hud').getBoundingClientRect().bottom, out = [];
        const stop = document.querySelectorAll('.stop')[n];
        for (const el of stop.querySelectorAll('a,button,h1,h2,.tag,.sex')) {
          const r = el.getBoundingClientRect(); if (!r.width) continue;
          if (r.top < hud - 1 || r.bottom > innerHeight + 1 || r.left < 0 || r.right > innerWidth + 1) out.push(`${el.textContent.trim().slice(0, 16)}[${Math.round(r.left)},${Math.round(r.top)}-${Math.round(r.right)},${Math.round(r.bottom)}]`);
          else if (el.matches('a,button')) { const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (t && !el.contains(t)) out.push(`${el.textContent.trim().slice(0, 16)} の上に ${t.className || t.tagName}`); }
        }
        return out;
      }, i);
      if (bad.length) note(`${tag} 場面${i}: 隠れている ${bad.join(' / ')}`);
    }
    await page.evaluate(async () => { for (let y = scrollY; y < document.body.scrollHeight; y += innerHeight * 0.8) { scrollTo({ top: y, behavior: 'instant' }); await new Promise((r) => setTimeout(r, 40)); } });
    const r = await page.evaluate((w) => ({
      over: Math.max(document.documentElement.scrollWidth, innerWidth) - w, // 携帯では はみ出すと innerWidth ごと広がるので 指定した幅と比べる
      small: [...document.querySelectorAll('a,button')].filter((el) => { const b = el.getBoundingClientRect(); return b.width > 0 && !el.matches('.skip') && (b.height < 43.5 || b.width < 40); }).map((el) => el.textContent.trim().slice(0, 20) || el.className),
      wide: [...document.querySelectorAll('main :is(h2,h3,p,li,button,a,input,.box,.tile)')].filter((el) => { const b = el.getBoundingClientRect(); return b.width > 0 && !el.closest('.level,.crests,.none ul,.pk__word') && (b.left < -1 || b.right > innerWidth + 1); }).map((el) => `${el.className || el.tagName}:${el.textContent.trim().slice(0, 16)}`),
      lost: [...document.querySelectorAll('.tile h3, .tile p, .tile button')].filter((el) => { const t = el.closest('.tile').getBoundingClientRect(), b = el.getBoundingClientRect(); return b.bottom > t.bottom + 1 || b.right > t.right + 1; }).map((el) => el.textContent.trim().slice(0, 16)),
      fonts: [...document.fonts].filter((f) => f.status !== 'loaded').map((f) => `${f.family} ${f.weight}`),
    }), w);
    const bar = await page.evaluate(() => { scrollTo({ top: 0, behavior: 'instant' }); return ['.hud .btn', '.hud'].map((q) => document.querySelector(q).getBoundingClientRect().height); });
    if (bar[0] > 60 || bar[1] > 90) note(`${tag}: 上の表示が つぶれている（ボタン ${bar[0]}px・帯 ${bar[1]}px）`);
    if (r.over > 0) note(`${tag}: 横に ${r.over}px はみ出している`);
    if (r.small.length) note(`${tag}: 小さい押し所 ${r.small.join(' / ')}`);
    if (r.wide.length) note(`${tag}: 画面の外 ${r.wide.join(' / ')}`);
    if (r.lost.length) note(`${tag}: 枠の外 ${r.lost.join(' / ')}`);
    if (r.fonts.length) note(`${tag}: 読めていない書体 ${r.fonts.join(' / ')}`);
    // 庭の説明が 空の絵の下に隠れない（2026-12-31 に隠れていた）
    const top = await page.evaluate(() => { const h = document.querySelector('.tile--garden h3'); h.scrollIntoView({ block: 'center', behavior: 'instant' }); const b = h.getBoundingClientRect(); return h.contains(document.elementFromPoint(b.left + 20, b.top + b.height / 2)); });
    if (!top) note(`${tag}: 庭の説明が隠れている`);
    await ctx.close();
  };

  // 通しで遊ぶ。練習の番号 → なるはずのタイプ
  const run = (lang, menu, type) => async () => {
    const tag = `通し ${lang} ${type}`;
    const { ctx, page } = await open(tag, base + (lang === 'en' ? 'en/' : ''), touch(390, 760));
    await page.evaluate(() => { window.open = (u) => { window.__x = u; }; });
    await at(page, 2); await settled(page, 2);
    for (let i = 0; i < 5; i++) await page.click(`[data-train="${menu < 0 ? i % 3 : menu}"]`);
    if (!(await page.isDisabled('[data-train="0"]'))) note(`${tag}: 6 回目が選べる`);
    await at(page, 3); await page.waitForSelector('[data-evo="1"].on', { timeout: 15000 });
    await at(page, 6); await page.waitForSelector('[data-evo="2"].on', { timeout: 15000 });
    const got = await page.getAttribute('[data-evo="2"]', 'data-type');
    if (got !== type) note(`${tag}: ${got} に進化した`);
    await page.evaluate(() => { document.querySelector('#pk').scrollIntoView({ behavior: 'instant' }); return new Promise((r) => setTimeout(r, 500)); });
    for (let i = 0; i < 5; i++) await kick(page, [0.15, 0.5, 0.85][i % 3]);
    await page.waitForFunction(() => !document.querySelector('.pk__over').hidden, null, { timeout: 15000 });
    const pk = await page.evaluate(() => document.querySelectorAll('[data-shot=in]').length);
    await page.click('[data-to-card]');
    await page.waitForFunction(() => document.querySelector('[data-card]').hasAttribute('aria-label'), null, { timeout: 15000 });
    await page.fill('[data-name]', 'テスト');
    await page.evaluate(() => document.querySelector('[data-post]').click());
    const u = new URL(await page.evaluate(() => window.__x));
    const link = u.searchParams.get('url') || '', text = u.searchParams.get('text') || '';
    if (u.origin + u.pathname !== 'https://x.com/intent/post' || !link.endsWith(`${lang === 'en' ? 'en/' : ''}c/boy-${type}-${pk}/`)) note(`${tag}: 共有の URL ${link}`);
    if (!text.includes('テスト') || /\{|undefined|NaN/.test(text)) note(`${tag}: 共有の文 ${text}`);
    if (!(await page.request.get(link)).ok()) note(`${tag}: 共有のページが無い ${link}`);
    const painted = await page.evaluate(() => { const c = document.querySelector('[data-card]'); return c.getContext('2d').getImageData(500, 700, 1, 1).data[3]; });
    if (!painted) note(`${tag}: カードが描かれていない`);
    // 共有シートが使えないブラウザでは 長押しで保存できる絵を出す
    await page.evaluate(() => { navigator.canShare = undefined; document.querySelector('[data-save]').click(); });
    await page.waitForFunction(() => { const i = document.querySelector('[data-held]'); return !i.hidden && i.naturalWidth === 1000; }, null, { timeout: 8000 }).catch(() => note(`${tag}: 長押し用の絵が出ない`));
    // PK を蹴り直している間は 前のカードを出さない
    await page.evaluate(() => document.querySelector('[data-pk-again]').click());
    if (await page.isVisible('#card')) note(`${tag}: 蹴り直しの間も 前のカードが見える`);
    // もう一度育てる → 最初に戻る
    await page.evaluate(() => document.querySelector('[data-again]').click());
    const left = await page.evaluate(() => ({ name: document.querySelector('[data-name]').value, dots: [...document.querySelectorAll('.pick i')].map((i) => i.textContent).join(''), on: document.querySelectorAll('[data-evo].on').length, card: !document.querySelector('#card').hidden, held: !document.querySelector('[data-held]').hidden, n: document.querySelector('[data-train-left]').textContent }));
    if (left.name || left.dots || left.on || left.card || left.held || !/5/.test(left.n)) note(`${tag}: もう一度で 前の表示が残る ${JSON.stringify(left)}`);
    if (await page.evaluate(() => scrollY)) note(`${tag}: もう一度で 最初に戻らない`);
    if (await page.isDisabled('[data-train="0"]')) note(`${tag}: もう一度で 練習がえらべない`);
    await ctx.close();
  };

  // 「アプリの紹介へ」で飛んで戻っても 育てられる。先に PK をした人が戻ると エースの看板が出る
  const skip = async () => {
    const { ctx, page } = await open('とばす', base, touch(390, 760));
    await page.evaluate(() => { document.querySelector('#app').scrollIntoView({ behavior: 'instant' }); }); await page.waitForTimeout(800);
    await at(page, 2); await settled(page, 2);
    if (await page.isDisabled('[data-train="0"]')) note('とばす: 戻ったら 練習がえらべない');
    if (!(await page.evaluate(() => document.querySelector('#card').hidden))) note('とばす: PK の前に カードがある');
    await page.evaluate(() => document.querySelector('#pk').scrollIntoView({ behavior: 'instant' })); await page.waitForTimeout(900);
    await at(page, 6); await settled(page, 6);
    const type = await page.getAttribute('[data-evo="2"].on', 'data-type').catch(() => null);
    if (!type) note('とばす: 先に PK をして戻ると エースの看板が出ない');
    if (!(await page.isDisabled('[data-train="0"]')) || !(await page.isDisabled('[data-choice="0"]'))) note('とばす: 育ちきったあとも えらべる');
    await ctx.close();
  };

  const challenge = async () => {
    const { ctx, page } = await open('挑戦状', `${base}c/girl-power-4/`, touch(390, 760));
    await page.click('.btn--go'); await page.waitForLoadState('load');
    if (!/vs=girl-power-4#pk$/.test(page.url())) note(`挑戦状: 行き先 ${page.url()}`);
    for (let i = 0; i < 5; i++) { await page.waitForFunction(() => !document.querySelector('[data-aim]').disabled, null, { timeout: 15000 }); await page.evaluate(() => document.querySelector('[data-aim="1"]').click()); }
    await page.waitForFunction(() => !document.querySelector('.pk__over').hidden, null, { timeout: 15000 });
    if (!(await page.textContent('[data-pk-vs]')).includes('4/5')) note('挑戦状: 相手の記録が出ない');
    await ctx.close();
  };

  const still = (lang, js, w = 390, h = 760) => async () => {
    const tag = `${lang} ${w > h ? '横向き' : js ? '動きを減らす' : 'JS なし'}`;
    const { ctx, page } = await open(tag, base + (lang === 'en' ? 'en/' : ''), { viewport: { width: w, height: h }, isMobile: true, hasTouch: true, javaScriptEnabled: js, reducedMotion: js && w < h ? 'reduce' : 'no-preference' });
    const r = await page.evaluate((w) => ({
      over: Math.max(document.documentElement.scrollWidth, innerWidth) - w,
      hidden: [...document.querySelectorAll('main h1, main h2, main h3, .store-link, a[href*="apps.apple.com"]')].filter((el) => !el.closest('.needs-js') && (el.getBoundingClientRect().width === 0 || getComputedStyle(el).visibility === 'hidden')).map((el) => el.textContent.trim().slice(0, 20)),
      dead: [...document.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().width > 0).length,
    }), w);
    if (r.over > 0) note(`${tag}: 横に ${r.over}px はみ出している`);
    if (r.hidden.length) note(`${tag}: 見えない ${r.hidden.join(' / ')}`);
    if (js) {
      await page.evaluate(() => document.querySelector('#pk').scrollIntoView({ behavior: 'instant' })); await page.waitForTimeout(300);
      for (const x of [0.15, 0.5, 0.85, 0.15, 0.5]) await kick(page, x);
      await page.waitForFunction(() => !document.querySelector('.pk__over').hidden, null, { timeout: 5000 });
      await page.waitForFunction(() => document.querySelector('[data-card]').hasAttribute('aria-label'), null, { timeout: 5000 });
      await page.click('[data-again]');
      if (!(await page.evaluate(() => document.querySelector('#card').hidden && !document.querySelector('[data-train="0"]').disabled))) note(`${tag}: もう一度で 初めに戻らない`);
    }
    await ctx.close();
  };

  const head = (p) => async () => {
    const { ctx, page } = await open(`head ${p}`, base + p, { viewport: { width: 1000, height: 700 } });
    const h = await page.evaluate(() => ({ canonical: document.querySelector('link[rel=canonical]')?.href, langs: document.querySelectorAll('link[hreflang]').length, og: document.querySelector('meta[property="og:image"]')?.content, h1: document.querySelectorAll('h1').length, noindex: !!document.querySelector('meta[name=robots]'), noAlt: [...document.querySelectorAll('img:not([alt])')].length }));
    const share = p.includes('c/');
    if (new URL(h.canonical).pathname !== new URL(base + p).pathname || h.langs !== (share ? 0 : 3) || h.h1 !== 1 || h.noAlt || h.noindex !== share) note(`head ${p}: ${JSON.stringify(h)}`);
    if (!fs.existsSync(path.join(__dirname, '../dist', new URL(h.og).pathname.replace(/^\/scmon-web/, '')))) note(`head ${p}: OGP の画像が無い ${h.og}`);
    await ctx.close();
  };

  // 素材: ボールの描き込みが 残っていない（画面のボールは 別に 1 個 描く）・大きさの比が 1 つ・ロゴのふちが 切れていない
  const art = () => async () => {
    const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
    const ratio = [read('src/scripts/art.ts').match(/BALL = ([\d.]+)/)[1], read('scripts/prepare-assets.py').match(/BALL = ([\d.]+)/)[1]];
    if (ratio[0] !== ratio[1]) note(`素材: ボールの比が 2 通り ${ratio}`);
    // 地面の線: 背景に 場面と合わない線が 残っていない（鏡でつないでも 別の向きのゴールを置いても おかしくならない）
    const mark = [read('src/scripts/art.ts'), read('scripts/prepare-assets.py')].map((s) => JSON.stringify(['town', 'stadium'].map((n) => s.match(new RegExp(`MARK.*?${n}"?: [\\[(]([^\\])]+)`))?.[1])));
    if (mark[0] !== mark[1] || mark[0].includes('null')) note(`素材: ハーフラインの位置が 2 通り ${mark}`);
    const { ctx, page } = await open('素材', base, { viewport: { width: 400, height: 700 } });
    const r = await page.evaluate(async ({ atlas, ball, base }) => {
      const pixels = async (name) => { const b = await createImageBitmap(await (await fetch(`${base}media/${name}.webp`)).blob()); const c = new OffscreenCanvas(b.width, b.height).getContext('2d'); c.drawImage(b, 0, 0); return c.getImageData(0, 0, b.width, b.height); };
      const score = {};
      for (const name of Object.keys(atlas).filter((n) => /^(boy|girl)-(?!night)/.test(n))) {
        const im = await pixels(name);
        for (const [clip, k] of Object.entries(atlas[name])) k.f.forEach(([fx, fy, w, h], i) => {
          const R = (ball * 254) / k.s / 2, ring = [];
          for (let x = -R; x <= R; x += 4) for (let y = -R; y <= R; y += 4) if (Math.hypot(x, y) <= R * 0.92) ring.push([x, y]);
          const arc = [-60, -40, -20, 0, 20, 40, 60].map((g) => [Math.cos((g * Math.PI) / 180) * R * 1.22, Math.sin((g * Math.PI) / 180) * R * 1.22]); // 右側は 丸く抜けている
          let best = 0;
          for (let cx = R * 0.8; cx < w - R * 0.8; cx += 3) for (let cy = h * 0.4; cy < h - R * 0.8; cy += 3) {
            let grey = 0, white = 0;
            for (const [x, y] of ring) { const X = Math.round(cx + x), Y = Math.round(cy + y); if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const p = ((fy + Y) * im.width + fx + X) * 4, d = im.data, hi = Math.max(d[p], d[p + 1], d[p + 2]); if (d[p + 3] > 200 && hi - Math.min(d[p], d[p + 1], d[p + 2]) < 32) { grey++; if (hi > 150) white++; } }
            const clear = arc.filter(([x, y]) => { const X = Math.round(cx + x), Y = Math.round(cy + y); return X >= w || Y < 0 || Y >= h || im.data[((fy + Y) * im.width + fx + X) * 4 + 3] < 40; }).length;
            if (white > ring.length * 0.25 && clear >= arc.length - 1) best = Math.max(best, grey / ring.length);
          }
          score[`${name} ${clip} ${i}`] = +best.toFixed(3);
        });
      }
      const lines = {};
      for (const [name, top] of [['park', 665], ['school', 735], ['town', 915], ['stadium', 885]]) {
        const im = await pixels(`bg-${name}`), d = im.data; let n = 0;
        for (let p = top * im.width * 4; p < 1250 * im.width * 4; p += 4) if (Math.min(d[p], d[p + 1], d[p + 2]) > 185) n++;
        lines[name] = n;
      }
      const logo = await pixels('logo'), a = (x, y) => logo.data[(y * logo.width + x) * 4 + 3] > 40;
      const row = (y) => { let n = 0; for (let x = 0; x < logo.width; x++) n += a(x, y); return n / logo.width; }, col = (x) => { let n = 0; for (let y = 0; y < logo.height; y++) n += a(x, y); return n / logo.height; };
      // 並べて見せる立ち姿の 背（原画の背は 形態ごとに違うので、そろえ忘れると 1 人だけ小さくなる）
      const tall = async (name, n) => { const im = await pixels(name), w = im.width / n; return Array.from({ length: n }, (_, i) => { for (let y = 0; y < im.height; y++) for (let x = Math.ceil(i * w); x < Math.floor((i + 1) * w); x++) if (im.data[(y * im.width + x) * 4 + 3] > 60) return im.height - y; return 0; }); };
      return { forms: await tall('forms', 14), packs: await tall('packs', 8), score, lines, logo: [row(0), row(logo.height - 1), col(0), col(logo.width - 1)], tag: document.querySelector('.hero__logo').getAttribute('height') - logo.height };
    }, { atlas: JSON.parse(read('src/lib/atlas.json')), ball: Number(ratio[0]), base });
    if (process.env.SHOW) console.log(JSON.stringify(r));
    for (const [who, a] of [['男の子のエース', r.forms.slice(3, 7)], ['女の子のエース', r.forms.slice(10, 14)], ['仲間', r.packs]]) if (Math.min(...a) < Math.max(...a) * 0.96) note(`素材: ${who}の 背が そろっていない ${a}`);
    const seen = Object.entries(r.score).map(([k, v]) => [k, / dribble | \w+_dribble /.test(k), v > 0.94]);
    const left = seen.filter(([k, has, ball]) => !has && ball && !/coneDribble/.test(k)).map(([k]) => k);
    if (left.length) note(`素材: ボールが描き込まれたまま ${left.join(' / ')}`);
    const found = seen.filter(([, has]) => has), hit = found.filter(([, , ball]) => ball).length;
    if (hit < found.length * 0.8) note(`素材: ボールを見つける検査が 効いていない（ボール入りの絵 ${found.length} コマ中 ${hit}）`);
    if (Math.max(...r.logo) > 0.05) note(`素材: ロゴのふちが切れている（上・下・左・右の端の うまり ${r.logo.map((v) => v.toFixed(2))}）`);
    for (const [n, v] of Object.entries(r.lines)) if (v > 60) note(`素材: ${n} の地面に 白い線が残っている（${v} 画素）`);
    if (r.tag) note('素材: ロゴの height が 画像と違う');
    await ctx.close();
  };

  // 効果の文字（LEVEL UP・EXP・パワー +1）が 看板やボタンの裏に入らない。描いた場所を 1 コマずつ拾って 手前の要素と くらべる
  const words = (w, h) => async () => {
    const tag = `効果の文字 ${w}x${h}`, ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: w < 700, hasTouch: w < 700 }), page = await ctx.newPage();
    await page.addInitScript(() => {
      const log = (window.__words = {}), real = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function (s, x, y) {
        if (/^(LEVEL UP|EXP|.+ \+1)$/.test(s) && this.globalAlpha > 0.5 && this.canvas.closest?.('.level__pin')) {
          const m = this.getTransform(), k = this.canvas.getBoundingClientRect(), z = k.width / this.canvas.width, cx = k.left + (m.a * x + m.e) * z, cy = k.top + (m.d * y + m.f) * z, half = this.measureText(s).width / 2, up = parseFloat(this.font) / 2;
          const hid = [...document.querySelectorAll('.sign, .evo, .hero__top, .hero__foot, .cue, .jump, .hud')].some((el) => { if (getComputedStyle(el).visibility === 'hidden' || Number(getComputedStyle(el.closest('.stop') || el).opacity) < 0.1) return false; const r = el.getBoundingClientRect(); return Math.min(r.right, cx + half) - Math.max(r.left, cx - half) > half * 0.3 && Math.min(r.bottom, cy + up) - Math.max(r.top, cy - up) > up * 0.4; }) || cy + up > innerHeight || cx - half < 0 || cx + half > innerWidth;
          const e = (log[s] ||= [0, 0]); e[0]++; if (hid) e[1]++;
        }
        return real.apply(this, arguments);
      };
    });
    await page.goto(base, { waitUntil: 'load' });
    await page.waitForTimeout(600);
    for (let u = 0; u <= 7; u = +(u + 0.25).toFixed(2)) {
      await at(page, u); await page.waitForTimeout(160);
      if (u === 2) for (const i of [2, 1, 0]) { await page.waitForTimeout(500); await page.evaluate((n) => document.querySelector(`[data-train="${n}"]`).click(), i); }
      if (u === 4) await page.waitForTimeout(900);
    }
    const r = await page.evaluate(() => window.__words);
    if (process.env.SHOW) console.log(tag, JSON.stringify(r));
    if (!r['LEVEL UP'] || !r.EXP || Object.keys(r).length < 5) note(`${tag}: 文字が出ていない ${Object.keys(r)}`);
    for (const [s, [n, hid]] of Object.entries(r)) if (hid > n * 0.03) note(`${tag}: 「${s}」が 看板やボタンに隠れる（${n} コマ中 ${hid}）`);
    await ctx.close();
  };

  // 立ち止まった主人公が 左右反転のまま（背番号が 裏返る）に ならない。左へけった後・戻ってきた後を 全部の場面で見る
  const facing = (w, h) => async () => {
    const tag = `向き ${w}x${h}`, ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: w < 700, hasTouch: w < 700 }), page = await ctx.newPage();
    await page.addInitScript(() => {
      const log = (window.__face = [0, 0]), real = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function (img) {
        if (/\/(boy|girl)-/.test(img.src ?? '') && this.canvas.closest?.('.level__pin')) log[this.getTransform().a < 0 ? 1 : 0]++;
        return real.apply(this, arguments);
      };
    });
    await page.goto(base, { waitUntil: 'load' });
    await page.waitForTimeout(900);
    const count = async (ms) => { await page.evaluate(() => window.__face.fill(0)); await page.waitForTimeout(ms); return page.evaluate(() => [...window.__face]); };
    let turned = 0;
    const calm = async (what) => { await page.waitForTimeout(1300); const [ok, back] = await count(300); if (back || !ok) note(`${tag}: ${what} 立ち止まっても 裏返しのまま（${ok + back} コマ中 ${back}）`); };
    const kick = async (what) => { for (let i = 0; i < 2; i++) { await page.mouse.click(w * 0.04, h * 0.6); turned += (await count(250))[1]; await calm(what); } };
    await kick('冒頭で 左へけった後');
    for (const u of [1, 2, 4, 5, 7, 0]) { await at(page, u ? u + (u < 7 ? 0.5 : 0) : 0.8); await page.waitForTimeout(500); await at(page, u); turned += (await count(250))[1]; await calm(`場面 ${u} へ戻った後`); }
    await kick('冒頭へ戻って 左へけった後');
    if (!turned) note(`${tag}: 左向きの絵を 1 度も 見ていない（検査が 効いていない）`);
    if (process.env.SHOW) { console.log(tag, '左向き', turned, 'コマ'); await page.screenshot({ path: `${process.env.SHOW}/face-${w}.png` }); }
    await ctx.close();
  };

  // 主人公は いつも 看板の手前（場面の間で 止めても 顔が 板に隠れない）。止まる所では、手前の絵が 看板の文やボタンに かぶらない
  const depth = (lang, w, h, q = '') => async () => { // q = 挑戦状つき（冒頭だけ見る）
    const tag = `前後 ${lang} ${w}x${h}${q}`, ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: w < 700, hasTouch: w < 700 }), page = await ctx.newPage();
    await page.addInitScript(() => {
      const real = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function (img, ...a) {
        if (/\/(boy|girl)-/.test(img.src ?? '') && a.length === 8 && this.canvas.closest?.('.level__pin')) {
          const m = this.getTransform(), k = this.canvas.getBoundingClientRect(), z = k.width / this.canvas.width;
          window.__boy = { cv: this.canvas, x: k.left + (m.a * (a[4] + a[6] / 2) + m.e) * z, y: k.top + (m.d * a[5] + m.f) * z, h: m.d * a[7] * z };
        }
        return real.call(this, img, ...a);
      };
    });
    await page.goto(base + (lang === 'en' ? 'en/' : '') + q, { waitUntil: 'load' });
    await page.waitForTimeout(600);
    let met = 0;
    for (let u = 0; u <= (q ? 0 : 7); u = +(u + 0.125).toFixed(3)) {
      if (u && u < 0.5) continue;
      if (w < 820 ? u % 0.5 : u % 1 && (u % 1 < 0.3 || u % 1 > 0.7)) continue; // 看板が 主人公の所を 通るのは 間だけ
      await at(page, u); await page.waitForTimeout(u % 1 ? 420 : u % 3 ? 900 : 2600);
      if (u === 4) { await page.evaluate(() => document.querySelector('[data-choice="0"]').click()); await page.waitForTimeout(1500); }
      const r = await page.evaluate((rest) => {
        const { cv, x, y, h } = window.__boy, out = { met: 0, hid: [], over: [] };
        cv.style.pointerEvents = 'auto';
        for (const k of [0.15, 0.3, 0.5]) {
          if (document.elementsFromPoint(x, y + h * k).some((e) => e.closest('.sign, .evo'))) out.met++;
          const t = document.elementFromPoint(x, y + h * k); if (t !== cv) out.hid.push(`${k}: ${t?.className || t?.tagName}`);
        }
        cv.style.pointerEvents = '';
        if (rest !== null) for (const el of document.querySelectorAll('.stop')[rest].querySelectorAll('.sign :is(h2, p, button, li, dd, a), .evo :is(h2, p), .hero :is(h1 span, .hero__lead span, .hero__tap, .sex, a, [data-rival-text])')) {
          const text = document.createRange(); text.selectNodeContents(el);
          const b = (el.matches('a, button, .sex') ? el : text).getBoundingClientRect(), z = cv.width / cv.clientWidth;
          if (!b.width || b.right < 1 || b.left > innerWidth - 1 || getComputedStyle(el).visibility === 'hidden') continue;
          const d = cv.getContext('2d').getImageData(b.left * z, b.top * z, Math.max(1, b.width * z), Math.max(1, b.height * z)).data;
          let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 60) n++;
          if (n > d.length / 4 * 0.02) out.over.push(`${el.textContent.trim().slice(0, 12)} ${Math.round(n / d.length * 400)}%`);
        }
        return out;
      }, u % 1 ? null : u);
      met += r.met;
      if (r.hid.length) note(`${tag} 位置 ${u}: 主人公が隠れている ${r.hid.join(' / ')}`);
      if (r.over.length) note(`${tag} 場面 ${u}: 絵が 看板の文に かぶっている ${r.over.join(' / ')}`);
    }
    if (process.env.SHOW) console.log(tag, '看板と重なった点', met);
    if (w > h && !met) note(`${tag}: 主人公と看板が 1 度も重ならない（検査が 効いていない）`);
    await ctx.close();
  };

  // 「下へスクロール」が ステージの間 いつも見える。看板・ボタン・主人公の足に かからず、押すと 次へ進み、PK では 消える
  const cue = (lang, w, h) => async () => {
    const tag = `案内 ${lang} ${w}x${h}`, { ctx, page } = await open(tag, base + (lang === 'en' ? 'en/' : ''), touch(w, h));
    for (let u = 0; u <= 7; u += 0.5) {
      await at(page, u); if (u % 1) await page.waitForTimeout(300); else await settled(page, u);
      const bad = await page.evaluate((rest) => {
        const el = document.querySelector('.cue'), c = el.getBoundingClientRect(), out = [], hit = document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2);
        if (!c.width || c.left < 0 || c.right > innerWidth || c.bottom > innerHeight || !el.contains(hit)) out.push('見えない');
        if (el.scrollWidth > el.clientWidth + 1) out.push('字が はみ出す');
        if (rest) for (const o of document.querySelectorAll('.sign, .evo, .hero__top, .hero .btn, .hero .sex, .hero__tap, .jump')) {
          const b = o.getBoundingClientRect(); if (!b.width || getComputedStyle(o).visibility === 'hidden' || o.closest('.stop')?.style.opacity === '0') continue;
          if (Math.min(b.right, c.right) - Math.max(b.left, c.left) > 1 && Math.min(b.bottom, c.bottom) - Math.max(b.top, c.top) > 1) out.push(`${o.className} と 重なる`);
        }
        return out;
      }, u % 1 === 0);
      if (bad.length) note(`${tag} 位置 ${u}: ${bad.join(' / ')}`);
    }
    await at(page, 0); await settled(page, 0);
    await page.waitForTimeout(3300); if (!(await page.evaluate(() => document.body.classList.contains('idle')))) note(`${tag}: 止まっていても はねない`);
    for (const n of [1, 2]) { await page.evaluate(() => document.querySelector('.cue').click()); await settled(page, n).catch(() => note(`${tag}: 押しても 場面 ${n} へ 進まない`)); }
    await at(page, 7); await settled(page, 7); await page.evaluate(() => document.querySelector('.cue').click());
    await page.waitForFunction(() => Math.abs(document.querySelector('#pk').getBoundingClientRect().top) < 3, null, { timeout: 8000 }).catch(() => note(`${tag}: 押しても PK へ 進まない`));
    if (await page.evaluate(() => document.querySelector('.cue').getBoundingClientRect().width > 0)) note(`${tag}: PK でも 出たまま`);
    await ctx.close();
  };

  // 奥に描く物（拾う物・季節の飾り）が 看板や 冒頭のボタンに 半分 隠れない
  const things = (lang, w, h) => async () => {
    const tag = `拾う物 ${lang} ${w}x${h}`, { ctx, page } = await open(tag, base + (lang === 'en' ? 'en/' : ''), touch(w, h));
    const atlas = JSON.parse(fs.readFileSync(path.join(__dirname, '../src/lib/atlas.json'), 'utf8')), clips = atlas.fx.clips ?? atlas.fx;
    const names = ['onigiri', 'banana', 'cleats', 'confidence', 'milk', 'curry', 'trophy', 'kadomatsu', 'koinobori', 'tanabata', 'pumpkin', 'tree'];
    await page.evaluate((rects) => {
      window.__met = {}; window.__seen = new Set();
      const real = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function (img, ...a) {
        const name = /\/fx\./.test(img.src ?? '') && a.length === 8 && this.canvas.matches('.level__pin canvas:not(.level__front)') && rects[`${a[0]},${a[1]}`];
        if (name) {
          const m = this.getTransform(), k = this.canvas.clientWidth / this.canvas.width, l = (m.a * a[4] + m.e) * k, t = (m.d * a[5] + m.f) * k, e = l + m.a * a[6] * k, b = t + m.d * a[7] * k;
          if (e > 0 && l < innerWidth) window.__seen.add(name);
          queueMicrotask(() => { for (const el of document.querySelectorAll('.sign, .hero .btn, .hero .sex, .cue')) { // 看板が 同じコマの位置へ 動いてから くらべる
            const q = el.getBoundingClientRect(); if (!q.width || getComputedStyle(el).visibility === 'hidden' || q.right < 0 || q.left > innerWidth) continue;
            const x = Math.min(e, q.right) - Math.max(l, q.left), y = Math.min(b, q.bottom) - Math.max(t, q.top);
            if (x > (e - l) * 0.08 && y > (b - t) * 0.08) window.__met[`${name} と ${el.className || el.textContent.slice(0, 8)}`] ??= document.body.dataset.stop;
          } });
        }
        return real.call(this, img, ...a);
      };
    }, Object.fromEntries(names.map((n) => [`${clips[n].f[0][0]},${clips[n].f[0][1]}`, n])));
    for (let u = 0; u <= 7; u = +(u + 0.125).toFixed(3)) { await at(page, u); await page.waitForTimeout(u % 1 ? 200 : 450); if (u === 4) { await page.evaluate(() => document.querySelector('[data-choice="0"]').click()); await page.waitForTimeout(400); } }
    const r = await page.evaluate(() => ({ met: Object.entries(window.__met), seen: [...window.__seen] }));
    if (r.seen.length < 7) note(`${tag}: 拾う物が 出ていない（${r.seen}）`);
    for (const [k, v] of r.met) note(`${tag}: ${k} が 重なる（場面 ${v}）`);
    await ctx.close();
  };

  // PK: 押した所へ 飛ぶ・左 中 右の 3 等分で 決まる・ゴールの外では けらない・キーボードでも けれる
  const aim = (w, h) => async () => {
    const tag = `PK ${w}x${h}`, { ctx, page } = await open(tag, base, touch(w, h));
    await page.evaluate(() => {
      const real = CanvasRenderingContext2D.prototype.drawImage; window.__ball = [];
      CanvasRenderingContext2D.prototype.drawImage = function (img, ...a) { if (/\/fx\./.test(img.src ?? '') && this.canvas.closest('.pk')) { const m = this.getTransform(), z = this.canvas.clientWidth / this.canvas.width; window.__ball.push([a[0], a[1], m.e * z, m.f * z]); } return real.call(this, img, ...a); };
      document.querySelector('#pk').scrollIntoView({ behavior: 'instant' });
    });
    await page.waitForTimeout(800);
    const atlas = JSON.parse(fs.readFileSync(path.join(__dirname, '../src/lib/atlas.json'), 'utf8')), hit = (atlas.fx.clips ?? atlas.fx).impact.f.map((f) => `${f[0]},${f[1]}`);
    const [ox, oy] = await goal(page, 0.5, -1.2); await page.mouse.click(ox, oy); await page.waitForTimeout(150);
    if (await page.evaluate(() => document.querySelector('[data-aim]').disabled)) note(`${tag}: ゴールの外で けった`);
    const tries = [[0.1, 0.8, 0], [0.31, 0.3, 1], [0.36, 0.6, 1], [0.9, 0.2, 0]];
    for (let i = 0; i < tries.length; i++) {
      const [x, y, dive] = tries[i]; await ready(page);
      await page.evaluate((d) => { window.__ball.length = 0; window.__real ??= Math.random; let n = 0; Math.random = () => (n++ ? window.__real() : (d + 0.5) / 3); }, dive);
      await kick(page, x, y);
      await page.waitForFunction((n) => document.querySelectorAll('[data-shot]')[n].dataset.shot, i, { timeout: 5000 }); await page.waitForTimeout(100);
      const [tx, ty] = await goal(page, x, y);
      const r = await page.evaluate((hit) => ({ on: window.__ball.filter((b) => hit.includes(`${b[0]},${b[1]}`)).pop(), top: document.querySelector('.pk__field').getBoundingClientRect().top }), hit);
      const res = await page.evaluate((n) => document.querySelectorAll('[data-shot]')[n].dataset.shot, i), want = (x < 1 / 3 ? 0 : x > 2 / 3 ? 2 : 1) === dive ? 'out' : 'in';
      if (res !== want) note(`${tag}: ${i + 1} 本目が ${res}（${want} のはず）`);
      if (!r.on || Math.hypot(r.on[2] - tx, r.on[3] + r.top - ty) > 14) note(`${tag}: ${i + 1} 本目が 押した所へ 飛ばない（${r.on?.slice(2).map(Math.round)} / ${Math.round(tx)},${Math.round(ty - r.top)}）`); // 14 = 決まったときの 画面のゆれ
    }
    await ready(page); await page.keyboard.press('Tab'); await page.evaluate(() => document.querySelector('[data-aim="2"]').focus());
    if (w > 700 && (await page.evaluate(() => getComputedStyle(document.querySelector('.pk__aims')).opacity)) !== '1') note(`${tag}: キーボードで 来ても ボタンが 出ない`);
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => !document.querySelector('.pk__over').hidden, null, { timeout: 8000 }).catch(() => note(`${tag}: キーボードで けれない`));
    await ctx.close();
  };

  // 冒頭（PC）: 文とボタンの 左がそろう・吹き出しが 主人公の頭の上・何も重ならない（挑戦状が 出ているときも）
  const column = (lang, w, h) => async () => {
    for (const q of ['', '?vs=girl-power-4']) {
      const tag = `冒頭 ${lang} ${w}x${h}${q}`, { ctx, page } = await open(tag, base + (lang === 'en' ? 'en/' : '') + q, touch(w, h));
      await page.waitForTimeout(700);
      const bad = await page.evaluate(() => {
        const out = [], b = (s) => document.querySelector(s).getBoundingClientRect(), left = ['.hero h1 span', '.hero__lead span', '.hero .sex'].map(b).filter((r) => r.width).map((r) => Math.round(r.left));
        if (Math.max(...left) - Math.min(...left) > 5) out.push(`左が そろわない ${left}`);
        const names = ['.hud', '.hero__logo', '.hero h1 span:last-child', '.hero__lead span:last-child', '.hero .sex', '.hero__row .btn', '.hero__tap', '.cue', ...(document.querySelector('[data-rival]').hidden ? [] : ['[data-rival]'])];
        for (let i = 0; i < names.length; i++) { const p = b(names[i]); if (p.bottom > innerHeight || p.right > innerWidth) out.push(`${names[i]} が はみ出す`); for (let j = 0; j < i; j++) { const c = b(names[j]); if (Math.min(p.right, c.right) - Math.max(p.left, c.left) > 1 && Math.min(p.bottom, c.bottom) - Math.max(p.top, c.top) > 1) out.push(`${names[j]} と ${names[i]} が 重なる`); } }
        const t = b('.hero__tap'); if (Math.abs(t.left + t.width / 2 - innerWidth * 0.72) > 3) out.push('吹き出しが 主人公から ずれている');
        return out;
      });
      if (bad.length) note(`${tag}: ${bad.join(' / ')}`);
      if (process.env.SHOW) await page.screenshot({ path: `${process.env.SHOW}/column-${w}${q ? '-vs' : ''}.png` });
      await ctx.close();
    }
  };

  // 立体のカード。ask: grant / deny = iPhone の許可の聞き方 ／ free = 許可の いらない端末 ／ mouse = PC
  const solid = (lang, w, h, ask, sex, menu) => async () => {
    const tag = `カード ${lang} ${w}x${h} ${ask} ${sex}${menu}`, { ctx, page } = await open(tag, 'about:blank', touch(w, h));
    await page.addInitScript((ask) => {
      DeviceOrientationEvent.requestPermission = ask === 'free' || ask === 'mouse' ? undefined : () => { window.__asked = navigator.userActivation.isActive; return Promise.resolve(ask === 'grant' ? 'granted' : 'denied'); };
      // 持ち方（beta）から 端末を 右へ th 度・下へ ph 度 向けたときの 角度を 送る
      window.__turn = async (beta, th, ph, n = 30) => {
        const d = Math.PI / 180, mul = (A, B) => A.map((r) => B[0].map((_, j) => r.reduce((a, v, k) => a + v * B[k][j], 0)));
        const X = (t) => [[1, 0, 0], [0, Math.cos(t * d), -Math.sin(t * d)], [0, Math.sin(t * d), Math.cos(t * d)]], Y = (t) => [[Math.cos(t * d), 0, Math.sin(t * d)], [0, 1, 0], [-Math.sin(t * d), 0, Math.cos(t * d)]];
        const send = (M) => dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: Math.atan2(-M[0][1], M[1][1]) / d, beta: Math.asin(Math.max(-1, Math.min(1, M[2][1]))) / d, gamma: Math.atan2(-M[2][0], M[2][2]) / d }));
        for (let i = 0; i < n; i++) { send(mul(X(beta), mul(Y(th), X(ph)))); await new Promise(requestAnimationFrame); }
        const v = (k) => Number(document.querySelector('.tilt').style.getPropertyValue(k)), m = (id) => { const t = new DOMMatrix(getComputedStyle(document.querySelector(`[data-layer="${id}"]`)).transform); return [t.e, t.f]; };
        return { x: v('--x'), y: v('--y'), number: m('number'), player: m('player'), burst: m('burst'), plate: m('plate') };
      };
    }, ask);
    await page.goto(base + (lang === 'en' ? 'en/' : ''), { waitUntil: 'load' }); await page.evaluate(() => document.fonts.ready.then(() => 1));
    await page.evaluate(([sex, menu]) => { const i = document.querySelector(`.sex input[value="${sex}"]`); i.click(); for (let k = 0; k < 5; k++) document.querySelector(`[data-train="${menu < 0 ? k % 3 : menu}"]`).click(); document.querySelector('#pk').scrollIntoView({ behavior: 'instant' }); }, [sex, menu]);
    for (let i = 0; i < 5; i++) { await ready(page); await page.evaluate(() => document.querySelector('[data-aim="1"]').click()); }
    await page.waitForFunction(() => document.querySelector('[data-card]').hasAttribute('aria-label'), null, { timeout: 15000 });
    await page.evaluate(() => document.querySelector('.tilt').scrollIntoView({ behavior: 'instant', block: 'center' })); await page.waitForTimeout(1200);
    const bad = await page.evaluate(() => {
      const ls = [...document.querySelectorAll('[data-layer]')], out = ls.length === 7 ? [] : [`層が ${ls.length} 枚`];
      for (const c of ls) {
        const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, a = (x, y) => d[(y * c.width + x) * 4 + 3]; let any = 0, edge = 0;
        for (let i = 3; i < d.length; i += 4) any |= d[i];
        for (let x = 0; x < c.width; x++) edge |= a(x, 0) | a(x, c.height - 1); for (let y = 0; y < c.height; y++) edge |= a(0, y) | a(c.width - 1, y);
        if (!any) out.push(`${c.dataset.layer} が 空`); if (edge && !['back', 'plate'].includes(c.dataset.layer)) out.push(`${c.dataset.layer} の絵が 端で切れている`);
      }
      return out;
    });
    const button = '[data-tilt-ask]', hint = () => page.textContent('[data-tilt-hint]'), before = await hint();
    const check = (name, r, x, y) => { if (Math.abs(r.x - x) > 0.12 || Math.abs(r.y - y) > 0.12) bad.push(`${name}: 傾き ${r.x},${r.y}（${x},${y} のはず）`); if (x && !(r.number[0] * Math.sign(x) < -3 && r.player[0] * Math.sign(x) > 3)) bad.push(`${name}: 奥と手前が 逆に動かない`); if (Math.abs(r.burst[1] - r.plate[1]) > 0.1) bad.push(`${name}: 帯の裏の絵が のぞく`); };
    if (ask === 'mouse') {
      if (await page.isVisible(button) || await page.isVisible('[data-tilt-hint]')) bad.push('PC に スマホの案内が出ている');
    } else if (ask !== 'free') {
      const b = await page.locator(button).boundingBox(); if (!b || b.height < 44 || b.x < 0 || b.x + b.width > w) bad.push(`ボタン ${JSON.stringify(b)}`); else await page.tap(button);
      await page.waitForTimeout(150);
      if (!(await page.evaluate(() => window.__asked))) bad.push('押した その場で 許可を 聞いていない');
    }
    if (ask === 'grant' || ask === 'free') {
      for (const hold of [5, 45, 88]) {
        await page.evaluate((h) => window.__turn(h + 180, 0, 0, 2).then(() => window.__turn(h, 0, 0, 2)), hold); // 持ち替え
        check(`持ち方 ${hold}°・右`, await page.evaluate((h) => window.__turn(h, 18, 0), hold), 0.375, 0);
        check(`持ち方 ${hold}°・左`, await page.evaluate((h) => window.__turn(h, -18, 0), hold), -0.375, 0);
        check(`持ち方 ${hold}°・上下`, await page.evaluate((h) => window.__turn(h, 0, 12), hold), 0, 0.25);
      }
      if (await page.isVisible(button)) bad.push('動いているのに ボタンが 残る'); if ((await hint()) === before) bad.push('案内が 変わらない');
    } else {
      const b = await page.locator('.tilt').boundingBox(), go = (x, y) => page.evaluate(([x, y]) => { const t = document.querySelector('.tilt'); t.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, pointerType: 'touch', bubbles: true })); return window.__turn(0, 0, 0, 30); }, [x, y]);
      check('指・マウスで 右', await go(b.x + b.width * 0.9, b.y + b.height / 2), 0.4, 0); check('指・マウスで 左下', await go(b.x + b.width * 0.1, b.y + b.height * 0.8), -0.4, 0.3);
      if (ask === 'deny' && ((await page.isVisible(button)) || (await hint()) === before)) bad.push('断ったあとの 案内が 変わらない');
    }
    if (process.env.SHOW) await page.locator('.result__card').screenshot({ path: `${process.env.SHOW}/solid-${w}-${sex}${menu}.png` });
    const over = await page.evaluate((w) => document.documentElement.scrollWidth - w, w); if (over > 0) bad.push(`横に ${over}px はみ出す`);
    if (bad.length) note(`${tag}: ${bad.join(' / ')}`);
    await ctx.close();
  };

  // 大会の数と 並ぶ紋章・レジェンドリーグの 10 段。紋章の数と 見出しの数が 食い違わない・のぼりきると はじめから
  const legend = (lang, w, h) => async () => {
    const tag = `レジェンド ${lang} ${w}x${h}`, { ctx, page } = await open(tag, base + (lang === 'en' ? 'en/' : ''), touch(w, h)), bad = [];
    const n = await page.evaluate(() => ({ h: document.querySelector('.tile--cup h3').textContent, crests: document.querySelectorAll('.crests div:first-child .strip').length }));
    if (!n.h.includes(String(n.crests))) bad.push(`見出し「${n.h}」と 紋章 ${n.crests} 個`);
    await page.evaluate(() => document.querySelector('.tile--legend').scrollIntoView({ behavior: 'instant', block: 'center' })); await page.waitForTimeout(300);
    for (let i = 1; i <= 11; i++) {
      await page.click('[data-climb]');
      const r = await page.evaluate(() => {
        const box = document.querySelector('.tile--legend').getBoundingClientRect(), gifts = [...document.querySelectorAll('.gift')].map((g) => g.getBoundingClientRect()), text = [...document.querySelectorAll('.tile--legend :is(h3,p,button)')].map((g) => g.getBoundingClientRect());
        const hit = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0;
        return { on: document.querySelectorAll('.stairs li.on').length, line: document.querySelector('[data-legend]').textContent, name: document.querySelector('.stairs .now').dataset.gift || '', button: document.querySelector('[data-climb]').textContent,
          out: gifts.some((g) => g.left < box.left || g.right > box.right || g.top < box.top), over: gifts.some((g, i) => text.some((t) => hit(g, t)) || gifts.some((q, j) => j > i && hit(g, q))) };
      });
      const want = i === 11 ? 1 : i;
      if (r.on !== want || !r.line.includes(String(want === 10 && lang === 'en' ? 'ten' : want)) || !r.line.includes(r.name) || /\{|undefined/.test(r.line) || !!r.name !== [1, 3, 5, 7, 10].includes(want)) bad.push(`${i} 回目: ${JSON.stringify(r)}`);
      if (r.out || r.over) bad.push(`${i} 回目: ごほうびが ${r.out ? '枠から 出る' : '重なる'}`);
      if (process.env.SHOW && (i === 5 || i === 10)) { await page.waitForTimeout(400); await page.locator('.tile--legend').screenshot({ path: `${process.env.SHOW}/legend-${lang}-${w}-${i}.png` }); }
    }
    if (process.env.SHOW) await page.locator('.tile--cup').screenshot({ path: `${process.env.SHOW}/cup-${lang}-${w}.png` });
    if (bad.length) note(`${tag}: ${bad.join(' / ')}`);
    await ctx.close();
  };

  const jobs = [
    run('ja', 0, 'speed'), run('ja', 1, 'technique'), run('en', 2, 'power'), run('ja', -1, 'balance'), challenge, skip,
    layout('ja', 320, 568), layout('ja', 375, 667), layout('ja', 390, 760), layout('ja', 768, 1024), layout('ja', 1024, 700), layout('ja', 1440, 900), layout('ja', 1920, 1080),
    layout('en', 320, 568), layout('en', 390, 760), layout('en', 1280, 720), layout('en', 1280, 600),
    still('ja', false), still('en', false), still('ja', true), still('en', true), still('ja', true, 844, 390),
    head(''), head('en/'), head('c/boy-speed-0/'), head('en/c/girl-balance-5/'), art(),
    words(390, 664), words(393, 852), words(320, 568), words(1440, 900),
    facing(390, 664), facing(1280, 800),
    depth('ja', 1243, 752), depth('ja', 1920, 1080), depth('en', 1024, 700), depth('ja', 900, 640), depth('ja', 820, 1180),
    depth('ja', 390, 664), depth('en', 390, 664), depth('ja', 375, 553), depth('en', 375, 553), depth('en', 320, 568), depth('ja', 393, 852),
    layout('ja', 900, 640), layout('en', 820, 1180),
    cue('ja', 390, 664), cue('en', 320, 568), cue('en', 375, 553), cue('ja', 393, 852), cue('ja', 1243, 752), cue('en', 900, 640), cue('ja', 1920, 1080),
    things('ja', 1243, 752), things('ja', 1920, 1080), things('en', 1024, 700), things('ja', 900, 640), things('ja', 390, 664), things('en', 320, 568), things('en', 375, 553), things('ja', 393, 852),
    aim(1243, 752), aim(390, 664), column('ja', 1243, 752), column('ja', 900, 640), column('en', 1024, 700), column('ja', 1920, 1080),
    ...[['ja', 390, 664], ['en', 390, 664], ['ja', 375, 553], ['en', 320, 568], ['ja', 393, 852]].map((a) => depth(...a, '?vs=girl-technique-4')),
    solid('ja', 390, 664, 'grant', 'boy', 0), solid('en', 320, 568, 'grant', 'girl', 1), solid('ja', 375, 553, 'deny', 'girl', 2), solid('en', 390, 664, 'deny', 'boy', -1),
    solid('ja', 393, 852, 'free', 'girl', 0), solid('en', 390, 664, 'free', 'boy', 1), solid('ja', 1243, 752, 'mouse', 'boy', 2), solid('en', 1024, 700, 'mouse', 'girl', -1),
    legend('ja', 390, 664), legend('en', 320, 568), legend('ja', 1243, 752), legend('en', 900, 640),
  ];
  const only = process.env.ONLY ? new Set(process.env.ONLY.split(',').map(Number)) : null;
  const queue = jobs.map((f, i) => [f, i]).filter(([, i]) => !only || only.has(i));
  await Promise.all([0, 1, 2].map(async () => { for (let j = queue.shift(); j; j = queue.shift()) await j[0]().catch((e) => note(`検査 ${j[1]} が止まった: ${e.message.split('\n').slice(0, process.env.ONLY ? 40 : 3).join(' ')}`)); }));
  await close();
  console.log(problems.length ? `\n${problems.length} 件の問題` : `\nOK: 問題なし（${only ? only.size : jobs.length} 種）`);
  process.exit(problems.length ? 1 : 0);
})().catch((e) => { console.error(e.message); process.exit(1); });
