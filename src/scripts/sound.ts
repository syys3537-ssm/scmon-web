/** 音。素材を使わず その場で合成する（既定は切。押した人にだけ鳴る）。曲も効果音も このサイトのための自作。 */
let ctx: AudioContext | null = null;
let out: GainNode;
let on = false;
export const soundOn = (): boolean => on;
export function toggleSound(): boolean {
  on = !on;
  if (on && !ctx) {
    ctx = new AudioContext();
    out = ctx.createGain();
    out.gain.value = 0.16;
    out.connect(ctx.destination);
  }
  if (on) { void ctx!.resume(); se('ok'); }
  return on;
}
function beep(freq: number, len: number, o: { type?: OscillatorType; vol?: number; to?: number; at?: number } = {}): void {
  if (!on || !ctx) return;
  const at = ctx.currentTime + (o.at ?? 0);
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = o.type ?? 'square';
  osc.frequency.setValueAtTime(freq, at);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, at + len);
  g.gain.setValueAtTime(o.vol ?? 0.5, at);
  g.gain.exponentialRampToValueAtTime(0.001, at + len);
  osc.connect(g).connect(out);
  osc.start(at); osc.stop(at + len);
}
function noise(len: number, vol: number, at = 0): void {
  if (!on || !ctx) return;
  const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * len), ctx.sampleRate);
  const d = buf.getChannelData(0);
  let v = 0;
  for (let i = 0; i < d.length; i++) { if (i % 6 === 0) v = Math.random() * 2 - 1; d[i] = v * (1 - i / d.length) ** 2; }
  const s = ctx.createBufferSource(); const g = ctx.createGain();
  s.buffer = buf; g.gain.value = vol;
  s.connect(g).connect(out); s.start(ctx.currentTime + at);
}
const hz = (n: number): number => 440 * 2 ** ((n - 69) / 12);
const run = (ns: number[], gap: number, len: number, o = {}): void => ns.forEach((n, i) => beep(hz(n), len, { at: i * gap, ...o }));

export function se(name: 'ok' | 'kick' | 'hit' | 'eat' | 'get' | 'train' | 'evolve' | 'flash' | 'whistle' | 'goal' | 'save' | 'card'): void {
  if (!on) return;
  switch (name) {
    case 'ok': return run([76, 83], 0.06, 0.12);
    case 'kick': beep(210, 0.12, { to: 60, type: 'triangle', vol: 1 }); return noise(0.06, 0.5);
    case 'hit': noise(0.28, 0.9); return beep(140, 0.25, { to: 40, vol: 0.6 });
    case 'eat': return run([67, 71, 74], 0.07, 0.09, { type: 'triangle', vol: 0.8 });
    case 'get': return run([83, 88], 0.05, 0.14, { vol: 0.35 });
    case 'train': return run([72, 76, 79], 0.05, 0.1);
    case 'flash': return beep(300, 1.1, { to: 1500, vol: 0.3 });
    case 'evolve': run([72, 76, 79, 84, 79, 84, 88], 0.09, 0.24); return noise(0.5, 0.3);
    case 'whistle': beep(2300, 0.16, { vol: 0.25 }); return beep(2300, 0.42, { vol: 0.25, at: 0.22 });
    case 'goal': run([79, 79, 79, 84, 83, 84, 88], 0.09, 0.2); return noise(1.1, 0.35);
    case 'save': return run([72, 69, 67], 0.1, 0.16, { type: 'triangle', vol: 0.8 });
    case 'card': return run([60, 64, 67, 72, 76, 79, 84, 88], 0.05, 0.22, { vol: 0.35 });
  }
}

/** スクロールで 1 音ずつ進む曲（4 小節 × 4・自作）。上 = 旋律、下 = 伴奏。0 = 休み */
const MELODY = [
  76, 79, 84, 0, 83, 84, 79, 0, 77, 81, 86, 0, 84, 83, 79, 0,
  76, 79, 84, 86, 88, 0, 84, 0, 86, 84, 83, 81, 79, 0, 0, 0,
  81, 0, 81, 84, 83, 0, 79, 0, 77, 79, 81, 84, 83, 81, 79, 0,
  76, 79, 84, 88, 91, 0, 88, 0, 86, 88, 83, 0, 84, 0, 0, 0,
];
const BASS = [48, 55, 53, 55, 45, 52, 53, 55, 53, 52, 50, 55, 48, 52, 55, 48];
export function scrollNote(i: number): void {
  if (!on) return;
  const k = ((i % MELODY.length) + MELODY.length) % MELODY.length;
  if (MELODY[k]) beep(hz(MELODY[k]), 0.2, { vol: 0.32 });
  if (k % 4 === 0) beep(hz(BASS[k / 4]), 0.32, { type: 'triangle', vol: 0.9 });
  else if (k % 2 === 0) beep(hz(BASS[Math.floor(k / 4)] + 12), 0.12, { type: 'triangle', vol: 0.5 });
}
