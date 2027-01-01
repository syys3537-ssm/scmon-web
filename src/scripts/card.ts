/**
 * 選手カードの絵（画面・保存する画像・共有リンクの OGP が 全部ここを通る）。
 * 見た目は サッカー選手のシール帳の文法（べた塗りの色・大きい背番号・名前の帯）。既存のカードゲームの型に寄せない。
 */
import { drawClip, drawFx, dotText, image, load, BODY, POSE } from './art';
import type { AceType, Sex } from '../lib/site';
import { COPY, type Lang } from '../lib/copy';

const INK = '#14203c', CREAM = '#fff3d2';
export const TONE: Record<AceType, { a: string; b: string; c: string; word: string }> = {
  speed: { a: '#f0394b', b: '#c81e3a', c: '#ffc91f', word: 'SPEED' },
  technique: { a: '#19a558', b: '#0c7f49', c: '#b8f04a', word: 'TECHNIQUE' },
  power: { a: '#ffb70f', b: '#f28a00', c: '#fff3d2', word: 'POWER' },
  balance: { a: '#3a4a86', b: '#26325f', c: '#ffc91f', word: 'BALANCE' },
};
export interface CardData { sex: Sex; type: AceType; pk: number; name: string; title: string; stats: [string, string][]; ep: string; lang: Lang }
type C = CanvasRenderingContext2D;

export const cardAssets = (sex: Sex, type: AceType): Promise<unknown> => Promise.all([load(`${sex}-${type}`), load('fx'), load('logo'), document.fonts.load('32px "SCM Dot"', 'あA'), document.fonts.load('800 32px "SCM Text"', 'あA')]);

/** 角が 1 段 欠けた 四角（ドットの丸角） */
export function pixelBox(c: C, x: number, y: number, w: number, h: number, p: number, fill: string): void {
  c.fillStyle = fill;
  c.fillRect(x + p, y, w - p * 2, h); c.fillRect(x, y + p, w, h - p * 2);
}
function rays(c: C, x: number, y: number, r: number, a: string, b: string): void {
  c.fillStyle = a; c.fillRect(x - r, y - r, r * 2, r * 2);
  c.fillStyle = b;
  for (let i = 0; i < 12; i++) { const t = (i / 12) * Math.PI * 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(t) * r * 1.5, y + Math.sin(t) * r * 1.5); c.lineTo(x + Math.cos(t + 0.262) * r * 1.5, y + Math.sin(t + 0.262) * r * 1.5); c.fill(); }
}
function dither(c: C, x: number, y: number, w: number, h: number, color: string, z: number): void {
  c.fillStyle = color;
  const rows = Math.ceil(h / z);
  for (let j = 0; j < rows; j++) for (let i = 0; i < w / z; i++) {
    const lv = j / rows, k = (i % 2) + (j % 2) * 2;
    if (lv > [0.12, 0.62, 0.86, 0.38][k]) c.fillRect(x + i * z, y + j * z, z, z);
  }
}
function fit(c: C, s: string, max: number, size: number, face = '"SCM Dot"'): number {
  for (let k = size; k > 14; k -= 2) { c.font = `${k}px ${face}`; if (c.measureText(s).width <= max) return k; }
  return 14;
}
function pkBalls(c: C, n: number, x: number, y: number, d: number, step: number): void {
  for (let i = 0; i < 5; i++) {
    if (i < n) drawFx(c, 'ball', 0, x + i * step, y, d);
    else { c.fillStyle = 'rgba(20,32,60,.2)'; c.beginPath(); c.arc(x + i * step, y, d * 0.42, 0, 7); c.fill(); }
  }
}
const NUMBER: Record<Sex, string> = { boy: '10', girl: '9' };

export const CARD_W = 1000, CARD_H = 1400;
/**
 * カードは 奥から手前へ 層に分けて描く。画面では 層ごとに ずらして 立体に見せ（card3d.ts）、保存する画像は 同じ層を そのまま重ねる（drawCard）。
 *   box … 層が 使う範囲 [x, y, 幅, 高さ]（カードの座標）/ z … 奥行き。最大まで傾けたときに ずれる量（負 = 奥）/ zy … 上下だけ 別にするとき（帯の裏に続く絵は 帯と同じにしないと 隠れた所が のぞく）/ inside … 枠の窓の中だけに見える
 */
