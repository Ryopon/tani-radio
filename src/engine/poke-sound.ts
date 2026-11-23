// つつかれたときの反応音。番組の音声とは別に、ブラウザで合成して鳴らす。
// muiは数種類から、前回と違うものを選ぶ。ryoponは1種類。

/** 周波数の動き。[時刻(秒), 周波数(Hz)] を順にたどる（指数カーブ）。 */
type Sweep = readonly (readonly [number, number])[];

export const POKE_SOUNDS = {
  ryopon: [[[0, 420], [0.1, 672]]],
  mui: [
    // きゅっ: 上がる1音
    [[0, 760], [0.1, 1216]],
    // ぷにっ: いったん沈んでから上がる
    [[0, 900], [0.05, 660], [0.14, 1150]],
    // きゅるっ: 高く上がって少し戻る
    [[0, 700], [0.07, 1400], [0.15, 1120]],
  ],
  // 小物をタップしたとき: 澄んだ上がる1音
  prop: [[[0, 1046], [0.12, 1318]]],
} satisfies Record<'ryopon' | 'mui' | 'prop', readonly Sweep[]>;

const last: Partial<Record<keyof typeof POKE_SOUNDS, number>> = {};

/** variant を省くと、前回と違うものを選ぶ。level は番組の音量（0〜1）。消音や小さすぎるときは鳴らさない。 */
export function playPoke(ctx: AudioContext, who: keyof typeof POKE_SOUNDS, variant?: number, level = 1): void {
  if (!(level >= 0.01)) return;
  const list = POKE_SOUNDS[who];
  let index = variant ?? Math.floor(Math.random() * list.length);
  if (variant === undefined && list.length > 1 && index === last[who]) index = (index + 1) % list.length;
  last[who] = index;
  const sweep = list[index];
  const now = ctx.currentTime;
  const end = sweep[sweep.length - 1][0];
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.frequency.setValueAtTime(sweep[0][1], now);
  for (const [at, freq] of sweep.slice(1)) osc.frequency.exponentialRampToValueAtTime(freq, now + at);
  gain.gain.setValueAtTime(0.15 * level, now);
  gain.gain.setValueAtTime(0.15 * level, now + Math.max(0, end - 0.08));
  gain.gain.exponentialRampToValueAtTime(0.001, now + end + 0.08);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + end + 0.1);
}
