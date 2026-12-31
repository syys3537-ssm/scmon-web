/**
 * ステージ。縦のスクロール → 横へのドリブル。看板とボタンは DOM（世界と一緒に動く）で、Canvas は その奥と手前の 2 枚。
 *   奥 … 背景・看板の柱・ロゴ・影のエース・拾う物・紙ふぶき / 手前 … 人・ボール・効果（看板の前を走る。どこで止めても 顔が 板に隠れない）
 *   位置 u … 0（庭）〜 7（決勝）。整数の所で「止まる」
 *   ボール … logo（ロゴの点）→ free（物理）→ foot（足元）→ shot（タップした所へ）→ free …
 */
import { drawBg, drawClip, drawFx, dotText, fxFrames, image, load, ready, clamp, smooth, rnd, clipOf, BODY, BALL, HAS_BALL, POSE } from './art';
import { S, trained, atlasOf, clipIn, decideAce, decideJunior, emit, scores, t, type Form } from './state';
import { fill } from '../lib/copy';
import { se, scrollNote } from './sound';

const INK = '#14203c';
export const LAST = 7;
const LV = [1, 3, 7, 10, 13, 17, 20, 30];
const $ = <T extends HTMLElement>(q: string, r: ParentNode = document): T => r.querySelector<T>(q)!;

/** 冒頭の庭: 見ている人の時計と日付（位置情報・通信は使わない。行事の期間は アプリと同じ） */
export function yardNow(d = new Date()): { bg: string; night: boolean; fall: string; deco: string } {
  const h = d.getHours();
  const md = (d.getMonth() + 1) * 100 + d.getDate();
  const night = h < 5 || h >= 19;
  const time = night ? 'night' : h < 10 ? 'morning' : h < 16 ? 'day' : 'evening';
  const winter = md >= 1221 || md < 301;
  const snow = winter && d.getDate() % 10 < 3;
  const fall = snow ? 'snow' : md >= 321 && md <= 415 ? 'petal' : md >= 1101 && md <= 1205 ? 'leaf' : night && md >= 601 && md <= 720 ? 'firefly' : '';
  const deco = md >= 1228 || md <= 107 ? 'kadomatsu' : md >= 420 && md <= 505 ? 'koinobori' : md >= 701 && md <= 707 ? 'tanabata' : md >= 1020 && md <= 1031 ? 'pumpkin' : md >= 1210 && md <= 1225 ? 'tree' : '';
  return { bg: snow ? (night ? 'yard-snow-night' : 'yard-snow') : `yard-${time}`, night, fall, deco };
}

interface P { fx?: string; text?: string; color?: string; x: number; y: number; vx: number; vy: number; g: number; life: number; age: number; size: number; spin: number; rot: number; loop?: boolean; world?: boolean }

