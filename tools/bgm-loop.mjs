// 生成した曲から、継ぎ目なく繰り返せる区間（ループ）を探して書き出す。
// YuE2 の曲は始まりと終わりがある1曲なので、そのまま繰り返すと継ぎ目で途切れる。
// そこで、曲の中で「拍の数が小節の区切りになっていて、前後の響きがよく似ている」2点を探し、
// その間をループにする。継ぎ目は0.15秒だけ重ねてなじませる。
//
// 書き出すもの（local/bgm/、リポジトリには入れない）:
//   <名前>.loop.flac    イントロ＋ループ本体。音量はそろえ済み。loopEnd まで来たら loopStart に戻して鳴らす
//   <名前>.loop.json    { loopStart, loopEnd, bpm, beats, score }（秒）
//   <名前>.preview.mp3  最初の継ぎ目の5秒前から、ループ3回＋フェードアウト。継ぎ目を耳で確かめる用
//   index.html          全曲の試聴ページ
//
// 使い方: node tools/bgm-loop.mjs [曲の名前 ...]（省くと、tools/make-bgm.mjs の曲のうち生成済みのもの全部）
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RATE, decodeFile, encodeFlac, encodeMp3, playLoop, prepareMusic } from './audio.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const BGM_DIR = join(ROOT, 'local', 'bgm');

// ---------- 解析 ----------

const DOWN = 4; // 解析は 12kHz で行う
const SR = RATE / DOWN;
const FRAME = 1024;
const HOP = 256;
const HOP_SEC = HOP / SR;
const BANDS = 32;

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < len / 2; k++) {
        const wr = Math.cos(ang * k);
        const wi = Math.sin(ang * k);
        const ar = re[i + k + len / 2];
        const ai = im[i + k + len / 2];
        const xr = ar * wr - ai * wi;
        const xi = ar * wi + ai * wr;
        re[i + k + len / 2] = re[i + k] - xr;
        im[i + k + len / 2] = im[i + k] - xi;
        re[i + k] += xr;
        im[i + k] += xi;
      }
    }
  }
}

/** フレームごとの帯域エネルギー（対数）、音の立ち上がりの強さ、音量を求める。 */
function analyze(mono) {
  const x = new Float32Array(Math.floor(mono.length / DOWN));
  for (let i = 0; i < x.length; i++) {
    let s = 0;
    for (let k = 0; k < DOWN; k++) s += mono[i * DOWN + k];
    x[i] = s / DOWN;
  }
  const frames = Math.max(0, Math.floor((x.length - FRAME) / HOP));
  const edges = Array.from({ length: BANDS + 1 }, (_, b) => Math.round((60 * Math.pow(5500 / 60, b / BANDS) * FRAME) / SR));
  const window = Float32Array.from({ length: FRAME }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / FRAME));
  const feat = Array.from({ length: frames }, () => new Float32Array(BANDS));
  const energy = new Float32Array(frames);
  const re = new Float64Array(FRAME);
  const im = new Float64Array(FRAME);
  for (let f = 0; f < frames; f++) {
    let e = 0;
    for (let i = 0; i < FRAME; i++) {
      const v = x[f * HOP + i];
      re[i] = v * window[i];
      im[i] = 0;
      e += v * v;
    }
    energy[f] = Math.sqrt(e / FRAME);
    fft(re, im);
    for (let b = 0; b < BANDS; b++) {
      let s = 0;
      for (let k = edges[b]; k < Math.max(edges[b] + 1, edges[b + 1]); k++) s += re[k] * re[k] + im[k] * im[k];
      feat[f][b] = Math.log(1e-6 + s);
    }
  }
  const onset = new Float32Array(frames);
  for (let f = 1; f < frames; f++) {
    let s = 0;
    for (let b = 0; b < BANDS; b++) s += Math.max(0, feat[f][b] - feat[f - 1][b]);
    onset[f] = s;
  }
  // 帯域ごとに平均を引き、曲全体で変わらない成分を消す。
  for (let b = 0; b < BANDS; b++) {
    let mean = 0;
    for (let f = 0; f < frames; f++) mean += feat[f][b];
    mean /= Math.max(1, frames);
    for (let f = 0; f < frames; f++) feat[f][b] -= mean;
  }
  return { feat, onset, energy, frames };
}