export const WINDOW = 48;
export interface Layer { id: string; box: [number, number, number, number]; z: number; zy?: number; inside: boolean; paint: (c: C, o: CardData) => void }
const centered = (c: C): void => { c.textAlign = 'center'; c.textBaseline = 'middle'; };
const player = (c: C, o: CardData, dx = 0, dy = 0, tint?: string): void => { drawClip(c, `${o.sex}-${o.type}`, 'celebrate', POSE[o.type], CARD_W * 0.56 + dx, 984 + dy, 790 / BODY, { tint }); };
export const LAYERS: Layer[] = [
  { id: 'back', box: [-80, -80, 1160, 1160], z: -74, inside: true, paint: (c, o) => { const T = TONE[o.type]; rays(c, CARD_W / 2, 560, 1100, T.a, T.b); dither(c, -80, 560, CARD_W + 160, 520, INK + '55', 10); } },
  { id: 'number', box: [30, 0, 940, 840], z: -46, inside: true, paint: (c, o) => { centered(c); dotText(c, NUMBER[o.sex], CARD_W / 2, 420, 800, TONE[o.type].c, INK, 0.05); } },
  { id: 'burst', box: [120, 410, 880, 880], z: -16, zy: 12, inside: true, paint: (c) => drawFx(c, 'burst', 2, CARD_W * 0.56, 850, 760, { alpha: 0.9 }) },
  { id: 'word', box: [10, 50, 230, 850], z: 16, inside: false, paint: (c, o) => { const T = TONE[o.type]; centered(c); c.translate(118, 470); c.rotate(-Math.PI / 2); dotText(c, T.word, 0, 0, fit(c, T.word, 760, 144), CREAM, INK, 0.16); } },
  { id: 'shade', box: [60, 100, 940, 900], z: 6, inside: true, paint: (c, o) => { c.globalAlpha = 0.34; player(c, o, 26, 14, INK); } },
  { id: 'plate', box: [WINDOW, 950, CARD_W - WINDOW * 2, 402], z: 12, inside: false, paint: plate },
  { id: 'player', box: [60, 80, 940, 920], z: 44, inside: false, paint: (c, o) => player(c, o) },
];
/** 枠。1 段 = 20 の ドットの丸角 */
export function drawFrame(c: C, o: CardData): void {
  pixelBox(c, 0, 0, CARD_W, CARD_H, 20, INK);
  pixelBox(c, 20, 20, CARD_W - 40, CARD_H - 40, 20, o.pk === 5 ? '#ffc91f' : CREAM);
}
/** 名前の帯 */
function plate(c: C, o: CardData): void {
  const W = CARD_W, T = TONE[o.type];
  pixelBox(c, 48, 960, W - 96, 392, 16, INK);
  pixelBox(c, 62, 974, W - 124, 364, 16, CREAM);
  c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  c.fillStyle = T.b; c.font = `${fit(c, o.title, 540, 48)}px "SCM Dot"`; c.fillText(o.title, 100, 1044);
  c.fillStyle = INK; const ns = fit(c, o.name, 560, 112); c.font = `${ns}px "SCM Dot"`; c.fillText(o.name, 96, 1160);
  const logo = image('logo');
  if (logo) { c.imageSmoothingEnabled = true; c.drawImage(logo, W - 340, 1006, 250, 131.5); c.imageSmoothingEnabled = false; }
  c.fillStyle = INK; c.fillRect(100, 1188, W - 200, 6);
  c.font = '40px "SCM Dot"'; c.fillText('PK', 100, 1252); pkBalls(c, o.pk, 194, 1238, 54, 64);
  c.textAlign = 'right';
  o.stats.forEach(([k, v], i) => {
    const x = W - 100 - (1 - i) * 210;
    c.fillStyle = '#5d6684'; c.font = '800 24px "SCM Text"'; c.fillText(k, x, 1222);
    c.fillStyle = INK; c.font = '40px "SCM Dot"'; c.fillText(v, x, 1262);
  });
  c.textAlign = 'left'; c.fillStyle = INK; c.font = `800 ${fit(c, o.ep, W - 200, 32, '"SCM Text"')}px "SCM Text"`; c.fillText(o.ep, 100, 1314);
}
/** 保存する画像（層を ずらさずに 重ねた 1 枚） */
export function drawCard(c: C, o: CardData): void {
  c.clearRect(0, 0, CARD_W, CARD_H);
  c.imageSmoothingEnabled = false;
  drawFrame(c, o);
  for (const l of LAYERS) {
    c.save();
    if (l.inside) { c.beginPath(); c.rect(WINDOW, WINDOW, CARD_W - WINDOW * 2, CARD_H - WINDOW * 2); c.clip(); }
    l.paint(c, o); c.restore();
  }
}