export function startStage(root: HTMLElement): { goto: (u: number) => void; restart: () => void } {
  const pin = $('.level__pin', root);
  const cv = $<HTMLCanvasElement>('canvas', pin), cvFront = $<HTMLCanvasElement>('.level__front', pin);
  const back = cv.getContext('2d', { alpha: false })!, front = cvFront.getContext('2d')!;
  let c = back; // いま描いている方。切り替えるのは draw() だけ
  const stops = [...root.querySelectorAll<HTMLElement>('.stop')];
  const logoEl = $('.hero__logo', root);
  const svh = $('.level__svh', root);
  const hud = document.body;
  const yard = yardNow();
  const BGS = [yard.bg, 'dining', 'school', 'evolution', 'park', 'town', 'evolution', 'stadium'];

  hud.classList.toggle('night', yard.night);
  let cam = 0, W = 0, H = 0, Hs = 0, dpr = 1, gap = 0, ground = 0, wide = false;
  let logoBox = { x: 0, y: 0, w: 1, h: 1 };
  let signs: { x: number; y: number; w: number; h: number }[] = [];
  let maxDpr = 2;

  function resize(): void {
    W = pin.clientWidth; H = pin.clientHeight; Hs = svh.clientHeight || H;
    wide = W >= 820;
    dpr = Math.min(maxDpr, devicePixelRatio || 1);
    for (const v of [cv, cvFront]) { v.width = Math.round(W * dpr); v.height = Math.round(H * dpr); }
    gap = wide ? Math.max(W * 0.86, 940) : W * 1.35;
    measure();
    setGround();
  }
  let room = { top: 0, foot: 0, right: 0 }; // 冒頭の 文の下のふち・ボタンの上のふち・文とボタンの右のふち
  /** 足元の高さ。携帯の冒頭は 文と ボタンの間（測って決める）、走り出したら 看板の下に選手が見える所まで下げる */
  function setGround(): void {
    if (wide) { ground = Hs * 0.85; return; }
    const run = Math.min(Hs * (Hs < 700 ? 0.92 : 0.87), Hs - 62); // 下の案内（下へスクロール）に 足が かからない
    ground = heroGround() + (run - heroGround()) * smooth((cam - 0.1) / 0.6);
  }
  const heroGround = (): number => Math.min(room.foot - 8 - Hs * 0.016, Math.max(Hs * 0.8, room.top + Hs * 0.27));
  function measure(): void {
    const [a, b] = ['.hero__top', '.hero__foot'].map((q) => $(q, root));
    const right = Math.max(...[...root.querySelectorAll<HTMLElement>('.hero h1 span, .hero__lead span, .hero__row .btn')].map((el) => el.offsetLeft + el.offsetWidth));
    room = { top: a.offsetTop + a.offsetHeight, foot: b.offsetTop, right };
    signs = stops.map((el) => ({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight }));
    const s0 = signs[0];
    logoBox = { x: s0.x + logoEl.offsetLeft, y: s0.y + logoEl.offsetTop, w: logoEl.offsetWidth, h: logoEl.offsetHeight };
  }

  // ── スクロール → 位置
  const span = (): number => root.offsetHeight - H;
  const top = (): number => root.getBoundingClientRect().top + scrollY;
  const raw = (): number => clamp((scrollY - top()) / Math.max(1, span())) * LAST;
  const hold = (r: number): number => { const i = Math.floor(r); return i + smooth((r - i - 0.2) / 0.6); };
  const goto = (u: number): void => scrollTo({ top: top() + (span() * u) / LAST, behavior: 'smooth' });

  cam = hold(raw());
  let vel = 0, dir = 1, rest = 0, stride = 0, noteAt = Math.floor(cam * 16);
  let lastY = scrollY, lastT = 0, feintDir = 0, feintY = scrollY;
  addEventListener('scroll', () => {
    const now = performance.now();
    const dy = scrollY - lastY;
    if (raw() < LAST && raw() > 0 && Math.abs(dy) < H * 2) {
      if (!S.startedAt) S.startedAt = now;
      const v = Math.abs(dy) / Math.max(8, now - lastT) * 1000 / H;
      if (!S.type) { S.travelled += Math.abs(dy); if (v > 2.6 && v < 40) S.fast += Math.abs(dy); }
      const d = Math.sign(dy);
      if (d && d !== feintDir) {
        if (Math.abs(scrollY - feintY) > H * 0.12 && feintDir) { if (!S.type) S.feints++; }
        feintDir = d; feintY = scrollY;
      }
    }
    lastY = scrollY; lastT = now;
  }, { passive: true });

  // ── 粒
  let parts: P[] = [];
  const add = (p: Partial<P> & { x: number; y: number }): void => {
    if (parts.length < 140) parts.push({ vx: 0, vy: 0, g: 0, life: 0.6, age: 0, size: 40, spin: 0, rot: 0, ...p });
  };
  // 看板の文や ボタンと 重なると 読めないので、文字と小さい絵は そこを避けて置く（携帯では 看板の下のふちが 頭の すぐ上まで来る）
  const covers = [...root.querySelectorAll<HTMLElement>('.sign, .evo, .hero__top, .hero__foot'), ...document.querySelectorAll<HTMLElement>('.cue, .jump, .hud')];
  function covered(): { l: number; t: number; r: number; b: number }[] {
    const p = pin.getBoundingClientRect(), slip = wide && Math.abs(vel) > 40 ? W * 0.3 : 0; // 動いている間は 通る分も
    return covers.filter((el) => getComputedStyle(el).visibility !== 'hidden' && !(cam > 0.55 && el.closest('.hero'))).map((el) => el.getBoundingClientRect()).filter((r) => r.width && r.height)
      .map((r) => ({ l: r.left - p.left - slip, t: r.top - p.top, r: r.right - p.left + slip, b: r.bottom - p.top }));
  }
  /** 効果の文字。足元の下で 看板にも ほかの文字にも 重ならない段へ。ふさがっていれば 冒頭は 頭の上、ほかは 体の手前 */
  function pop(text: string, color = '#ffd23f', at = boyX(), high = 1.1): void {
    const big = text === 'LEVEL UP', size = (wide ? 32 : 24) * (big ? 1.35 : 1), life = big ? 1.6 : 1.2;
    c.font = `${size}px "SCM Dot"`;
    const half = c.measureText(text).width / 2 + size * 0.2, x = clamp(at, half + 6, W - half - 6), feet = ground + boyH() * 0.1 + size * 0.6;
    const walls = covered(), hits = (y: number, l: number, t: number, r: number, b: number): boolean => l < x + half && r > x - half && t < y + size * 0.6 && b > y - size * 0.6;
    // 頭の上は 冒頭だけ（走り出すと 次の看板が そこへ来る）
    const body = [0.2, 0.3, 0.4, 0.5].map((k) => ground - boyH() * k), free = (y: number): boolean => y + size * 0.6 < H && y - size * 0.6 > 0 && !walls.some((w) => hits(y, w.l, w.t, w.r, w.b));
    const open = [feet, feet + size * 1.3, feet + size * 2.6, ...(cam < 0.15 ? [ground - boyH() * high] : []), ...body].filter(free);
    const old = (y: number): P[] => parts.filter((p) => p.text && hits(y, p.x - p.size * 4, p.y - p.size * 0.6, p.x + p.size * 4, p.y + p.size * 0.6));
    const under = open.filter((y) => y > ground), y = under.find((v) => !old(v).length) ?? under[0] ?? open[0] ?? body[0];
    const gone = old(y); parts = parts.filter((p) => !gone.includes(p)); // 埋まっていたら 前の文字と入れ替える
    add({ text, x, y, vy: -6, life, size, color });
  }
  /** 頭の上に出す小さい絵の高さ。看板の裏に入るなら 看板の下まで下げる（rise = 上へ動く分） */
  function overHead(x: number, size: number, rise = 0): number {
    const y = ground - boyH() * 1.12;
    return covered().reduce((v, w) => (w.l < x + size / 2 && w.r > x - size / 2 && w.t < v && w.b < ground ? Math.max(v, w.b + size / 2 + rise) : v), y);
  }
  const confetti = (n = 26): void => { for (let i = 0; i < n; i++) add({ fx: 'confetti', x: rnd(0, W), y: rnd(-120, -10), vx: rnd(-40, 40), vy: rnd(180, 420), life: rnd(1.6, 2.6), size: rnd(26, 60), spin: rnd(-3, 3) }); };
  let shake = 0, flash = 0;

  // ── ロゴのドット（素材の 10px 角 = 1 粒）
  const CELL = 10, HOLE = { x: 762, y: 165, r: 61 };
  let cells: { sx: number; sy: number; x: number; y: number; vx: number; vy: number; rest: number }[] = [];
  let logoCv: HTMLCanvasElement | null = null;
  let loose = false;
  function prepareLogo(): void {
    const img = image('logo');
    if (!img || logoCv) return;
    logoCv = document.createElement('canvas');
    logoCv.width = img.width; logoCv.height = img.height;
    const g = logoCv.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'destination-out';
    g.beginPath(); g.arc(HOLE.x, HOLE.y, HOLE.r, 0, 7); g.fill();
    g.globalCompositeOperation = 'source-over';
    const d = g.getImageData(0, 0, img.width, img.height).data;
    for (let sy = 0; sy < img.height; sy += CELL) for (let sx = 0; sx < img.width; sx += CELL) {
      const at = (Math.min(img.height - 1, sy + 5) * img.width + Math.min(img.width - 1, sx + 5)) * 4 + 3;
      if (d[at] > 40) cells.push({ sx, sy, x: 0, y: 0, vx: 0, vy: 0, rest: 0 });
    }
  }
  function blast(px: number, py: number, power: number): number {
    const s = logoBox.w / 960;
    const R = (wide ? 150 : 105) * power;
    let n = 0;
    for (const k of cells) {
      const x = logoBox.x + (k.sx + 5) * s + k.x - cam * gap, y = logoBox.y + (k.sy + 5) * s + k.y;
      const dx = x - px, dy = y - py, d = Math.hypot(dx, dy) || 1;
      if (d > R) continue;
      const f = (1 - d / R) * 900 * power;
      k.vx += (dx / d) * f + rnd(-120, 120) + 160; k.vy += (dy / d) * f + rnd(-260, 60);
      k.rest = rnd(0.45, 1); n++;
    }
    if (n) loose = true;
    return n;
  }
  function stepLogo(dt: number): void {
    if (!loose) return;
    let moving = false;
    for (const k of cells) {
      if (!k.x && !k.y && !k.vx && !k.vy) continue;
      moving = true;
      if (k.rest > 0) { k.rest -= dt; k.vy += 1500 * dt; k.vx *= 1 - 0.6 * dt; }
      else { k.vx += (-k.x * 130 - k.vx * 17) * dt; k.vy += (-k.y * 130 - k.vy * 17) * dt; }
      k.x += k.vx * dt; k.y += k.vy * dt;
      const floor = ground - logoBox.y - k.sy * (logoBox.w / 960);
      if (k.y > floor) { k.y = floor; k.vy *= -0.4; k.vx *= 0.7; }
      if (k.rest <= 0 && Math.abs(k.x) < 0.5 && Math.abs(k.y) < 0.5 && Math.abs(k.vx) + Math.abs(k.vy) < 14) k.x = k.y = k.vx = k.vy = 0;
    }
    loose = moving;
  }
  function drawLogo(): void {
    if (!logoCv) return;
    const ox = logoBox.x - cam * gap;
    if (ox > W || ox + logoBox.w < -200) return;
    c.imageSmoothingEnabled = true;
    if (!loose) { c.drawImage(logoCv, ox, logoBox.y, logoBox.w, logoBox.h); return; }
    const s = logoBox.w / 960, z = CELL * s + 0.6;
    for (const k of cells) c.drawImage(logoCv, k.sx, k.sy, CELL, CELL, ox + k.sx * s + k.x, logoBox.y + k.sy * s + k.y, z, z);
  }

  // ── 主人公とボール
  /** 背の低い携帯（iPhone SE など）は 看板の下が狭いので、頭が 看板の文に かからない所まで 小さくする */
  const boyH = (): number => {
    if (wide) return Hs * (0.4 - 0.06 * smooth(cam));
    const first = clamp((heroGround() - room.top - 2) / grow(), Hs * 0.15, Hs * 0.27);
    return first + (Hs * (0.25 - 0.075 * clamp((640 - Hs) / 70)) - first) * smooth(cam);
  };
  const evoStop = (): boolean => Math.abs(cam - 3) < 0.36 || Math.abs(cam - 6) < 0.36;
  function boyX(): number {
    const base = wide ? W * (0.72 - 0.44 * smooth(cam / 0.8)) : W * (0.5 - 0.16 * smooth(cam / 0.8));
    const near = Math.max(1 - Math.abs(cam - 3) / 0.5, 1 - Math.abs(cam - 6) / 0.5);
    return base + (W * (wide ? 0.3 : 0.5) - base) * smooth(near * 1.6);
  }
  const ball = { st: 'logo' as 'logo' | 'free' | 'foot' | 'shot', x: 0, y: 0, vx: 0, vy: 0, rot: 0, t: 0, fx: 0, fy: 0, tx: 0, ty: 0, still: 0 };
  let act: { clip: string; until: number; from: number; rate: number } | null = null;
  let boyDx = 0, dash = 0, clock = 0;
  const play = (clip: string, sec: number, rate = 9): void => { act = { clip, from: clock, until: clock + sec, rate }; };
  const footX = (): number => boyX() + boyDx + boyH() * 0.3 * dir;
  const grow = (): number => (S.form === 'kid' ? 1 : S.form === 'attacker' || S.form === 'allround' ? 1.05 : 1.1);
  const ballR = (): number => (boyH() * grow() * BALL) / 2;

  /** 原画は 右向き。左向きは 反転なので 背番号が 裏返る → 左向きは 走る・ける間だけで、立ち止まったら 必ず ここで戻す（SCMON の ART_DIRECTION と同じ決まり） */
  function faceRight(): void {
    if (ball.st === 'foot') Object.assign(ball, { st: 'free', x: footX(), y: ground - ballR(), vx: 0, vy: 0, still: 2 }); // 足元のボールは 転がって 右足へ
    dir = 1;
  }
  /** ける。足元に（または 近くに）ボールがあれば 飛ばし、無ければ 空振りの絵だけ */
  function strike(tx: number, ty: number, has = true): void {
    play('strike', 0.36, 5.6);
    if (has) Object.assign(ball, { st: 'shot', t: 0, fx: footX(), fy: ground - ballR(), tx, ty });
    se('kick');
  }
  function shootAt(x: number, y: number): void {
    if (evoLock()) return;
    if (ball.st === 'logo') { ball.st = 'free'; const b = logoBall(); ball.x = b.x; ball.y = b.y; ball.vx = -40; ball.vy = -260; se('kick'); return; }
    if (ball.st === 'shot') return;
    if (ball.st === 'free' && Math.hypot(ball.x - footX(), ball.y - ground) > boyH() * 1.1) { ball.still = 2; return; }
    if (!S.startedAt) S.startedAt = performance.now();
    if (!S.type) S.kicks++;
    dir = x >= boyX() ? 1 : -1;
    strike(x, Math.min(y, ground - 20));
    add({ fx: 'dust', x: footX(), y: ground - 8, life: 0.35, size: boyH() * 0.4 });
    emit();
  }
  function logoBall(): { x: number; y: number; d: number } {
    const s = logoBox.w / 960;
    return { x: logoBox.x + HOLE.x * s - cam * gap, y: logoBox.y + HOLE.y * s, d: 118 * s };
  }
  function land(): void {
    const { tx, ty } = ball;
    add({ fx: 'impact', x: tx, y: ty, life: 0.3, size: boyH() * 0.5 });
    shake = Math.max(shake, 7);
    const inLogo = blast(tx, ty, 1);
    if (inLogo) { S.logo++; se('hit'); } else se('get');
    if (cam < 0.3 && inLogo === 0) forms.forEach((f, i) => { if (Math.abs(f.x - tx) < boyH() * 0.3 && ty > ground - boyH() * 1.2) { f.hop = 1; pop('？', '#fff3d2', f.x, 1.05); void i; } });
    stops.forEach((el, i) => {
      if (i === 0) return;
      const r = el.getBoundingClientRect(), p = pin.getBoundingClientRect();
      if (tx > r.left && tx < r.right && ty > r.top - p.top && ty < r.bottom - p.top) el.firstElementChild?.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-3deg) translateY(4px)' }, { transform: 'rotate(2deg)' }, { transform: 'rotate(0)' }], { duration: 360 });
    });
    Object.assign(ball, { st: 'free', x: tx, y: ty, vx: -dir * rnd(40, 160), vy: -rnd(120, 300), still: 0 });
  }
  function stepBall(dt: number): void {
    const r = ballR();
    if (ball.st === 'logo') { if (cam > 0.04) { shootAt(0, 0); } return; }
    if (ball.st === 'shot') {
      ball.t += dt / 0.3;
      const k = clamp(ball.t);
      ball.x = ball.fx + (ball.tx - ball.fx) * k;
      ball.y = ball.fy + (ball.ty - ball.fy) * k - Math.sin(k * Math.PI) * H * 0.05;
      ball.rot += dt * 30;
      if (S.form === 'power' || k > 0.1) add({ fx: 'sparkle', x: ball.x, y: ball.y, life: 0.22, size: r * 1.6 });
      if (k >= 1) land();
      return;
    }
    if (ball.st === 'free') {
      ball.vy += 2300 * dt; ball.x += ball.vx * dt; ball.y += ball.vy * dt; ball.rot += (ball.vx * dt) / r;
      if (cam < 0.3) blast(ball.x, ball.y, 0.24);
      if (ball.y > ground - r) { ball.y = ground - r; if (ball.vy > 120) { ball.vy *= -0.58; if (ball.vy < -200) se('get'); } else { ball.vy = 0; ball.still += dt * 3; } }
      if (ball.x < r || ball.x > W - r) { ball.x = clamp(ball.x, r, W - r); ball.vx *= -0.7; }
      ball.still += dt * 0.7;
      const need = ball.still > 1 || Math.abs(vel) > 60;
      if (need) {
        const dx = footX() - ball.x;
        ball.vx = clamp(dx * 9, -1500, 1500);
        if (Math.abs(dx) < r * 1.2 && ball.y > ground - r * 3) { ball.st = 'foot'; ball.vy = 0; }
      } else ball.vx *= 1 - 0.5 * dt;
    }
  }

  // ── 進化
  let evo: { from: Form; to: Form; t: number; big: boolean } | null = null;
  let done1 = false, done2 = false, evoWait = 0;
  const evoLock = (): boolean => !!evo && evo.t < 1.5;
  const evo1El = $('[data-evo="1"]', root), evo2El = $('[data-evo="2"]', root);
  function begin(big: boolean, quick: boolean): void {
    // 前の進化を 追い越したときは、先に そちらを終わらせる
    if (evo && evo.t < 1.2) { S.form = evo.to; reveal(evo.big); }
    evo = null;
    const from = S.form;
    const to: Form = big ? decideAce() : decideJunior();
    if (big) { done2 = true; if (from === 'kid') done1 = true; } else done1 = true;
    if (quick) { S.form = to; reveal(big); emit(); return; }
    evo = { from, to, t: 0, big };
    se('flash');
  }
  function reveal(big: boolean): void {
    const el = big ? evo2El : evo1El;
    if (big) {
      $('[data-type-name]', el).textContent = t.types[S.type!].name;
      $('[data-reason]', el).textContent = fill(t.evo2.because, { reason: S.reason });
      el.dataset.type = S.type!;
    } else $('[data-type-name]', el).textContent = S.form === 'attacker' ? t.evo1.attacker : t.evo1.allround;
    el.classList.add('on');
  }
  function stepEvo(dt: number): void {
    // 先に PK で エースになってから 戻ってきた人: もう育っているので 看板だけ出す
    if (S.type && !done2) { done1 = done2 = true; evo = null; evo1El.classList.add('on'); reveal(true); }
    if (cam > 2.86 && !done1) begin(false, cam > 3.6);
    if (cam > 5.86 && !done2) begin(true, cam > 6.6);
    if (!evo) return;
    // 絵が届くまでは 光ったまま待つ（長くても 5 秒）
    if (evo.t > 1.05 && evo.t < 1.2 && !ready(atlasOf(S.sex, evo.to)) && (evoWait += dt) < 5) return;
    evoWait = 0;
    const before = evo.t;
    evo.t += dt;
    if (before < 1.2 && evo.t >= 1.2) {
      S.form = evo.to; flash = 1; shake = 16; se('evolve'); confetti(evo.big ? 44 : 22); reveal(evo.big);
      navigator.vibrate?.(60);
      emit();
    }
    if (evo.t > 1.5 && !evoStop()) evo = null;
  }

  // ── 冒頭のエースたち（影のまま）・仲間・拾う物
  const forms = [0, 1, 2, 3].map(() => ({ x: 0, hop: 0 }));
  const aces = ['Speed', 'Technique', 'Power', 'Balance'];
  const items = [0.42, 0.62, 1.4, 1.62, 3.42, 3.62, 4.42, 4.62, 6.5].map((u, i) => ({ u, fx: ['onigiri', 'banana', 'cleats', 'confidence', 'milk', 'confidence', 'curry', 'cleats', 'trophy'][i], got: false }));
  const MATES = ['mobGirl', 'mobBoy', 'mobGirl', 'mobBoy', 'mobGirl', 'mobBoy', 'gk'];
  /** 拾う物の横の位置。PC は 看板が 物の高さまで 下りてくるので、看板 k の右のふちと 次の看板の 間に置く（携帯は 看板の下を 通る） */
  function itemX(it: { u: number }): number {
    const k = Math.floor(it.u), s = signs[k], far = it.u - k > 0.5;
    if (!wide || !s || !stops[k].querySelector('.sign')) return boyX() + (it.u - cam) * gap;
    return s.x + s.w + (gap - s.w) * (far ? 0.7 : 0.2) + (k - cam) * gap;
  }
  let cheer = 0, rivalX = 0;

  function drawForms(): void {
    const strip = image('forms');
    const seen = clamp((0.56 - cam) / 0.12);
    if (!strip || !seen) return;
    const n = 14, w = strip.width / n, h = strip.height;
    const size = boyH() * 0.92;
    aces.forEach((_, i) => {
      const x = (wide ? W * (0.54 + 0.132 * i) : W * (0.13 + 0.247 * i)) - cam * gap;
      const f = forms[i]; f.x = x;
      f.hop = Math.max(0, f.hop - 0.03);
      const y = ground - boyH() * 0.16 - Math.abs(Math.sin(f.hop * Math.PI * 2)) * 24;
      shadowForm(strip, (S.sex === 'girl' ? 7 : 0) + 3 + i, w, h, x, y, size);
      c.globalAlpha = seen; dotText(c, '?', x, y - size * 0.36, wide ? 48 : 32, '#fff3d2', '', 0); c.globalAlpha = 1;
    });
  }
  const shade = document.createElement('canvas');
  let shadeKey = '';
  function shadowForm(strip: HTMLImageElement, idx: number, w: number, h: number, x: number, y: number, size: number): void {
    if (shadeKey !== S.sex) {
      shadeKey = S.sex; shade.width = strip.width; shade.height = h;
      const g = shade.getContext('2d')!;
      g.drawImage(strip, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = INK; g.fillRect(0, 0, shade.width, h);
    }
    const s = size / h;
    c.globalAlpha = 0.86 * clamp((0.56 - cam) / 0.12);
    c.drawImage(shade, Math.round(idx * w), 0, w, h, x - (w * s) / 2, y - size, w * s, size);
    c.globalAlpha = 1;
  }

  function drawPosts(): void {
    c.fillStyle = INK;
    signs.forEach((s, i) => {
      if (!i || i === 3 || i === 6) return;
      const x = s.x + i * gap - cam * gap;
      if (x > W || x + s.w < 0) return;
      for (const k of [0.14, 0.86]) {
        c.fillStyle = INK; c.fillRect(x + s.w * k - 9, s.y + s.h - 6, 18, ground - boyH() * 0.1 - s.y - s.h + 6);
        c.fillStyle = '#a8642c'; c.fillRect(x + s.w * k - 5, s.y + s.h - 6, 10, ground - boyH() * 0.1 - s.y - s.h + 2);
      }
    });
  }

  function drawBoy(): void {
    const x = boyX() + boyDx, h = boyH();
    const unit = (h * grow()) / BODY;
    const form: Form = ready(atlasOf(S.sex, S.form)) ? S.form : 'kid'; // 絵が届いていなければ 子どもの姿のまま
    const atlas = atlasOf(S.sex, form);
    if (evo && Math.abs(cam - (evo.big ? 6 : 3)) < 0.5) {
      const e = evo, near = 1 + 0.18 * smooth(e.t);
      if (e.t < 1.2) {
        const blink = e.t > 0.25 && Math.floor(e.t * (6 + e.t * 18)) % 2 === 1;
        const f = blink ? e.to : e.from;
        const a = ready(atlasOf(S.sex, f)) ? f : e.from;
        drawFx(c, 'pillar', (clock * 12) % 4, x, ground - h * 0.45, h * 1.2, { alpha: 0.9 });
        drawClip(c, atlasOf(S.sex, a), clipIn(a, 'idle'), 0, x, ground, unit * near, { tint: e.t > 0.25 ? '#fffdf2' : undefined });
      } else {
        const k = e.t - 1.2;
        drawFx(c, 'burst', (clock * 10) % 4, x, ground - h * 0.35, h * (1.6 + 0.1 * Math.sin(clock * 6)));
        drawClip(c, atlas, e.big ? 'celebrate' : clipIn(form, 'evolve'), e.big ? (k < 0.9 ? POSE[form] ?? 1 : clock * 5) : k < 0.16 ? 1 : 2, x, ground - Math.max(0, Math.sin(clamp(k / 0.5) * Math.PI)) * h * 0.28, unit * 1.2);
      }
      return;
    }
    const hop = cheer > 0 ? Math.abs(Math.sin(cheer * 9)) * h * 0.16 : 0;
    drawFx(c, 'shadow_l', 0, x, ground, h * 0.6, { alpha: 0.4 });
    const moving = Math.abs(vel) > 40 || dash > 0;
    let clip = 'idle', frame = clock * 4;
    if (act && clock < act.until) {
      clip = act.clip; frame = (clock - act.from) * act.rate;
      if (clip === 'strike') frame = Math.min(1, frame);
    } else if (moving) { clip = 'dribble'; frame = stride; }
    else if (form === 'kid' && Math.abs(cam - 1) < 0.12) { clip = 'eat'; frame = 0; }
    // ボール入りの絵は 足元に ボールがあるときだけ。女の子のスピードタイプの ドリブルは 原画に にじみがあるので 走る絵 + ボール
    if (HAS_BALL.has(clip) && (ball.st !== 'foot' || (S.sex === 'girl' && form === 'speed') || !clipOf(atlas, clipIn(form, clip)))) clip = 'run';
    if (!clipOf(atlas, clipIn(form, clip))) { clip = 'idle'; frame = clock * 4; }
    const own = ball.st === 'foot' && !HAS_BALL.has(clip) && clip !== 'eat';
    const flip = dir < 0 && clip !== 'eat';
    drawClip(c, atlas, clipIn(form, clip), frame, x, ground - hop, unit, { flip });
    if (own) drawFx(c, 'ball', (((clock * (moving ? 14 : 0)) % 8) + 8) % 8, footX(), ground - ballR(), ballR() * 2);
  }

  function drawMates(front: boolean): void {
    const near = clamp((cam - 4.45) / 0.45) * clamp((5.62 - cam) / 0.12 + 0.3, 0, 1);
    if (near <= 0) return;
    const h = boyH();
    MATES.forEach((m, i) => {
      if (i % 2 === (front ? 1 : 0)) return;
      const row = front ? 1 : -1;
      const spread = wide ? W * 0.075 : W * 0.115;
      const x = boyX() + (wide ? -0.07 * W : -0.02 * W) + (i - 3) * spread - (1 - smooth(near)) * W * (0.9 + i * 0.1);
      const y = ground + row * h * (front ? 0.2 : 0.17);
      const hop = cheer > 0 ? Math.abs(Math.sin(cheer * 9 + i)) * h * 0.2 : 0;
      drawFx(c, 'shadow_l', 0, x, y, h * 0.55, { alpha: 0.35 });
      drawClip(c, 'team', m, clock * 9 + i * 1.7, x, y - hop, (h * 0.98) / BODY);
    });
  }

  function drawWorld(): void {
    const i = clamp(Math.floor(cam), 0, LAST - 1);
    const f = cam - i;
    const scroll = (k: number): number => (cam - k) * gap * 0.62 + W * 0.16;
    const wipe = clamp((f - 0.32) / 0.36);
    drawBg(c, wipe >= 1 ? BGS[i + 1] : BGS[i], W, H, ground, scroll(wipe >= 1 ? i + 1 : i), W * 0.66);
    if (wipe > 0 && wipe < 1) {
      const n = wide ? 22 : 11, z = Math.ceil(W / n), rows = Math.ceil(H / z);
      c.save(); c.beginPath();
      for (let y = 0; y < rows; y++) for (let x = 0; x < n; x++) {
        const noise = Math.abs(Math.sin(x * 12.98 + y * 78.23) * 43758.5) % 1;
        if (wipe * 1.5 > (n - x) / n + noise * 0.42) c.rect(x * z, y * z, z, z);
      }
      c.clip();
      drawBg(c, BGS[i + 1], W, H, ground, scroll(i + 1), W * 0.66);
      c.restore();
    }
  }

  function step(dt: number): void {
    clock += dt; setGround();
    const target = hold(raw());
    const before = cam;
    cam += (target - cam) * Math.min(1, dt * 11);
    if (Math.abs(target - cam) < 0.0004) cam = target;
    vel = ((cam - before) * gap) / Math.max(dt, 0.001);
    if (Math.abs(vel) > 40) { dir = Math.sign(vel); stride += (Math.abs(cam - before) * gap) / (boyH() * 0.2); }
    rest = Math.abs(vel) > 40 || ball.st === 'shot' || (act && clock < act.until) ? 0 : rest + dt;
    if (dir < 0 && rest > 0.15) faceRight();
    const n = Math.floor(cam * 16);
    if (n !== noteAt) { noteAt = n; scrollNote(n); }
    if (Math.abs(vel) > 900 && Math.random() < 0.3) add({ fx: 'dust', x: boyX() - dir * boyH() * 0.3, y: ground - 6, vx: -dir * 120, life: 0.4, size: boyH() * 0.3 });
    if (dash > 0) { dash -= dt; boyDx = Math.sin(clamp(1 - dash / 1) * Math.PI) * W * (wide ? 0.2 : 0.3); stride += dt * 14; if (dash <= 0) boyDx = 0; }
    cheer = Math.max(0, cheer - dt);
    stepEvo(dt); stepBall(dt); stepLogo(dt);
    for (const it of items) {
      if (it.got) continue;
      const x = itemX(it);
      if (x < boyX() + boyH() * 0.25) {
        it.got = true; se('get');
        add({ fx: 'sparkle', x: boyX(), y: ground - boyH() * 0.9, life: 0.4, size: boyH() * 0.4 });
        pop('EXP');
      }
    }
    if (yard.fall && cam < 0.6 && Math.random() < 0.12) add({ fx: yard.fall, x: rnd(0, W), y: yard.fall === 'firefly' ? rnd(H * 0.3, ground) : -20, vx: rnd(-50, 10), vy: yard.fall === 'firefly' ? rnd(-20, 20) : rnd(50, 110), life: yard.fall === 'firefly' ? 2.5 : 9, size: rnd(12, 24), spin: rnd(-1, 1), loop: true });
    parts = parts.filter((p) => { p.age += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.spin * dt; return p.age < p.life && p.y < H + 40 && !(p.loop && cam > 0.55); });
    shake *= 1 - Math.min(1, dt * 9); flash = Math.max(0, flash - dt * 2.4);
  }

  /** 粒 1 つ。紙ふぶきと 空から降る物は 奥（看板の文に かぶらない）、ほかは 手前 */
  const far = (p: P): boolean => !!p.loop || p.fx === 'confetti';
  function drawPart(p: P): void {
    const k = p.age / p.life;
    if (p.text) { c.globalAlpha = clamp((1 - k) * 3); dotText(c, p.text, p.x, p.y, p.size, p.color!); c.globalAlpha = 1; }
    else drawFx(c, p.fx!, p.loop ? (p.age * 5) % fxFrames(p.fx!) : k * fxFrames(p.fx!), p.x, p.y, p.size, { rot: p.rot });
  }
  function draw(): void {
    for (const g of [front, back]) { g.setTransform(dpr, 0, 0, dpr, 0, 0); g.textAlign = 'center'; g.textBaseline = 'middle'; }
    front.clearRect(0, 0, W, H);
    c = back;
    c.fillStyle = yard.night ? '#0f1c3f' : '#6fc3ff'; c.fillRect(0, 0, W, ground - boyH() * 0.4);
    c.fillStyle = yard.night ? '#17512f' : '#8fd43a'; c.fillRect(0, ground - boyH() * 0.4, W, H);
    if (shake > 0.4) { const x = Math.round(rnd(-shake, shake)), y = Math.round(rnd(-shake, shake)); back.translate(x, y); front.translate(x, y); }
    drawWorld();
    drawPosts();
    drawForms();
    if (yard.deco && cam < 1) { // PC では 文の列と 影のエースの間に立てる
      const size = boyH() * (wide ? 0.38 : 0.6);
      drawFx(c, yard.deco, 0, (wide ? Math.max(W * 0.44, room.right + size * 0.56) : W * 1.16) - cam * gap, ground - boyH() * (wide ? 0.36 : 0.42), size);
    }
    drawLogo();
    if (ball.st === 'logo') {
      const b = logoBall(), pulse = Math.max(0, Math.sin(clock * 3));
      drawFx(c, 'ball', 0, b.x, b.y - pulse * 4, b.d * (1 + pulse * 0.06));
    }
    for (const it of items) if (!it.got) {
      const x = itemX(it);
      if (x > -60 && x < W + 60) drawFx(c, it.fx, 0, x, ground - boyH() * 0.5 + Math.sin(clock * 4 + it.u * 9) * 7, boyH() * 0.32);
    }
    parts.filter(far).forEach(drawPart);
    c = front;
    // 公園の相手
    if (cam > 3.4 && cam < 4.7) {
      // 看板が 頭の高さまで 下りてくる画面では、看板の左の ふちまでに 立つ
      const s = signs[4], reach = s.y + s.h > ground - boyH() ? s.x - boyH() * 0.3 : W;
      rivalX = (4 - cam) * gap + Math.min(boyX() + W * (wide ? 0.14 : 0.42), wide ? reach : W);
      drawFx(c, 'shadow_l', 0, rivalX, ground - 4, boyH() * 0.6, { alpha: 0.4 });
      drawClip(c, 'team', 'rival', clock * 4, rivalX, ground - 4, (boyH() * 1.02) / BODY, { flip: true });
    }
    drawMates(false); drawBoy(); drawMates(true);
    if (ball.st === 'free' || ball.st === 'shot') drawFx(c, 'ball', ((Math.floor(ball.rot * 1.3) % 8) + 8) % 8, ball.x, ball.y, ballR() * 2);
    parts.filter((p) => !p.text && !far(p)).forEach(drawPart); parts.filter((p) => p.text).forEach(drawPart); // 文字は いちばん手前
    if (flash > 0) { c.fillStyle = `rgba(255,253,242,${flash})`; c.fillRect(-20, -20, W + 40, H + 40); }
  }

  // ── DOM（看板・表示）
  let shown = -1, lvShown = 0, most = 0;
  const heroFoot = $('.hero__foot', root);
  function dom(): void {
    stops.forEach((el, i) => {
      const x = (i - cam) * gap;
      const off = Math.abs(x) > W * 0.5 + signs[i].w;
      el.style.visibility = off ? 'hidden' : 'visible';
      if (!i) el.style.opacity = String(clamp((0.6 - cam) / 0.15));
      if (!off) el.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`;
    });
    // 冒頭のボタンの列は、走り出したら 先に消す（主人公と 効果の文字が そこを通る）
    const foot = clamp((0.34 - cam) / 0.14);
    heroFoot.style.opacity = String(foot); heroFoot.style.visibility = foot ? '' : 'hidden';
    most = Math.max(most, cam);
    const at = Math.round(cam);
    if (at !== shown) { shown = at; hud.dataset.stop = String(at); }
    const i = Math.min(LAST - 1, Math.floor(most));
    const lvf = LV[i] + (LV[i + 1] - LV[i]) * (most - i);
    const lv = Math.floor(lvf);
    const bar = $('[data-exp]');
    bar.style.transform = `scaleX(${(lvf >= 30 ? 1 : lvf - lv).toFixed(3)})`;
    if (lv !== lvShown) {
      lvShown = lv; $('[data-lv]').textContent = String(lv);
      if (lv > 1 && cam < LAST) { parts = parts.filter((p) => p.text !== 'LEVEL UP' && p.fx !== 'ring'); pop('LEVEL UP', '#fff3d2', boyX(), 1.25); add({ fx: 'ring', x: boyX(), y: ground - 10, life: 0.5, size: boyH() * 0.9 }); }
      hud.classList.remove('lvup'); void hud.offsetWidth; hud.classList.add('lvup');
    }
  }
  onMeters();
  function onMeters(): void {
    const s = scores();
    document.querySelectorAll<HTMLElement>('[data-meter]').forEach((el, i) => { el.style.setProperty('--v', String(clamp(s[i] / 8))); });
  }

  // ── 押したとき
  pin.addEventListener('click', (e) => {
    if ((e.target as Element).closest('a,button,input,label')) return;
    const r = pin.getBoundingClientRect();
    shootAt(e.clientX - r.left, e.clientY - r.top);
  });
  root.addEventListener('focusin', (e) => {
    const i = stops.findIndex((el) => el.contains(e.target as Node));
    if (i >= 0 && Math.abs(cam - i) > 0.5 && (e.target as Element).matches(':focus-visible')) goto(i);
  });
  const say = (el: HTMLElement, s: string): void => { el.textContent = s; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); };
  root.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('button');
    if (!b) return;
    if (b.dataset.food) {
      const n = Number(b.dataset.food);
      S.eat++; play('eat', 1.5, 6); se('eat');
      say($('[data-meal]', root), fill(t.meal.yum, { food: t.meal.foods[n] }));
      add({ fx: ['onigiri', 'curry', 'banana', 'milk'][n], x: boyX(), y: overHead(boyX(), boyH() * 0.36), vy: 120, life: 0.35, size: boyH() * 0.36 });
      add({ fx: 'emo_heart', x: boyX() + boyH() * 0.3, y: overHead(boyX(), boyH() * 0.24, 40), vy: -40, life: 1, size: boyH() * 0.24 });
    } else if (b.dataset.train) {
      const n = Number(b.dataset.train), used = S.train.reduce((a, v) => a + v, 0);
      if (trained()) return;
      S.train[n]++; se('train');
      if (n) strike(boyX() + dir * W * 0.3, ground - boyH() * (n === 1 ? 0.7 : 1.1), ball.st === 'foot'); else play('coneDribble', 0.8, 10);
      pop(`${[t.hud.speed, t.hud.technique, t.hud.power][n]} +1`, ['#ff8d9a', '#8af0a4', '#ffd23f'][n]);
      const left = 4 - used;
      say($('[data-train-left]', root), left ? fill(t.train.left, { n: left }) : t.train.done);
      const count = b.querySelector('i'); if (count) count.textContent = '●'.repeat(S.train[n]);
      
    } else if (b.dataset.choice) {
      const n = Number(b.dataset.choice);
      if (S.type) return;
      S.choice = n;
      root.querySelectorAll('[data-choice]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      const o = t.choice.opts[n];
      $('[data-good]', root).textContent = o.good; $('[data-care]', root).textContent = o.care;
      $('.answer', root).classList.add('on');
      measure();
      if (n === 1) strike(W * 0.96, ground - boyH() * 0.4, ball.st === 'foot');
      else { dash = 1; se(n ? 'hit' : 'get'); if (n === 2) { shake = 8; add({ fx: 'emo_exclaim', x: rivalX, y: overHead(rivalX, boyH() * 0.2), life: 0.9, size: boyH() * 0.2 }); } }
    } else if (b.dataset.call !== undefined) {
      cheer = 1.4; se('train'); say(b, t.team.called);
      const y = overHead(boyX(), boyH() * 0.2, 66);
      for (let i = 0; i < 5; i++) add({ fx: 'emo_heart', x: boyX() + rnd(-0.3, 0.3) * W, y: y + rnd(0, 40), vy: -60, life: 1.1, size: boyH() * 0.2 });
      setTimeout(() => (b.textContent = t.team.call), 1500);
    } else if (b.dataset.goto) document.getElementById(b.dataset.goto)?.scrollIntoView({ behavior: 'smooth' });
    else return;
    emit(); onMeters();
  });
  $('[data-next]').addEventListener('click', () => {
    const i = Math.floor(raw() + 0.3) + 1;
    if (i > LAST) document.getElementById('pk')!.scrollIntoView({ behavior: 'smooth' }); else goto(i);
  });
  root.querySelectorAll<HTMLInputElement>('input[name=sex]').forEach((r) => r.addEventListener('change', () => {
    S.sex = r.value === 'girl' ? 'girl' : 'boy';
    preload(); emit(); pop('♪');
  }));

  // ── 読み込み: 最初に要るもの → 近づいたもの
  const need = (...n: string[]): void => n.forEach((x) => void load(x)); // 2 度目からは 同じ画像を返す。失敗したものは 取り直す
  function preload(): void {
    need(`bg-${yard.bg}`, `${S.sex}-kid`, 'fx', 'logo', 'forms');
    if (cam > 0.02 || idle) need('bg-dining', 'bg-school', 'bg-evolution', `${S.sex}-junior`);
    if (cam > 1.5) need('bg-park', 'team', 'bg-town', 'mark-town');
    if (cam > 3.3) need(`${S.sex}-speed`, `${S.sex}-technique`, `${S.sex}-power`, `${S.sex}-balance`, 'bg-stadium', 'mark-stadium', 'keeper');
  }
  let idle = false;
  setTimeout(() => { idle = true; preload(); }, 2500);

  // ── 毎コマ
  let visible = true, prev = 0, slow = 0, tick = 0;
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; hud.classList.toggle('in-level', visible); }, { rootMargin: '-90px 0px 0px 0px' }).observe(pin);
  function frame(now: number): void {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - prev) / 1000 || 0.016);
    prev = now;
    if (!visible || document.hidden) return;
    if (++tick % 20 === 0) { preload(); onMeters(); }
    // 重い端末では 描く細かさを 落とす
    slow = slow * 0.97 + (dt > 0.026 ? 0.03 : 0);
    if (slow > 0.6 && maxDpr > 1) { maxDpr = maxDpr > 1.5 ? 1.5 : 1; slow = 0; resize(); }
    prepareLogo();
    for (let left = dt; left > 0; left -= 0.017) step(Math.min(left, 0.017));
    draw(); dom();
    hud.classList.toggle('idle', rest > 3);
    hud.classList.toggle('past', scrollY > top() + span() + H * 0.2); // PK が 見えてきたら 案内は 消す
  }
  resize();
  addEventListener('resize', () => { if (pin.clientWidth !== W || pin.clientHeight !== H) resize(); });
  void document.fonts.ready.then(measure);
  const seen = new ResizeObserver(measure); // 書体が届く・挑戦状が出るなどで 文の高さが 変わったら 測り直す
  root.querySelectorAll('.hero__top, .hero__foot, .sign').forEach((el) => seen.observe(el));
  preload();
  requestAnimationFrame(frame);

  return {
    goto,
    restart: () => {
      done1 = done2 = false; evo = null; most = 0; lvShown = 0;
      items.forEach((i) => (i.got = false));
      evo1El.classList.remove('on'); evo2El.classList.remove('on');
      scrollTo({ top: 0, behavior: 'instant' });
      cam = 0; ball.st = 'logo'; feintDir = 0; act = null; dash = 0; boyDx = 0; parts = [];
      onMeters();
    },
  };
}