/** 立ち上がりの自己相関から拍の長さ（秒）を求める。80〜120 BPM 付近を少し優先する。 */
function beatPeriod(onset) {
  const o = Float32Array.from(onset);
  const mean = o.reduce((a, b) => a + b, 0) / o.length;
  for (let i = 0; i < o.length; i++) o[i] -= mean;
  const corr = (lag) => {
    let s = 0;
    for (let i = lag; i < o.length; i++) s += o[i] * o[i - lag];
    return s / (o.length - lag);
  };
  let best = 0;
  let bestScore = -Infinity;
  const minLag = Math.floor(60 / 180 / HOP_SEC);
  const maxLag = Math.ceil(60 / 60 / HOP_SEC);
  const scores = [];
  for (let lag = minLag; lag <= maxLag; lag++) {
    const bpm = 60 / (lag * HOP_SEC);
    const prefer = Math.exp(-0.5 * Math.pow(Math.log2(bpm / 100) / 0.7, 2));
    const s = corr(lag) * (0.5 + prefer);
    scores[lag] = s;
    if (s > bestScore) { bestScore = s; best = lag; }
  }
  // 放物線で山の頂点を細かく求める。
  const a = scores[best - 1] ?? scores[best];
  const b = scores[best];
  const c = scores[best + 1] ?? scores[best];
  const shift = a - 2 * b + c === 0 ? 0 : (0.5 * (a - c)) / (a - 2 * b + c);
  return (best + Math.max(-0.5, Math.min(0.5, shift))) * HOP_SEC;
}

function similarity({ feat, onset }, a, b, half) {
  let fs = 0, fa = 0, fb = 0, os = 0, oa = 0, ob = 0;
  for (let k = -half; k < half; k++) {
    const x = feat[a + k];
    const y = feat[b + k];
    for (let i = 0; i < BANDS; i++) { fs += x[i] * y[i]; fa += x[i] * x[i]; fb += y[i] * y[i]; }
    const p = onset[a + k];
    const q = onset[b + k];
    os += p * q; oa += p * p; ob += q * q;
  }
  return 0.6 * (fs / Math.sqrt(fa * fb + 1e-9)) + 0.4 * (os / Math.sqrt(oa * ob + 1e-9));
}

const CROSSFADE = 0.15; // 継ぎ目を重ねる長さ（秒）

/** 終点 B を、始点 A の波形と一番よく重なる位置までサンプル単位で合わせる。 */
function refineEnd(mono, A, B) {
  const W = 1024;
  let bestCorr = -Infinity;
  let bestOffset = 0;
  for (let o = -Math.round(RATE * 0.012); o <= Math.round(RATE * 0.012); o++) {
    let s = 0, p = 0, q = 0;
    for (let i = -W; i < W; i++) {
      const x = mono[A + i];
      const y = mono[B + o + i] ?? 0;
      s += x * y; p += x * x; q += y * y;
    }
    const c = s / Math.sqrt(p * q + 1e-12);
    if (c > bestCorr) { bestCorr = c; bestOffset = o; }
  }
  return B + bestOffset;
}

/** 隣り合うフレームの響きの変化量。 */
function flux(feat, f) {
  let s = 0;
  for (let i = 0; i < BANDS; i++) s += Math.abs(feat[f][i] - feat[f - 1][i]);
  return s / BANDS;
}

/**
 * 実際に継ぎ目でつないだ音を解析し、継ぎ目の前後での響きの変化が、ループの中のふつうの変化の何倍かを返す。
 * 1前後なら継ぎ目は曲の中の変化に紛れる。2を超えると目立つことが多い。
 */
