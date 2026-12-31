/**
 * 育ちの記録（この画面を開いている間だけ。保存しない）。
 * 決まり: 表示の位置（スクロール）と 育ちは 別。進化は 一度きりで、戻っても 巻き戻らない。
 * エースのタイプは レベル 20 を はじめて こえた瞬間に 決まる。1 つでも選んだ人は 選んだものだけで決める
 * （速いスクロールは だれでも出るので、混ぜると 均等に選んでも スピードに寄る）。何も選ばなかった人だけ 触り方で決める。
 */
import type { AceType, Sex } from '../lib/site';
import { SEXES, TYPES } from '../lib/site';
import { COPY, fill, type Lang } from '../lib/copy';

export const lang: Lang = document.documentElement.lang === 'en' ? 'en' : 'ja';
export const t = COPY[lang];
export type Form = 'kid' | 'attacker' | 'allround' | AceType;

const fresh = () => ({
  form: 'kid' as Form,
  type: null as AceType | null,
  reason: '',
  train: [0, 0, 0],
  choice: -1,
  eat: 0, kicks: 0, feints: 0, logo: 0,
  travelled: 0, fast: 0,
  startedAt: 0, finishedAt: 0,
  pk: -1,
  auto: false,
});
export const S = { sex: 'boy' as Sex, ...fresh() };
export const reset = (): void => { Object.assign(S, fresh()); emit(); };

export interface Rival { sex: Sex; type: AceType; pk: number }
export function parseRival(s: string | null): Rival | null {
  const m = /^(boy|girl)-(speed|technique|power|balance)-([0-5])$/.exec(s ?? '');
  return m ? { sex: m[1] as Sex, type: m[2] as AceType, pk: Number(m[3]) } : null;
}
export const rival = parseRival(new URLSearchParams(location.search).get('vs'));

const subs = new Set<() => void>();
export const onChange = (f: () => void): void => { subs.add(f); };
export const emit = (): void => subs.forEach((f) => f());

/** 選んだもの（練習と場面）の点 */
function picks(): [number, number, number] {
  const s: [number, number, number] = [S.train[0] * 1.5, S.train[1] * 1.5, S.train[2] * 1.5];
  if (S.choice >= 0) s[S.choice] += 2;
  return s;
}
/** はやさ・テクニック・パワー の点（選んだもの + 触り方。上の表示に出す） */
export function scores(): [number, number, number] {
  const p = picks();
  const ratio = S.travelled > 1500 ? S.fast / S.travelled : 0;
  return [
    p[0] + Math.min(2, ratio * 2.6),
    p[1] + Math.min(2, S.feints * 0.25),
    p[2] + Math.min(2, S.kicks * 0.15),
  ];
}

export function decideJunior(): 'attacker' | 'allround' {
  const [sp, te, po] = scores();
  return Math.max(sp, po) - te >= 1 ? 'attacker' : 'allround';
}

export function decideAce(): AceType {
  if (S.type) return S.type;
  const touched = S.train.some(Boolean) || S.choice >= 0;
  const s = touched ? picks() : scores();
  const order = [0, 1, 2].sort((a, b) => s[b] - s[a]);
  const [top, second] = order;
  if (!touched && s[top] < 1) {
    S.type = TYPES[Math.floor(Math.random() * TYPES.length)];
    S.auto = true;
    S.reason = t.ui.reasonAuto;
  } else if (s[top] - s[second] < 1) {
    S.type = 'balance';
    S.reason = t.ui.reasonEven;
  } else {
    S.type = TYPES[top];
    const menu = t.train.menus[top];
    const own = [
      () => fill(t.ui.reasonFast, {}),
      () => fill(t.ui.reasonFeint, { n: S.feints }),
      () => fill(t.ui.reasonKick, { n: S.kicks }),
    ][top];
    S.reason = S.train[top] >= 2 ? fill(t.ui.reasonTrain, { menu, n: S.train[top] })
      : S.choice === top ? fill(t.ui.reasonChoice, { menu: t.choice.opts[top].label })
        : S.train[top] ? fill(t.ui.reasonTrain, { menu, n: S.train[top] }) : own();
  }
  return S.type;
}

/** 途中をとばしても 最後の姿まで 育てる */
export function finishGrowing(): void {
  S.startedAt ||= performance.now();
  S.form = decideAce();
  emit();
}

/** もう練習・場面を えらべないか（5 回えらんだ・エースになった） */
export const trained = (): boolean => S.type !== null || S.train[0] + S.train[1] + S.train[2] >= 5;
/** PK を蹴り直す。終わるまで カードは出さない */
export function clearPk(): void { S.pk = -1; emit(); }

export const atlasOf = (sex: Sex, form: Form): string =>
  form === 'kid' ? `${sex}-kid` : form === 'attacker' || form === 'allround' ? `${sex}-junior` : `${sex}-${form}`;
export const clipIn = (form: Form, clip: string): string => (form === 'attacker' || form === 'allround' ? `${form}_${clip}` : clip);

/** CSS の 1 inch = 96px で 数えた スクロールの距離（m） */
export const metres = (): string => ((S.travelled / 96) * 0.0254).toFixed(1);
export function clock(): string {
  const s = Math.max(1, Math.round(((S.finishedAt || performance.now()) - S.startedAt) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
export function title(): string {
  const sec = ((S.finishedAt || performance.now()) - S.startedAt) / 1000;
  const T = t.ui.titles;
  const a = S.pk === 5 ? T.pk : S.kicks >= 15 ? T.kick : S.eat >= 6 ? T.eat : S.feints >= 8 ? T.feint : S.startedAt && sec < 50 ? T.hurry : sec > 210 ? T.slow : T.plain;
  return fill(t.ui.titleJoin, { a, b: t.types[S.type ?? 'balance'].noun });
}
export function episode(): string {
  const e = t.ui.ep;
  if (S.kicks >= 10) return fill(e.kick, { n: S.kicks });
  if (S.eat >= 5) return fill(e.eat, { n: S.eat });
  if (S.logo >= 5) return fill(e.logo, { n: S.logo });
  return fill(t.evo2.because, { reason: S.reason });
}
export const isSex = (v: string): v is Sex => (SEXES as readonly string[]).includes(v);
