/**
 * 画面のカード: 層（card.ts の LAYERS）を 傾きに合わせて ずらし、背番号は奥・選手は手前に見せる。
 *   傾きの もと … スマホの傾き > 指・マウス > 何もしないときの ゆっくりした ゆれ
 *   スマホの傾きは この中だけで使う（どこにも送らない・残さない）。iPhone は ボタンを押したときに 許可を聞く決まり（Safari）
 * 立体の変形（preserve-3d）は 使わない: 光の重ね（mix-blend-mode）や 影と一緒に使うと 平らにつぶれるブラウザがある。平らな層を ずらすだけにする。
 */
import { CARD_H, CARD_W, LAYERS, WINDOW, drawFrame, type CardData } from './card';
import { clamp } from './art';

type Ask = { requestPermission?: () => Promise<'granted' | 'denied'> };
const px = (v: number, of: number): string => `${((v / of) * 100).toFixed(3)}%`;

export function card3d(tilt: HTMLElement, button: HTMLButtonElement, hint: HTMLElement, words: { ok: string; no: string }): { paint: (o: CardData) => void } {
  const card = tilt.querySelector<HTMLElement>('.tilt__card')!, win = tilt.querySelector<HTMLElement>('.tilt__window')!, foil = tilt.querySelector<HTMLElement>('.foil')!, glare = tilt.querySelector<HTMLElement>('.glare')!;
  const frame = tilt.querySelector<HTMLCanvasElement>('.tilt__frame')!;
  frame.width = CARD_W / 20; frame.height = CARD_H / 20; // 枠は 20 の倍数だけでできている
  const inner = { w: CARD_W - WINDOW * 2, h: CARD_H - WINDOW * 2 };
  const views = LAYERS.map((l) => {
    const cv = document.createElement('canvas'), [x, y, w, h] = l.box;
    cv.width = w; cv.height = h; cv.className = 'tilt__layer'; cv.dataset.layer = l.id; cv.setAttribute('aria-hidden', 'true');
    const o = l.inside ? WINDOW : 0, W = l.inside ? inner.w : CARD_W, H = l.inside ? inner.h : CARD_H;
    Object.assign(cv.style, { left: px(x - o, W), top: px(y - o, H), width: px(w, W), height: px(h, H) });
    if (l.inside) win.insertBefore(cv, l.id === 'shade' ? null : foil); else card.insertBefore(cv, glare); // 光るのは 奥だけ（選手の影は その上）
    return { l, cv, c: cv.getContext('2d')! };
  });
  tilt.classList.add('is-3d');

  let key = '';
  function paint(o: CardData): void {
    const now = `${o.sex}-${o.type}-${o.pk}`;
    for (const v of views) {
      if (now === key && v.l.id !== 'plate') continue; // 名前を打っている間は 帯だけ
      v.c.setTransform(1, 0, 0, 1, 0, 0); v.c.clearRect(0, 0, v.cv.width, v.cv.height);
      v.c.save(); v.c.translate(-v.l.box[0], -v.l.box[1]); v.c.imageSmoothingEnabled = false; v.l.paint(v.c, o); v.c.restore();
    }
    const f = frame.getContext('2d')!; f.setTransform(1 / 20, 0, 0, 1 / 20, 0, 0); f.clearRect(0, 0, CARD_W, CARD_H); drawFrame(f, o);
    key = now;
  }

  // ── 傾き。x, y は -0.5〜0.5（x > 0 = 右が 奥へ、y > 0 = 下が 奥へ）
  let x = 0, y = 0, hand: { x: number; y: number } | null = null, gyro: { x: number; y: number } | null = null, clock = 0, calm = 0;
  function place(): void {
    tilt.style.setProperty('--x', x.toFixed(4)); tilt.style.setProperty('--y', y.toFixed(4));
    const s = (card.clientWidth / CARD_W) * 2;
    for (const { l, cv } of views) cv.style.transform = `translate3d(${(x * l.z * s).toFixed(2)}px,${(y * (l.zy ?? l.z) * s).toFixed(2)}px,0)`;
  }
  tilt.addEventListener('pointermove', (e) => { const r = tilt.getBoundingClientRect(); hand = { x: clamp((e.clientX - r.left) / r.width, 0, 1) - 0.5, y: clamp((e.clientY - r.top) / r.height, 0, 1) - 0.5 }; });
  for (const n of ['pointerleave', 'pointercancel', 'pointerup'] as const) tilt.addEventListener(n, (e) => { if (n === 'pointerleave' || e.pointerType !== 'mouse') hand = null; });

  // スマホの傾き。見はじめの 持ち方を 0 とし、そこから 画面が どちらを向いたかを 測る（寝かせても 立てても 同じに動く）。
  // ずっと傾けたままなら その持ち方に 少しずつ 合わせ直す
  const RANGE = 24, SETTLE = 7; // いっぱいまで傾く角度（度）/ 合わせ直す 速さ（秒）
  type V = [number, number, number];
  let zero: { right: V; up: V; face: V } | null = null, off = { x: 0, y: 0 }, told = 0, quiet = 0;
  const dot = (a: V, b: V): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function turned(e: DeviceOrientationEvent): void {
    if (e.beta === null || e.gamma === null) return;
    const d = Math.PI / 180, [sa, ca, sb, cb, sg, cg] = [e.alpha ?? 0, e.beta, e.gamma].flatMap((v) => [Math.sin(v * d), Math.cos(v * d)]);
    // 端末の 右・上・手前の 向き（W3C の Z-X'-Y'' の回転の 3 つの列）
    const right: V = [ca * cg - sa * sb * sg, sa * cg + ca * sb * sg, -cb * sg], up: V = [-sa * cb, ca * cb, sb], face: V = [ca * sg + sa * sb * cg, sa * sg - ca * sb * cg, cb * cg];
    const s = (screen.orientation?.angle ?? 0) * d, dt = told ? clamp((e.timeStamp - told) / 1000, 0, 0.5) : 0;
    told = e.timeStamp;
    if (!zero || dot(face, zero.face) < 0.42) { zero = { right, up, face }; off = { x: 0, y: 0 }; } // 見はじめ・大きく（65° より）持ち替えた
    const nx = dot(face, zero.right), ny = dot(face, zero.up);
    const dx = Math.asin(clamp(nx * Math.cos(s) - ny * Math.sin(s), -1, 1)) / d, dy = -Math.asin(clamp(nx * Math.sin(s) + ny * Math.cos(s), -1, 1)) / d;
    const k = 1 - Math.exp(-dt / SETTLE);
    off.x += (dx - off.x) * k; off.y += (dy - off.y) * k;
    if (button.hidden === false || !gyro) { button.hidden = true; hint.textContent = words.ok; }
    gyro = { x: clamp((dx - off.x) / RANGE, -1, 1) * 0.5, y: clamp((dy - off.y) / RANGE, -1, 1) * 0.5 };
    quiet = 0;
  }
  const listen = (): void => { removeEventListener('deviceorientation', turned); addEventListener('deviceorientation', turned); };
  const ask = typeof DeviceOrientationEvent === 'undefined' ? null : (DeviceOrientationEvent as unknown as Ask);
  const phone = matchMedia('(hover: none) and (pointer: coarse)').matches;
  hint.hidden = !phone;
  if (phone && ask) {
    listen(); // 許可の いらない端末は これだけで動く
    if (ask.requestPermission) {
      button.hidden = false;
      button.addEventListener('click', () => { // 許可は 押した その場で 聞く（間に 待つ処理を はさむと Safari に断られる）
        ask.requestPermission!().then((r) => { if (r !== 'granted') throw new Error(r); button.hidden = true; hint.textContent = words.ok; listen(); })
          .catch(() => { button.hidden = true; hint.textContent = words.no; });
      });
    }
  }

  let visible = false, prev = 0, raf = 0;
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible) { zero = null; prev = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(step); } }, { rootMargin: '10% 0px' }).observe(tilt);
  function step(now: number): void {
    if (!visible) return;
    const dt = Math.min(0.05, Math.max(0, now - prev) / 1000); prev = now;
    if (!document.hidden) {
      clock += dt; quiet += dt; if (quiet > 1) gyro = null; // 止まった・許可が切れた
      const to = hand ?? gyro;
      calm = to ? 0 : Math.min(1, calm + dt * 0.7);
      const tx = to ? to.x : Math.sin(clock * 0.9) * 0.3 * calm, ty = to ? to.y : Math.sin(clock * 0.62 + 1) * 0.2 * calm, k = 1 - Math.exp(-dt * 11);
      x += (tx - x) * k; y += (ty - y) * k;
      place();
    }
    raf = requestAnimationFrame(step);
  }
  return { paint };
}