function seamRatio(mono, data, A, B, a, b) {
  const X = Math.min(Math.round(CROSSFADE * RATE), A);
  const L = RATE;
  const joined = new Float32Array(L + X + L);
  joined.set(mono.subarray(B - X - L, B - X), 0);
  for (let i = 0; i < X; i++) joined[L + i] = mono[B - X + i] * (1 - i / X) + mono[A - X + i] * (i / X);
  joined.set(mono.subarray(A, A + L), L + X);
  const near = analyze(joined);
  const seamFrame = (L + X) / (HOP * DOWN);
  const reach = Math.ceil((X + FRAME * DOWN) / (HOP * DOWN));
  let seam = 0;
  for (let f = Math.max(1, Math.floor(seamFrame - reach)); f <= Math.min(near.frames - 1, Math.ceil(seamFrame + 1)); f++) seam = Math.max(seam, flux(near.feat, f));
  // 比べる相手も、同じ数のフレームの中で一番大きい変化にそろえる。
  const width = Math.ceil(seamFrame + 1) - Math.floor(seamFrame - reach) + 1;
  const maxima = [];
  for (let f = a + 1; f + width <= b; f += Math.max(1, width >> 1)) {
    let m = 0;
    for (let k = 0; k < width; k++) m = Math.max(m, flux(data.feat, f + k));
    maxima.push(m);
  }
  maxima.sort((x, y) => x - y);
  return seam / (maxima[maxima.length >> 1] || 1);
}

/**
 * ループの区間を探す。返り値は { loopStart, loopEnd, bpm, beats, score, seam }（秒）。
 * score は始点と終点の前後の似かた（1が最大）。seam は継ぎ目の目立ちやすさ（seamRatio）。
 */
export function findLoop([left, right]) {
  const mono = new Float32Array(left.length);
  for (let i = 0; i < mono.length; i++) mono[i] = (left[i] + right[i]) / 2;
  const data = analyze(mono);
  const period = beatPeriod(data.onset);

  // フェードインとフェードアウトを避けるため、音量が曲の中央値の半分以上ある範囲だけを使う。
  const smooth = Float32Array.from(data.energy, (_, f) => {
    let s = 0, c = 0;
    for (let k = Math.max(0, f - 20); k < Math.min(data.frames, f + 20); k++) { s += data.energy[k]; c++; }
    return s / c;
  });
  const median = Float32Array.from(smooth).sort()[Math.floor(smooth.length / 2)];
  let lo = 0;
  while (lo < data.frames && smooth[lo] < median * 0.5) lo++;
  let hi = data.frames - 1;
  while (hi > lo && smooth[hi] < median * 0.5) hi--;
  hi -= Math.round(0.5 / HOP_SEC);

  // 曲の途中で音が止まる箇所（ブレイク）がループに入ると、繰り返すたびにBGMが途切れて聞こえる。
  // 0.3秒ならしの音量が中央値の半分を下回る箇所を含む区間は、下回った分だけ評価を下げる。
  const short = Float32Array.from(data.energy, (_, f) => {
    let s = 0, c = 0;
    for (let k = Math.max(0, f - 7); k < Math.min(data.frames, f + 7); k++) { s += data.energy[k]; c++; }
    return s / c / median;
  });
  const dipPenalty = (a, b) => {
    let low = Infinity;
    for (let f = a; f < b; f++) low = Math.min(low, short[f]);
    return Math.max(0, 0.5 - low) * 1.5;
  };

  // まず響きの似かたで候補を絞り、上位の候補だけ実際につないで継ぎ目を確かめる。
  const half = Math.round(1.25 / HOP_SEC);
  const candidates = [];
  for (const beats of [64, 32, 16]) {
    const span = (beats * period) / HOP_SEC;
    if (span * HOP_SEC < 8) continue;
    const bonus = beats === 64 ? 0.04 : beats === 32 ? 0.02 : 0;
    for (let a = lo + half; a + span + half + 3 < hi; a += 2) {
      const penalty = dipPenalty(a, Math.round(a + span));
      let top = null;
      for (let d = -3; d <= 3; d++) {
        const b = Math.round(a + span) + d;
        const score = similarity(data, a, b, half);
        if (!top || score > top.score) top = { a, b, beats, score, rank: score + bonus - penalty };
      }
      candidates.push(top);
    }
  }
  if (!candidates.length) throw new Error('ループにできる長さがありません（曲が短すぎるか、音のある部分が少ない）');
  candidates.sort((x, y) => y.rank - x.rank);
  const picked = [];
  for (const c of candidates) {
    if (picked.length >= 30) break;
    if (picked.some((p) => p.beats === c.beats && Math.abs(p.a - c.a) < 0.5 / HOP_SEC)) continue;
    picked.push(c);
  }
  let best = null;
  for (const c of picked) {
    const A = c.a * HOP * DOWN + (FRAME * DOWN) / 2;
    const B = refineEnd(mono, A, c.b * HOP * DOWN + (FRAME * DOWN) / 2);
    const seam = seamRatio(mono, data, A, B, c.a, c.b);
    const rank = c.rank - 0.3 * Math.max(0, seam - 1.2);
    if (!best || rank > best.rank) best = { ...c, A, B, seam, rank };
  }
  return {
    loopStart: best.A / RATE,
    loopEnd: best.B / RATE,
    bpm: Math.round((60 / period) * 10) / 10,
    beats: best.beats,
    score: Math.round(best.score * 1000) / 1000,
    seam: Math.round(best.seam * 100) / 100,
  };
}

