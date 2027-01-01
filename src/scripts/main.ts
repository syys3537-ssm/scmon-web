import { startStage } from './stage';
import { startPk } from './pk';
import { cardAssets, drawCard, type CardData } from './card';
import { card3d } from './card3d';
import { load, drawClip, drawFx, image, BODY } from './art';
import { S, clock, emit, episode, finishGrowing, lang, metres, onChange, reset, rival, t, title, trained } from './state';
import { fill } from '../lib/copy';
import { withBase } from '../lib/site';
import { se, toggleSound } from './sound';

const $ = <T extends HTMLElement>(q: string, r: ParentNode = document): T => r.querySelector<T>(q)!;
const $$ = <T extends HTMLElement>(q: string, r: ParentNode = document): T[] => [...r.querySelectorAll<T>(q)];
const play = document.documentElement.classList.contains('play');

// ── ステージ（動きを減らす設定では 看板だけ。選んだ練習は 数える）
const level = $('.level');
const stage = play ? startStage(level) : null;
if (!stage) {
  level.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('button');
    if (!b) return;
    S.startedAt ||= performance.now();
    if (b.dataset.food) { S.eat++; $('[data-meal]').textContent = fill(t.meal.yum, { food: t.meal.foods[Number(b.dataset.food)] }); }
    if (b.dataset.train) {
      if (trained()) return;
      S.train[Number(b.dataset.train)]++;
      const left = 5 - S.train.reduce((a, v) => a + v, 0);
      b.querySelector('i')!.textContent = '●'.repeat(S.train[Number(b.dataset.train)]);
      $('[data-train-left]').textContent = left ? fill(t.train.left, { n: left }) : t.train.done;
    }
    if (b.dataset.choice && !S.type) {
      S.choice = Number(b.dataset.choice);
      $$('[data-choice]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      $('[data-good]').textContent = t.choice.opts[S.choice].good; $('[data-care]').textContent = t.choice.opts[S.choice].care;
      $('.answer').classList.add('on');
    }
    if (b.dataset.call !== undefined) b.textContent = t.team.called;
    emit();
  });
  $$<HTMLInputElement>('input[name=sex]').forEach((r) => r.addEventListener('change', () => { S.sex = r.value === 'girl' ? 'girl' : 'boy'; emit(); }));
}

// ── 押せる・見えるは 育ちの記録だけから決める（やり直し・とばし・戻りの どれでも ここを通る）
function sync(): void {
  $$<HTMLButtonElement>('[data-train]').forEach((b) => (b.disabled = trained()));
  $$<HTMLButtonElement>('[data-choice]').forEach((b) => (b.disabled = S.type !== null));
  $('#card').hidden = S.pk < 0; // PK を 5 本けるまで カードは無い
}
onChange(sync);
sync();

// ── 挑戦状で来た人
if (rival) {
  $('[data-rival]').hidden = false;
  $('[data-rival-text]').textContent = fill(t.hero.challenge, { type: t.types[rival.type].name, pk: rival.pk });
  if (location.hash === '#pk') finishGrowing();
}

// ── 音
const snd = $<HTMLButtonElement>('[data-sound]');
snd.addEventListener('click', () => {
  const on = toggleSound();
  snd.setAttribute('aria-pressed', String(on));
  snd.setAttribute('aria-label', on ? t.hud.soundOff : t.hud.soundOn);
});

// ── 選手カード
const result = $('#card'), cv = $<HTMLCanvasElement>('[data-card]'), nameEl = $<HTMLInputElement>('[data-name]');
const cc = cv.getContext('2d')!;
const nameOf = (): string => nameEl.value.trim() || t.names[S.sex];
function data(): CardData {
  const type = S.type ?? 'balance';
  return { sex: S.sex, type, pk: S.pk, name: nameOf(), title: title(), ep: episode(), lang, stats: [[t.ui.cardDist, `${metres()}m`], [t.ui.ep.time.replace(/\{n\}/, '').trim(), clock()]] };
}
/** 傾けると 立体に動くカード。動きを減らす設定では 1 枚の絵のまま */
const solid = play ? card3d($('.tilt'), $('[data-tilt-ask]'), $('[data-tilt-hint]'), { ok: t.card.tilting, no: t.card.traceOnly }) : null;
let drawn = 0;
async function refresh(): Promise<void> {
  const n = ++drawn;
  if (!S.type || S.pk < 0) return;
  const d = data();
  await cardAssets(d.sex, d.type);
  if (n !== drawn) return;
  result.dataset.type = d.type;
  drawCard(cc, d); solid?.paint(d);
  cv.setAttribute('aria-label', fill(t.card.aria, { name: d.name, type: t.types[d.type].name, pk: d.pk }));
}
nameEl.addEventListener('input', () => void refresh());
let cheered = false;
new IntersectionObserver((es) => { if (es[0].isIntersecting && !cheered && S.pk >= 0) { cheered = true; se('card'); $('.tilt').classList.add('deal'); } }, { threshold: 0.4 }).observe($('.tilt'));

const pk = startPk($('#pk'), !play, () => { nameEl.placeholder = t.names[S.sex]; void refresh(); });
$('[data-to-card]').addEventListener('click', () => result.scrollIntoView({ behavior: play ? 'smooth' : 'auto' }));