/** 共有リンクの画像（1200x630）。文字は 日英どちらでも読める 短い英字と 日本語の見出しだけ */
export function drawOg(c: C, sex: Sex, type: AceType, pk: number): void {
  const W = 1200, T = TONE[type], t = COPY.ja;
  c.imageSmoothingEnabled = false;
  rays(c, 330, 330, 1000, T.a, T.b);
  dither(c, 0, 340, W, 290, INK + '55', 10);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  dotText(c, NUMBER[sex], 340, 300, 560, T.c, INK, 0.05);
  drawFx(c, 'burst', 2, 340, 470, 560, { alpha: 0.9 });
  drawClip(c, `${sex}-${type}`, 'celebrate', POSE[type], 340, 602, 540 / BODY);
  c.textAlign = 'left';
  const word = T.word;
  dotText(c, word, 640, 92, fit(c, word, 500, 112), CREAM, INK, 0.18);
  pixelBox(c, 626, 170, 526, 300, 12, INK); pixelBox(c, 636, 180, 506, 280, 12, pk === 5 ? '#ffd955' : CREAM);
  c.fillStyle = T.b; c.font = '32px "SCM Dot"'; c.textBaseline = 'alphabetic';
  c.fillText(t.types[type].noun, 668, 236);
  c.fillStyle = INK; c.font = '96px "SCM Dot"'; c.fillText(`PK ${pk}/5`, 664, 336);
  pkBalls(c, pk, 706, 404, 72, 88);
  c.textBaseline = 'middle';
  dotText(c, t.friend.p, 640, 512, 28, CREAM, INK, 0.3);
  const logo = image('logo');
  if (logo) { c.imageSmoothingEnabled = true; c.drawImage(logo, 982, 506, 190, 100); }
}

/** サイトの OGP（1200x630）。小さく出ても「ちびっこ → 4 人のエース」が分かる構図 */
export function drawSiteOg(c: C, lang: Lang): void {
  const W = 1200, H = 630, t = COPY[lang];
  c.imageSmoothingEnabled = false;
  rays(c, 660, 470, 1000, '#ffc91f', '#ffb000');
  dither(c, 0, 330, W, 210, '#ff7a1a66', 10);
  c.fillStyle = INK; c.fillRect(0, 528, W, H); c.fillStyle = '#58c234'; c.fillRect(0, 536, W, H);
  c.fillStyle = '#4bb02b'; for (let x = 0; x < W; x += 160) c.fillRect(x, 536, 80, H);
  c.textAlign = 'left'; c.textBaseline = 'middle';
  t.hero.h1.forEach((s, i) => dotText(c, s, 48, 88 + i * 100, lang === 'ja' ? 88 : 96, CREAM, INK, 0.24));
  const logo = image('logo');
  if (logo) { c.imageSmoothingEnabled = true; c.drawImage(logo, 886, 32, 280, 147); c.imageSmoothingEnabled = false; }
  drawFx(c, 'shadow_l', 0, 150, 592, 170, { alpha: 0.4 });
  drawClip(c, 'boy-kid', 'idle', 0, 150, 592, 270 / BODY);
  c.fillStyle = INK; for (let i = 0; i < 6; i++) c.fillRect(288 + i * 12, 420 + i * 12, 12, 144 - i * 24);
  (['speed', 'technique', 'power', 'balance'] as AceType[]).forEach((k, i) => {
    const x = 486 + i * 204, sex = i % 2 ? 'girl' : 'boy';
    drawFx(c, 'burst', 2, x, 540, 250); drawClip(c, `${sex}-${k}`, 'celebrate', POSE[k], x, 604, 336 / BODY);
  });
}