// ---------- 書き出し ----------

const PREVIEW_LEAD = 5; // 試聴で、最初の継ぎ目の何秒前から始めるか

/** local/bgm/<名前>.flac からループを作り、.loop.flac / .loop.json / .preview.mp3 を書き出す。 */
export function makeLoop(name) {
  const audio = prepareMusic(decodeFile(join(BGM_DIR, `${name}.flac`)));
  const info = findLoop(audio);
  const A = Math.round(info.loopStart * RATE);
  const B = Math.round(info.loopEnd * RATE);
  const X = Math.min(Math.round(CROSSFADE * RATE), A);
  // ファイルは曲の頭から loopEnd まで。ループ本体の最後の X サンプルは、loopStart の直前の音へ少しずつ入れ替える。
  // こうすると loopEnd から loopStart へ飛んだとき、音が続いて聞こえる。
  const out = audio.map((ch) => {
    const c = ch.slice(0, B);
    for (let i = 0; i < X; i++) {
      const w = i / X;
      c[B - X + i] = ch[B - X + i] * (1 - w) + ch[A - X + i] * w;
    }
    return c;
  });
  info.loopStart = A / RATE;
  info.loopEnd = B / RATE;
  encodeFlac(out, join(BGM_DIR, `${name}.loop.flac`));
  writeFileSync(join(BGM_DIR, `${name}.loop.json`), JSON.stringify(info, null, 1));

  // 試聴は最初の継ぎ目の PREVIEW_LEAD 秒前から始め、ループを3回つなぐ。
  const body = info.loopEnd - info.loopStart;
  const lead = Math.min(PREVIEW_LEAD, info.loopEnd);
  const head = out.map((ch) => ch.subarray(B - Math.round(lead * RATE), B));
  const loops = playLoop({ audio: out, ...info }, body * 3 + 4);
  const preview = head.map((h, c) => {
    const joined = new Float32Array(h.length + loops[c].length);
    joined.set(h);
    joined.set(loops[c], h.length);
    return joined;
  });
  const fade = Math.round(4 * RATE);
  for (const ch of preview) for (let i = 0; i < fade; i++) ch[ch.length - 1 - i] *= i / fade;
  encodeMp3(preview, join(BGM_DIR, `${name}.preview.mp3`), '192k');
  return info;
}