const shareUrl = (): string => new URL(withBase(`${lang === 'en' ? 'en/' : ''}c/${S.sex}-${S.type ?? 'balance'}-${S.pk}/`), location.origin).href;
const shareText = (): string => { const d = data(); return fill(t.ui.share, { title: d.title, name: d.name, type: t.types[d.type].name, pk: d.pk, ep: d.ep }); };
$('[data-post]').addEventListener('click', () => {
  window.open(`https://x.com/intent/post?${new URLSearchParams({ text: shareText(), url: shareUrl() })}`, '_blank', 'noopener');
});
/** 共有シートも ダウンロードも 使えないとき（アプリの中のブラウザなど）: 絵をそのまま出して 長押しで保存してもらう */
const held = $<HTMLImageElement>('[data-held]');
function hold(blob: Blob): void {
  URL.revokeObjectURL(held.src);
  held.src = URL.createObjectURL(blob); held.hidden = false;
  $('[data-stay]').textContent = t.card.hold;
}
$('[data-save]').addEventListener('click', async () => {
  await refresh();
  const blob = await new Promise<Blob | null>((r) => cv.toBlob(r, 'image/png'));
  if (!blob) { $('[data-stay]').textContent = t.card.failed; return; }
  if (matchMedia('(pointer: coarse)').matches) {
    // iPhone などは 共有シートから「画像を保存」や X へ
    const file = new File([blob], 'sakamon-card.png', { type: 'image/png' });
    if (!navigator.canShare?.({ files: [file] })) { hold(blob); return; }
    try { await navigator.share({ files: [file], text: `${shareText()}\n${shareUrl()}` }); }
    catch (e) { if ((e as Error).name !== 'AbortError') hold(blob); } // AbortError = 自分で閉じただけ
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = 'sakamon-card.png'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  $('[data-stay]').textContent = t.card.saved;
});
// もう一度育てる: 画面の文字を はじめの状態へ（押せる・見えるは sync）
const first = ['[data-meal]', '[data-train-left]', '[data-stay]', '[data-call]', '[data-evo="1"] [data-type-name]', '[data-evo="2"] [data-type-name]', '[data-reason]'].map((q) => [$(q), $(q).textContent] as const);
$('[data-again]').addEventListener('click', () => {
  drawn++; cheered = false; $('.tilt').classList.remove('deal');
  first.forEach(([el, s]) => (el.textContent = s));
  $$('.pick i').forEach((i) => (i.textContent = ''));
  $$('[data-choice]').forEach((x) => x.setAttribute('aria-pressed', 'false'));
  $('.answer').classList.remove('on');
  nameEl.value = ''; held.hidden = true;
  pk.reset(); reset();
  if (stage) stage.restart(); else scrollTo(0, 0);
});

// ── 進化ずかん・庭
const zname = $('[data-zukan]');
function reveal(b: HTMLElement): void {
  b.classList.add('on');
  zname.textContent = t.app.zukan.names[Number(b.dataset.form) % 7];
}
$$('[data-form]').forEach((b) => { b.addEventListener('click', () => { reveal(b); se('get'); }); });
const formIndex = { kid: 0, attacker: 1, allround: 2, speed: 3, technique: 4, power: 5, balance: 6 };
onChange(() => { $(`[data-form="${formIndex[S.form] + (S.sex === 'girl' ? 7 : 0)}"]`).classList.add('on'); });
$(`[data-form="0"]`).classList.add('on');
const garden = $('.tile--garden');
$$('[data-sky-to]').forEach((b) => b.addEventListener('click', () => {
  garden.dataset.weather = b.dataset.skyTo;
  $$('[data-sky-to]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  se('get');
}));

// ── レジェンドリーグ: 押すたびに 1 段のぼり、段の上の ごほうびが 見える
const climb = $('[data-climb]'), line = $('[data-legend]'), steps = $$('.stairs li');
let rank = 0;
climb.addEventListener('click', () => {
  rank = rank === steps.length ? 1 : rank + 1;
  steps.forEach((s, i) => { s.classList.toggle('on', i < rank); s.classList.toggle('now', i === rank - 1); });
  const name = steps[rank - 1].dataset.gift, L = t.app.legend;
  line.textContent = fill(rank === steps.length ? L.top : name ? L.gift : L.up, { n: rank, name: name ?? '' });
  climb.textContent = rank === steps.length ? L.again : L.win;
  se(name ? 'get' : 'ok');
});

// ── 「ないもの」: 見えたら ボールが当たって倒れる
const hit = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('hit'); hit.unobserve(e.target); setTimeout(() => se('hit'), 350); } }), { rootMargin: '0px 0px -28% 0px' });
$$('.none li').forEach((li) => hit.observe(li));

// ── おわり: 手をふる（押すと ねる / 起きる）
const boy = $<HTMLCanvasElement>('.end__boy'), bc = boy.getContext('2d')!;
let seen = false, asleep = false;
new IntersectionObserver((es) => { seen = es[0].isIntersecting; if (seen) void Promise.all([load(`${S.sex}-night`), load('fx')]).then(() => { if (!play) paint(0); }); }, { rootMargin: '30% 0px' }).observe(boy);
boy.addEventListener('click', () => { asleep = !asleep; se(asleep ? 'save' : 'ok'); if (!play) paint(0); });
function paint(now: number): void {
  if (!image(`${S.sex}-night`)) return;
  bc.clearRect(0, 0, 600, 600);
  if (!asleep) drawFx(bc, 'shadow_l', 0, 300, 560, 260, { alpha: 0.5 });
  drawClip(bc, `${S.sex}-night`, asleep ? 'sleep' : 'byeWave', now / (asleep ? 900 : 260), 300, 560, 440 / BODY);
}
if (play) { const loop = (now: number): void => { requestAnimationFrame(loop); if (seen && !document.hidden) paint(now); }; requestAnimationFrame(loop); }

