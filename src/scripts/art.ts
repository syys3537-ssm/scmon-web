/** 絵の読み込みと描画。絵は scripts/prepare-assets.py が作った 1 枚もの + atlas.json（原画の切り出しのまま）。 */
import atlasJson from '../lib/atlas.json';

export interface Clip { f: number[][]; a: number[]; t: number; s: number }
const ATLAS = atlasJson as unknown as Record<string, Record<string, Clip>>;
const BASE = document.documentElement.dataset.base ?? '/';
const imgs = new Map<string, { img: HTMLImageElement; ok: boolean; p: Promise<HTMLImageElement> }>();

export function load(name: string): Promise<HTMLImageElement> {
  let e = imgs.get(name);
  if (!e) {
    const img = new Image();
    img.decoding = 'async';
    const entry = { img, ok: false, p: Promise.resolve(img) };
    entry.p = new Promise((done) => {
      img.onload = () => img.decode().catch(() => {}).then(() => { entry.ok = true; done(img); });
      img.onerror = () => { imgs.delete(name); done(img); }; // 次に要るとき もう一度取りに行く
    });
    img.src = `${BASE}media/${name}.webp`;
    imgs.set(name, entry);
    e = entry;
  }
  return e.p;
}
export const ready = (name: string): boolean => imgs.get(name)?.ok ?? false;
export const image = (name: string): HTMLImageElement | null => (ready(name) ? imgs.get(name)!.img : null);
export const clipOf = (atlas: string, clip: string): Clip | undefined => ATLAS[atlas]?.[clip];

/** エースの決めポーズ（celebrate の何コマ目か）。光つきの evolve は 原画の ふちに にじみがあるので 使わない */
export const POSE: Record<string, number> = { speed: 1, technique: 1, power: 1, balance: 0 };

/** 子ども時代の立ち姿の高さ（素材の画素 × scale）。身長の物差し */
export const BODY = 254;
/** ボールの直径 ÷ 身長。原画の けりの絵の比（scripts/prepare-assets.py の BALL と同じ）。画面のボールは 必ず これで大きさを決める */
export const BALL = 0.232;
/** ボールが 描き込まれている絵。足元に ボールがあるときだけ使い、そのときは 別のボールを描かない（画面のボールは いつも 1 個） */
export const HAS_BALL = new Set(['dribble', 'coneDribble']);

export interface Draw { flip?: boolean; alpha?: number; rot?: number; tint?: string }
const tintCv = document.createElement('canvas');

/** (x, y) = 足元。unit = 画面の px ÷ 素材の px */
export function drawClip(c: CanvasRenderingContext2D, atlas: string, clip: string, frame: number, x: number, y: number, unit: number, o: Draw = {}): boolean {
  const img = image(atlas);
  const k = clipOf(atlas, clip);
  if (!img || !k) return false;
  const [sx, sy, w, h] = k.f[((Math.floor(frame) % k.f.length) + k.f.length) % k.f.length];
  const s = unit * k.s;
  c.save();
  c.translate(x, y);
  if (o.flip) c.scale(-1, 1);
  if (o.rot) c.rotate(o.rot);
  if (o.alpha !== undefined) c.globalAlpha *= o.alpha;
  c.imageSmoothingEnabled = false;
  const dx = -k.a[0] * w * s;
  const dy = -(1 - k.a[1]) * h * s;
  if (o.tint) {
    tintCv.width = w; tintCv.height = h;
    const t = tintCv.getContext('2d')!;
    t.drawImage(img, sx, sy, w, h, 0, 0, w, h);
    t.globalCompositeOperation = 'source-in';
    t.fillStyle = o.tint;
    t.fillRect(0, 0, w, h);
    c.drawImage(tintCv, dx, dy, w * s, h * s);
  } else c.drawImage(img, sx, sy, w, h, dx, dy, w * s, h * s);
  c.restore();
  return true;
}

/** 効果・小物。(x, y) = 中心、size = 幅 */
export function drawFx(c: CanvasRenderingContext2D, name: string, frame: number, x: number, y: number, size: number, o: Draw = {}): void {
  const img = image('fx');
  const k = clipOf('fx', name);
  if (!img || !k) return;
  const [sx, sy, w, h] = k.f[Math.min(k.f.length - 1, Math.max(0, Math.floor(frame)))];
  const s = size / w;
  c.save();
  c.translate(x, y);
  if (o.rot) c.rotate(o.rot);
  if (o.flip) c.scale(-1, 1);
  if (o.alpha !== undefined) c.globalAlpha *= o.alpha;
  c.imageSmoothingEnabled = false;
  c.drawImage(img, sx, sy, w, h, -size / 2, (-h * s) / 2, size, h * s);
  c.restore();
}
export const fxFrames = (name: string): number => clipOf('fx', name)?.f.length ?? 1;

/** 背景。素材の 7 割の高さを 地面（足元）に合わせ、左右は 鏡にして 続ける */
const FEET = 0.7, FEET_OF: Record<string, number> = { stadium: 0.655 };
/** ハーフラインと センターサークル（原画の切り出し）を 重ねる位置。1 つの場面に 1 回だけ（scripts/prepare-assets.py の MARK と同じ） */
export const MARK: Record<string, number[]> = { town: [360, 906, 664, 1236], stadium: [368, 874, 656, 1196] };
/** mark = 線を重ねる場所（世界の座標。そこを含む 1 枚だけ）。無ければ 線なしの地面 */
export function drawBg(c: CanvasRenderingContext2D, name: string, W: number, H: number, ground: number, scroll: number, mark?: number): void {
  const img = image(`bg-${name}`);
  if (!img) return;
  c.imageSmoothingEnabled = false;
  if (name === 'evolution') {
    const s = Math.max(W / img.width, H / img.height) * 1.08;
    c.drawImage(img, (W - img.width * s) / 2, (H - img.height * s) / 2, img.width * s, img.height * s);
    return;
  }
  const feet = FEET_OF[name] ?? FEET;
  const h = Math.max(ground / feet, (H - ground) / (1 - feet));
  const w = Math.round((img.width / img.height) * h);
  const top = ground - h * feet;
  const first = Math.floor(scroll / w);
  for (let i = first; i * w - scroll < W; i++) {
    const x = Math.round(i * w - scroll);
    c.save();
    if (((i % 2) + 2) % 2 === 1) { c.translate(x + w, 0); c.scale(-1, 1); } else c.translate(x, 0);
    c.drawImage(img, 0, top, w + 1, h);
    const m = mark !== undefined && Math.floor(mark / w) === i ? image(`mark-${name}`) : null;
    if (m) { const [l, t, r, b] = MARK[name], s = h / img.height; c.drawImage(m, l * s, top + t * s, (r - l) * s, (b - t) * s); }
    c.restore();
  }
}

/** ふちどりの ドット文字 */
export function dotText(c: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, fill: string, stroke = '#14203c', line = 0.24): void {
  c.font = `${size}px "SCM Dot"`;
  c.lineJoin = 'miter'; c.miterLimit = 2;
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = size * line; c.strokeText(s, x, y); }
  c.fillStyle = fill;
  c.fillText(s, x, y);
}

export const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
export const smooth = (v: number): number => { const t = clamp(v); return t * t * (3 - 2 * t); };
export const rnd = (a: number, b: number): number => a + Math.random() * (b - a);