/** local/bgm/ のループ済みの曲を並べた試聴ページを書き出す。 */
export function writeIndex(labels = {}) {
  const names = readdirSync(BGM_DIR)
    .filter((f) => f.endsWith('.loop.json'))
    .map((f) => f.replace(/\.loop\.json$/, ''))
    .sort((a, b) => (Object.keys(labels).indexOf(a) + 1 || 99) - (Object.keys(labels).indexOf(b) + 1 || 99));
  const fmt = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
  const rows = names.map((name) => {
    const info = JSON.parse(readFileSync(join(BGM_DIR, `${name}.loop.json`), 'utf8'));
    const body = info.loopEnd - info.loopStart;
    const seams = [0, 1, 2].map((k) => fmt(Math.min(PREVIEW_LEAD, info.loopEnd) + body * k)).join('、');
    const warn = info.seam > 2 ? '<span class="warn">継ぎ目が目立つかもしれない</span>' : '';
    return `<section>
<h2>${name}${labels[name] ? ` <small>${labels[name]}</small>` : ''}</h2>
<p>${info.bpm} BPM、ループ ${info.beats}拍（${body.toFixed(1)}秒）、イントロ ${info.loopStart.toFixed(1)}秒。継ぎ目の変化はふだんの ${info.seam}倍 ${warn}</p>
<p>ループ3回の試聴（継ぎ目は ${seams}）</p>
<audio controls preload="none" src="${name}.preview.mp3"></audio>
<details><summary>生成したままの曲</summary><audio controls preload="none" src="${name}.flac"></audio></details>
</section>`;
  });
  writeFileSync(
    join(BGM_DIR, 'index.html'),
    `<!doctype html>
<html lang="ja">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>BGM 試聴</title>
<style>
  body { margin: 24px auto; max-width: 760px; padding: 0 16px; font-family: system-ui, sans-serif; line-height: 1.6; color: #1f1b16; background: #f7f4ee; }
  h1 { font-size: 20px; font-weight: 500; }
  h2 { font-size: 16px; font-weight: 500; margin: 0 0 4px; }
  h2 small { color: #7b7266; font-weight: 400; }
  section { background: #fdfbf7; border-radius: 12px; padding: 16px; margin: 12px 0; }
  p { font-size: 14px; color: #5e554a; margin: 4px 0; }
  .warn { color: #b0442c; }
  audio { width: 100%; height: 36px; }
  summary { font-size: 13px; color: #7b7266; cursor: pointer; margin-top: 8px; }
</style>
<h1>BGM 試聴</h1>
<p>YuE2 で生成した曲から、継ぎ目なく繰り返せる区間を切り出したもの。試聴は最初の継ぎ目の5秒前から始めて、ループを3回つなげています。番組ではテーマ曲だけイントロから鳴らします。継ぎ目の時刻で音が途切れたり跳ねたりしないかを聴いてください。</p>
${rows.join('\n')}
</html>
`,
  );
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const { CUES } = await import('./make-bgm.mjs');
  const args = process.argv.slice(2);
  const names = args.length ? args : Object.keys(CUES).filter((name) => existsSync(join(BGM_DIR, `${name}.flac`)));
  for (const name of names) {
    if (!existsSync(join(BGM_DIR, `${name}.flac`))) {
      console.warn(`見つからない曲: ${name}`);
      continue;
    }
    const info = makeLoop(name);
    console.log(`${name}: ${info.bpm} BPM、${info.beats}拍のループ（${info.loopStart.toFixed(2)}〜${info.loopEnd.toFixed(2)}秒）、似かた ${info.score}、継ぎ目 ${info.seam}倍`);
  }
  writeIndex(Object.fromEntries(Object.entries(CUES).map(([k, v]) => [k, v.label])));
  console.log(`試聴ページ: ${join(BGM_DIR, 'index.html')}`);
}
