/** PK 5 本。ゴールの中の 押した所へ飛ぶ。キーパーは 毎回 3 方向から 等しい確率で えらぶ（くせなし。ボールの行き先は 見ていない）。
 *  ゴールを 横に 3 等分し、ボールと 同じ所へ 飛べば 止められる */
import { drawBg, drawClip, drawFx, load, ready, clamp, rnd, fxFrames, BODY, BALL } from './art';
import { S, atlasOf, clearPk, onChange, clipIn, emit, finishGrowing, rival, t } from './state';
import { fill } from '../lib/copy';
import { se } from './sound';

/** 助走 → HIT で ボールに触れる → FLY 秒で ゴールに着く（shot.t の秒） */
const HIT = 0.24, FLY = 0.34, LAND = HIT + FLY;

const $ = <T extends HTMLElement>(q: string, r: ParentNode): T => r.querySelector<T>(q)!;

export function startPk(root: HTMLElement, still: boolean, onEnd: () => void): { reset: () => void } {
  const cv = $<HTMLCanvasElement>('canvas', root), c = cv.getContext('2d', { alpha: false })!;
  const box = $('.pk__field', root), word = $('.pk__word', root), line = $('[data-pk-line]', root);
  const dots = [...root.querySelectorAll<HTMLElement>('[data-shot]')];
  const btns = [...root.querySelectorAll<HTMLButtonElement>('[data-aim]')];
  const over = $('.pk__over', root), aims = $('.pk__aims', root), hint = $('.pk__hint', root);
  let W = 0, H = 0, dpr = 1, clock = 0, shake = 0;
  let log: boolean[] = [], gen = 0; // gen: やり直したら 前の回の 残りの処理を捨てる
  let mark: { x: number; h: number } | null = null; // マウスが さしている所
  /** x = ゴールの幅に対する 横の位置（-0.5〜0.5）、h = 高さ（0〜1） */
  let shot: { aim: number; x: number; dive: number; goal: boolean; t: number; h: number; told: boolean; hit: boolean } | null = null;
  let bits: { x: number; y: number; vx: number; vy: number; a: number; s: number; r: number }[] = [];

  function resize(): void {
    W = box.clientWidth; H = box.clientHeight; dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = W * dpr; cv.height = H * dpr;
    const { gw, gh, gx, gy } = geo(); box.dataset.goal = [gx - gw / 2, gy - gh, gw, gh].map(Math.round).join(' '); // 検査（verify-site.cjs）が 押す所
  }
  const geo = () => {
    const gw = Math.min(W * 0.84, H * 0.95, 760), gh = gw * 0.38, gx = W / 2, gy = H * 0.672;
    return { gw, gh, gx, gy, bx: W / 2, by: H * (W < 700 ? 0.84 : 0.88) };
  };

  function goalFrame(): void {
    const { gw, gh, gx, gy } = geo();
    const l = gx - gw / 2, p = Math.max(5, Math.round(gw * 0.016)), top = gy - gh;
    const wob = shot?.goal && shot.t > LAND - 0.04 && shot.t < LAND + 0.54 ? Math.sin(shot.t * 40) * 5 * (LAND + 0.54 - shot.t) : 0;
    c.fillStyle = 'rgba(20,32,60,.34)'; c.fillRect(l, top, gw, gh);
    c.fillStyle = 'rgba(255,255,255,.62)';
    const g = gw / 26;
    for (let x = g; x < gw; x += g) c.fillRect(Math.round(l + x + wob), top, 2, gh);
    for (let y = g; y < gh; y += g) c.fillRect(l, Math.round(top + y + wob * 0.6), gw, 2);
    const post = (x: number, y: number, w: number, h: number): void => {
      c.fillStyle = '#14203c'; c.fillRect(x - 3, y - 3, w + 6, h + 6);
      c.fillStyle = '#fff'; c.fillRect(x, y, w, h);
      c.fillStyle = '#c9d6ec'; if (w > h) c.fillRect(x, y + h * 0.6, w, h * 0.4); else c.fillRect(x + w * 0.6, y, w * 0.4, h);
    };
    post(l - p, top - p, p, gh + p); post(l + gw, top - p, p, gh + p); post(l - p, top - p, gw + p * 2, p);
  }

  /** ねらいの印（四すみの かぎ） */
  function aimMark(x: number, h: number, alpha = 1): void {
    const { gw, gh, gx, gy } = geo(), r = gh * 0.13, q = Math.max(3, Math.round(gw * 0.007)), cx = gx + x * gw, cy = gy - h * gh;
    c.globalAlpha = alpha;
    for (const [color, o] of [['#14203c', q * 0.6], ['#ffd23f', 0]] as const) {
      c.fillStyle = color;
      for (const a of [-1, 1]) for (const b of [-1, 1]) {
        c.fillRect(Math.round(cx + a * r - (a > 0 ? r * 0.6 : 0) - o), Math.round(cy + b * r - q / 2 - o), r * 0.6 + o * 2, q + o * 2);
        c.fillRect(Math.round(cx + a * r - q / 2 - o), Math.round(cy + b * r - (b > 0 ? r * 0.6 : 0) - o), q + o * 2, r * 0.6 + o * 2);
      }
    }
    c.globalAlpha = 1;
  }

  /** 奥のゴールに合わせた線（ゴールエリアと ペナルティマーク）。背景の原画は 横から見たコートなので 使わない。
   *  near = 蹴る子 ÷ キーパーの大きさ。人と同じ遠近で、ゴールラインから 11m 手前 = ボールの場所 */
  function lines(near: number): void {
    const { gw, gx, gy, bx, by } = geo();
    const q = Math.max(3, Math.round(H * 0.0062)), sky = (by - gy) / (near - 1), far = 11 / (1 - 1 / near);
    const zoom = (m: number): number => 1 / (1 - m / far), y = (m: number): number => gy + sky * (zoom(m) - 1);
    const half = gw * 0.8, end = y(5.5);
    c.fillStyle = '#f4f7e8';
    c.fillRect(0, gy - q / 2, W, q);
    for (const side of [-1, 1]) for (let v = gy; v < end; v += q) {
      const at = (t: number): number => gx + side * half * ((t - gy) / sky + 1), l = Math.min(at(v), at(v + q));
      c.fillRect(Math.round(l - q / 2), v, Math.abs(at(v + q) - at(v)) + q, q); // 1 段ごとに すき間なく つなぐ
    }
    const wide = half * zoom(5.5);
    c.fillRect(gx - wide, end, wide * 2, q * 1.25);
    c.fillRect(bx - q * 2, by - q, q * 4, q * 2); c.fillRect(bx - q * 3, by - q / 2, q * 6, q);
  }

  function draw(): void {
    const { gw, gh, gx, gy, bx, by } = geo();
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (shake > 0.4) c.translate(Math.round(rnd(-shake, shake)), Math.round(rnd(-shake, shake)));
    drawBg(c, 'stadium', W, H, H * 0.78, ((H * 0.78) / 0.655 / 1.5 - W) / 2); // 1 枚の まん中 = ゴールの まん中（芝の縞が ゴールへ向かう）
    const kh = gh * 0.82, ku = kh / BODY, bh = Math.min(H * 0.36, W * 0.5);
    lines(Math.max(1.4, bh / kh)); // 背の低い画面では 2 人が ほぼ同じ大きさになるので、線の遠近だけは 残す
    goalFrame();
    const k = shot ? clamp((shot.t - HIT) / FLY) : 0;
    // 相手のキーパー
    if (shot && shot.t > HIT + 0.02) {
      const side = shot.dive - 1, d = clamp((shot.t - HIT - 0.02) / 0.3), fall = clamp(1 - (shot.t - LAND) * 2.6);
      // 止めるときは 絵の手が ボールに届く所へ（手の位置は 原画で測った。低いボールは 地面に手をつく絵）
      if (!side) {
        const jump = shot.goal ? 0 : Math.max(0, shot.h - 0.31) * gh * d * Math.min(1, fall);
        drawClip(c, 'keeper', !shot.goal && k >= 1 ? 'catch' : 'ready', clock * 5, gx + (shot.goal ? 0 : shot.x * gw * d), gy - jump, ku);
      } else {
        const low = !shot.goal && shot.h < 0.28;
        const to = shot.goal ? side * 0.33 : shot.x - side * (low ? 0.075 : 0.14);
        const up = shot.goal ? Math.sin(d * Math.PI * 0.9) * gh * 0.2 : low ? 0 : Math.max(0, shot.h - 0.42) * gh * Math.sin((d * Math.PI) / 2) * Math.min(1, fall);
        drawClip(c, 'keeper', 'dive', shot.t > LAND + 0.84 || (low && d > 0.7) ? 3 : d < 0.35 ? 0 : 1 + (d > 0.8 ? 1 : 0), gx + to * gw * d, gy - up, ku * 1.05, { flip: side < 0 });
      }
    } else drawClip(c, 'keeper', 'ready', clock * 5, gx + Math.sin(clock * 2.4) * gw * 0.02, gy, ku);
    if (shot) { if (shot.t < LAND) aimMark(shot.x, shot.h); }
    else if (mark && log.length < 5) aimMark(mark.x, mark.h);
    else if (!log.length) { const n = Math.floor(clock / 1.1) % 3; aimMark([-0.36, 0.3, 0][n], [0.7, 0.35, 0.62][n], still ? 1 : clamp(3 - 3 * ((clock / 1.1) % 1))); } // はじめの 1 本の前: 押せる所を 見せる
    // 蹴る子
    const bu = bh / BODY, r = (bh * BALL) / 2;
    const run = shot ? clamp(shot.t / HIT) : 0;
    const px = bx - bh * (0.72 - 0.34 * run);
    const form = ready(atlasOf(S.sex, S.form)) ? S.form : 'kid';
    const atlas = atlasOf(S.sex, form);
    const happy = shot && shot.goal && shot.t > LAND + 0.14;
    // ボール。奥へ飛んでいるあいだは 蹴る子の後ろを通る（手前に描くと 顔の前を横切る）
    const drawBall = (): void => {
      if (!shot || shot.t < HIT) drawFx(c, 'ball', 0, bx, by - r, r * 2);
      else {
        const tx = gx + shot.x * gw, ty = gy - gh * shot.h;
        let x = bx + (tx - bx) * k, y = by - r + (ty - by + r) * k - Math.sin(k * Math.PI) * H * 0.07;
        let s = (bh + (kh - bh) * k) * BALL; // 奥では キーパーの身長に合わせる
        const after = shot.t - LAND;
        if (after > 0) {
          if (shot.goal) y = Math.min(gy - s / 2, ty + after * after * 900);
          else if (shot.dive !== 1) { x += (shot.aim - 1) * after * W * 0.5; y -= after * 260 - after * after * 900; if (y > gy + 30) y = gy + 30; }
          else s = 0; // まん中のセーブ: 絵の中の手がボールを持つ
        }
        if (k < 1) for (let i = 1; i < 5; i++) { const q = clamp(k - i * 0.07); drawFx(c, 'sparkle', i % 4, bx + (tx - bx) * q, by - r + (ty - by + r) * q - Math.sin(q * Math.PI) * H * 0.07, s * 0.7, { alpha: 0.8 - i * 0.15 }); }
        if (s) drawFx(c, 'ball', (clock * 24) % 8, x, y, s);
        if (after > 0 && after < 0.25) drawFx(c, 'impact', (after / 0.25) * 4, tx, ty, bh * 0.42);
      }
    };
    if (k > 0.1) drawBall();
    drawFx(c, 'shadow_l', 0, px, by, bh * 0.56, { alpha: 0.4 });
    if (shot && shot.t < HIT) drawClip(c, atlas, clipIn(form, 'run'), shot.t * 14, px, by, bu);
    else if (shot && shot.t < LAND - 0.02) drawClip(c, atlas, clipIn(form, 'strike'), shot.t < HIT + 0.18 ? 0 : 1, px, by, bu);
    else if (happy && form !== 'attacker' && form !== 'allround') drawClip(c, atlas, 'celebrate', clock * 7, px, by - Math.abs(Math.sin(clock * 9)) * bh * 0.1, bu);
    else drawClip(c, atlas, clipIn(form, 'idle'), clock * 4, px, by, bu);
    if (k <= 0.1) drawBall();
    for (const b of bits) drawFx(c, 'confetti', (b.a * 3) % fxFrames('confetti'), b.x, b.y, b.s, { rot: b.r });
  }

  function tell(goal: boolean): void {
    log.push(goal);
    const n = log.length - 1;
    dots[n].dataset.shot = goal ? 'in' : 'out';
    word.textContent = goal ? t.pk.goal : t.pk.saved;
    word.className = `pk__word dot ${goal ? 'is-goal' : 'is-save'}`; void word.offsetWidth; word.classList.add('on');
    line.textContent = `${fill(t.pk.shot, { n: n + 1 })} ${goal ? t.pk.goal : t.pk.saved}`;
    se(goal ? 'goal' : 'save');
    if (goal) { shake = still ? 0 : 12; navigator.vibrate?.(40); if (!still) for (let i = 0; i < 26; i++) bits.push({ x: rnd(0, W), y: rnd(-160, 0), vx: rnd(-40, 40), vy: rnd(220, 460), a: 0, s: rnd(26, 56), r: rnd(0, 6) }); }
  }
  function next(): void {
    shot = null;
    if (log.length < 5) { btns.forEach((b) => (b.disabled = false)); return; }
    const n = log.filter(Boolean).length;
    S.pk = n; S.finishedAt ||= performance.now(); // 育てた時間は ここで止まる
    aims.hidden = hint.hidden = true; over.hidden = false;
    $('[data-pk-end]', root).textContent = t.pk.end[n];
    if (rival) $('[data-pk-vs]', root).textContent = `${fill(t.pk.vs, { n: rival.pk })}　${n > rival.pk ? t.pk.win : n === rival.pk ? t.pk.draw : t.pk.lose}`;
    line.textContent = t.pk.end[n];
    $<HTMLButtonElement>('[data-to-card]', root).focus({ preventScroll: true });
    emit(); onEnd();
  }

  function kick(x: number, h: number): void {
    if (shot || log.length >= 5) return;
    if (!S.type) finishGrowing();
    btns.forEach((x) => (x.disabled = true));
    const aim = x < -1 / 6 ? 0 : x > 1 / 6 ? 2 : 1, dive = Math.floor(Math.random() * 3);
    shot = { aim, x, dive, goal: aim !== dive, t: 0, h, told: false, hit: false };
    if (dive === 1 && aim === 1) shot.h = Math.max(h, 0.31); // 胸の前で つかむ絵なので それより低くは しない
    se('whistle');
    if (!raf) { se('kick'); shot.t = 1.3; shot.told = true; tell(shot.goal); draw(); const g = gen; setTimeout(() => { if (g === gen) next(); }, 700); }
  }
  btns.forEach((b, aim) => b.addEventListener('click', () => kick((aim - 1) * 0.35, rnd(0.3, 0.78))));
  /** 画面の点 → ゴールの中の点（ボールが 枠に かからない所まで）。ゴールから 離れていたら null */
  function point(e: MouseEvent): { x: number; h: number } | null {
    const r = box.getBoundingClientRect(), { gw, gh, gx, gy } = geo(), x = (e.clientX - r.left - gx) / gw, h = (gy - (e.clientY - r.top)) / gh, slack = 36;
    if (Math.abs(x) > 0.5 + slack / gw || h > 1 + slack / gh || h < -slack / gh) return null;
    return { x: clamp(x, -0.455, 0.455), h: clamp(h, 0.11, 0.88) };
  }
  root.addEventListener('click', (e) => {
    if ((e.target as Element).closest('button, a, .pk__over') || log.length >= 5 || shot) return;
    const p = point(e);
    if (p) kick(p.x, p.h);
    else { hint.classList.remove('hop'); void hint.offsetWidth; hint.classList.add('hop'); } // ゴールの外: 案内を はねさせる
  });
  root.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    mark = log.length < 5 && !(e.target as Element).closest('button, .pk__over') ? point(e) : null;
    root.style.cursor = mark ? 'crosshair' : '';
    if (!raf && visible && !shot) draw();
  });
  root.addEventListener('pointerleave', () => { mark = null; });

  function reset(): void {
    gen++;
    log = []; shot = null; bits = [];
    dots.forEach((d) => (d.dataset.shot = ''));
    aims.hidden = hint.hidden = false; over.hidden = true; word.className = 'pk__word dot'; word.textContent = '';
    btns.forEach((b) => (b.disabled = false));
    if (!raf) draw();
  }
  $('[data-pk-again]', root).addEventListener('click', () => { reset(); clearPk(); btns[1].focus({ preventScroll: true }); });

  let visible = false, prev = 0;
  const raf = !still;
  const assets = (): Promise<unknown> => Promise.all([load('bg-stadium'), load('keeper'), load('fx'), load(atlasOf(S.sex, S.form))]);
  new IntersectionObserver((es) => {
    visible = es[0].isIntersecting;
    if (visible) void assets().then(() => { if (!raf) { resize(); draw(); } });
  }, { rootMargin: '60% 0px' }).observe(box);
  // PK の場所に着いたら（通りすぎただけでは 何もしない）最後の姿まで育てて、その絵を読む
  new IntersectionObserver((es) => { if (es[0].isIntersecting && !S.type) finishGrowing(); }, { threshold: 0.5 }).observe(root);
  onChange(() => { if (visible) void load(atlasOf(S.sex, S.form)).then(() => { if (!raf) draw(); }); });
  addEventListener('resize', () => { resize(); if (!raf && visible) draw(); });
  resize();
  function frame(now: number): void {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - prev) / 1000 || 0.016); prev = now;
    if (!visible || document.hidden) return;
    clock += dt; shake *= 1 - Math.min(1, dt * 8);
    if (shot) {
      shot.t += dt * 0.92;
      if (!shot.hit && shot.t >= HIT) { shot.hit = true; se('kick'); }
      if (!shot.told && shot.t > LAND + 0.02) { shot.told = true; tell(shot.goal); }
      if (shot.t > LAND + 1.29) next();
    }
    bits = bits.filter((b) => { b.a += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.r += dt * 2; return b.y < H + 40; });
    draw();
  }
  if (raf) requestAnimationFrame(frame);
  return { reset };
}
