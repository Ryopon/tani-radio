// 番組の音声を作る道具。サンプル回（tools/make-sample.mjs）と、のちの生成ツール（tasks/17）で使う。
//
// - ryoponのセリフを VOICEVOX で読み上げ、音素の時刻から口の形（ryoponMouth）を作る。
//   読み上げた結果は local/cache/voice/ に保存し、同じセリフはエンジンなしでも使い回す。
// - muiの効果音を合成する（tasks/02 の素材が決まるまでの仮の音）。
// - BGMとジングルの音声ファイルを ffmpeg で読み込む。
// - 声・効果音・BGMを1本にミックスし、ffmpeg で MP3 に書き出す。
//
// 音声はすべて 48kHz の Float32Array（BGMはステレオの [左, 右]、声と効果音はモノラル）で扱う。
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const RATE = 48000;
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const FFMPEG = process.env.FFMPEG ?? 'ffmpeg';

// ---------- ffmpeg ----------

let ffmpegChecked;
export function hasFfmpeg() {
  if (ffmpegChecked === undefined) {
    try {
      execFileSync(FFMPEG, ['-version'], { stdio: 'ignore' });
      ffmpegChecked = true;
    } catch {
      ffmpegChecked = false;
    }
  }
  return ffmpegChecked;
}

/** 音声ファイルを 48kHz ステレオの [左, 右] に読み込む。 */
export function decodeFile(file) {
  const raw = execFileSync(FFMPEG, ['-v', 'error', '-i', file, '-f', 'f32le', '-ac', '2', '-ar', String(RATE), '-'], {
    maxBuffer: 1 << 30,
  });
  const all = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4);
  const left = new Float32Array(all.length / 2);
  const right = new Float32Array(all.length / 2);
  for (let i = 0; i < left.length; i++) {
    left[i] = all[i * 2];
    right[i] = all[i * 2 + 1];
  }
  return [left, right];
}

/** ステレオの [左, 右] を MP3 に書き出す。 */
export function encodeMp3([left, right], file, bitrate = '128k') {
  const all = new Float32Array(left.length * 2);
  for (let i = 0; i < left.length; i++) {
    all[i * 2] = left[i];
    all[i * 2 + 1] = right[i];
  }
  execFileSync(
    FFMPEG,
    ['-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', String(RATE), '-i', '-', '-codec:a', 'libmp3lame', '-b:a', bitrate, file],
    { input: Buffer.from(all.buffer) },
  );
}

/** ステレオの [左, 右] を 16bit の WAV にする（ffmpeg が無いときの書き出し）。 */
export function encodeWav([left, right]) {
  const n = left.length;
  const wav = Buffer.alloc(44 + n * 4);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + n * 4, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(2, 22);
  wav.writeUInt32LE(RATE, 24);
  wav.writeUInt32LE(RATE * 4, 28);
  wav.writeUInt16LE(4, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(n * 4, 40);
  const clip = (v) => Math.round(Math.max(-1, Math.min(1, v)) * 32767);
  for (let i = 0; i < n; i++) {
    wav.writeInt16LE(clip(left[i]), 44 + i * 4);
    wav.writeInt16LE(clip(right[i]), 46 + i * 4);
  }
  return wav;
}

/** 16bit PCM の WAV を Float32Array（モノラル）に読む。 */
function readWav(buffer) {
  let at = 12;
  let channels = 1;
  while (at < buffer.length - 8) {
    const id = buffer.toString('ascii', at, at + 4);
    const size = buffer.readUInt32LE(at + 4);
    if (id === 'fmt ') channels = buffer.readUInt16LE(at + 10);
    if (id === 'data') {
      const frames = Math.floor(size / 2 / channels);
      const out = new Float32Array(frames);
      for (let i = 0; i < frames; i++) out[i] = buffer.readInt16LE(at + 8 + i * 2 * channels) / 32768;
      return out;
    }
    at += 8 + size + (size % 2);
  }
  throw new Error('WAVの data が見つかりません');
}

// ---------- ryoponの声（VOICEVOX） ----------

const VOICE_CONFIG = JSON.parse(readFileSync(join(ROOT, 'tools', 'voice.config.json'), 'utf8')).ryopon;
const ENGINE = process.env.VOICEVOX_URL ?? 'http://127.0.0.1:50021';
const CACHE = join(ROOT, 'local', 'cache', 'voice');

// 母音ごとの口の形。大文字は無声化した母音（「です」の「す」など）で、口はほぼ動かない。
const VOWEL_SHAPE = { a: 'open', o: 'open', e: 'open', i: 'half', u: 'half', N: 'closed', cl: 'closed', pau: 'closed' };
const LIPS_CLOSED = new Set(['m', 'my', 'b', 'by', 'p', 'py']);

/** audio_query の結果から、音素ごとの [長さ, 口の形] を並べる。 */
function phonemes(query) {
  const out = [[query.prePhonemeLength, 'closed']];
  for (const phrase of query.accent_phrases) {
    for (const mora of phrase.moras) {
      const shape = VOWEL_SHAPE[mora.vowel] ?? 'closed';
      if (mora.consonant) out.push([mora.consonant_length, LIPS_CLOSED.has(mora.consonant) ? 'closed' : shape]);
      out.push([mora.vowel_length, shape]);
    }
    if (phrase.pause_mora) out.push([phrase.pause_mora.vowel_length * (query.pauseLengthScale ?? 1), 'closed']);
  }
  out.push([query.postPhonemeLength, 'closed']);
  return out;
}

/** 音素の並びを、実際の音声の長さに合わせた口の区間にする。閉じている区間は出さない。 */
function mouthSegments(query, duration) {
  const list = phonemes(query);
  const total = list.reduce((sum, [length]) => sum + length, 0);
  const scale = duration / total;
  const segments = [];
  let t = 0;
  for (const [length, shape] of list) {
    const start = t;
    t += length * scale;
    if (shape === 'closed') continue;
    const last = segments[segments.length - 1];
    if (last && last.shape === shape && Math.abs(last.end - start) < 1e-6) last.end = t;
    else segments.push({ start, end: t, shape });
  }
  return segments;
}

let voiceStyle; // undefined: 未確認、null: 使えない

async function findStyle() {
  if (voiceStyle !== undefined) return voiceStyle;
  try {
    const speakers = await (await fetch(`${ENGINE}/speakers`, { signal: AbortSignal.timeout(3000) })).json();
    const speaker = speakers.find((s) => s.name === VOICE_CONFIG.speaker);
    voiceStyle = speaker?.styles.find((s) => s.name === VOICE_CONFIG.style)?.id ?? null;
  } catch {
    voiceStyle = null;
  }
  return voiceStyle;
}

async function post(path, body) {
  const response = await fetch(`${ENGINE}${path}`, {
    method: 'POST',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) throw new Error(`VOICEVOX ${path} が失敗しました（${response.status}）`);
  return response;
}

/**
 * ryoponのセリフを読み上げる。返り値は { pcm, mouth }（mouth の時刻はセリフの頭から）。
 * キャッシュに無く、エンジンにも接続できないときは null。
 */
export async function speak(text) {
  const key = createHash('sha1')
    .update(JSON.stringify([VOICE_CONFIG.speaker, VOICE_CONFIG.style, VOICE_CONFIG.params, RATE, text]))
    .digest('hex')
    .slice(0, 16);
  const wavFile = join(CACHE, `${key}.wav`);
  const queryFile = join(CACHE, `${key}.json`);
  if (!existsSync(wavFile) || !existsSync(queryFile)) {
    const style = await findStyle();
    if (style === null) return null;
    const query = await (await post(`/audio_query?speaker=${style}&text=${encodeURIComponent(text)}`)).json();
    Object.assign(query, VOICE_CONFIG.params, { outputSamplingRate: RATE, outputStereo: false });
    const wav = Buffer.from(await (await post(`/synthesis?speaker=${style}`, query)).arrayBuffer());
    mkdirSync(CACHE, { recursive: true });
    writeFileSync(wavFile, wav);
    writeFileSync(queryFile, JSON.stringify(query));
  }
  const pcm = readWav(readFileSync(wavFile));
  const query = JSON.parse(readFileSync(queryFile, 'utf8'));
  return { pcm, mouth: mouthSegments(query, pcm.length / RATE) };
}

/** 声の担当（VOICEVOXの声）のクレジット。tasks/01 の規約に沿った表記。 */
export const VOICE_CREDIT = VOICE_CONFIG.speaker === 'もち子さん' ? 'VOICEVOX もち子さん(cv明日葉よもぎ)' : `VOICEVOX:${VOICE_CONFIG.speaker}`;

// ---------- 合成音 ----------

/** 周波数の動きと包絡を指定して、やわらかい音を1つ作る。 */
function tone({ dur, freq, freqEnd = freq, amp = 0.3, attack = 0.01, release = 0.08, vibrato = 0, bright = 0.3 }) {
  const n = Math.floor(dur * RATE);
  const out = new Float32Array(n);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const p = i / n;
    const t = i / RATE;
    const f = freq * Math.pow(freqEnd / freq, p) * (1 + vibrato * Math.sin(2 * Math.PI * 7 * t));
    phase += (2 * Math.PI * f) / RATE;
    const env = Math.min(1, t / attack) * Math.min(1, (dur - t) / release);
    out[i] = (Math.sin(phase) + bright * Math.sin(phase * 2) + bright * 0.3 * Math.sin(phase * 3)) * amp * env;
  }
  return out;
}

function sequence(parts) {
  const end = Math.max(...parts.map(([at, pcm]) => Math.floor(at * RATE) + pcm.length));
  const out = new Float32Array(end);
  for (const [at, pcm] of parts) addInto(out, pcm, at);
  return out;
}

/**
 * muiの効果音（仮）。セリフの表情や記号から種類を選ぶ。
 * 肯定は上がる2音、驚き・疑問は上がる1音、ジト目・落ち込みは下がる低い音。
 */
export function muiSound({ face, emote } = {}) {
  const chirp = (at, freq, freqEnd, dur = 0.12, amp = 0.32) => [at, tone({ dur, freq, freqEnd, amp, release: 0.05 })];
  if (face === 'jito' || emote === 'gloom' || face === 'void') {
    return sequence([[0, tone({ dur: 0.55, freq: 420, freqEnd: 300, amp: 0.26, attack: 0.04, release: 0.25, vibrato: 0.01, bright: 0.15 })]]);
  }
  if (face === 'cry') {
    return sequence([chirp(0, 760, 520, 0.22, 0.26), chirp(0.26, 700, 460, 0.3, 0.22)]);
  }
  if (face === 'surprise' || emote === 'question') {
    return sequence([chirp(0, 620, 1250, 0.2)]);
  }
  if (emote === 'heart') {
    return sequence([[0, tone({ dur: 0.32, freq: 660, freqEnd: 880, amp: 0.26, attack: 0.03, release: 0.15, vibrato: 0.015 })]]);
  }
  return sequence([chirp(0, 760, 1050), chirp(0.14, 980, 1350)]);
}

/** VOICEVOX が使えないときの仮の声。1文字ごとの電子音と口の形。 */
export function beepSpeech(text) {
  const CHAR = 0.11;
  const PAUSE = 0.22;
  const parts = [];
  const mouth = [];
  let t = 0.1;
  for (const ch of text) {
    if ('、。！？'.includes(ch)) { t += PAUSE; continue; }
    parts.push([t, tone({ dur: CHAR * 0.8, freq: 170 + (ch.codePointAt(0) % 6) * 14, amp: 0.3, release: 0.02 })]);
    mouth.push({ start: t, end: t + CHAR * 0.6, shape: 'open' }, { start: t + CHAR * 0.6, end: t + CHAR, shape: 'half' });
    t += CHAR;
  }
  parts.push([t + 0.1, new Float32Array(1)]);
  return { pcm: sequence(parts), mouth };
}

/** BGMが無いときの仮の曲。小さな分散和音。 */
export function placeholderMusic(seconds, notes = [261.6, 329.6, 392.0, 440.0, 392.0, 329.6], step = 0.5) {
  const parts = [];
  for (let i = 0; i * step < seconds; i++) parts.push([i * step, tone({ dur: step * 0.9, freq: notes[i % notes.length], amp: 0.2, release: 0.2 })]);
  const mono = sequence(parts);
  return [mono, mono.slice()];
}

/** ジングルが無いときの仮の音。鐘のような上がる4音。 */
export function placeholderJingle() {
  const notes = [523.3, 659.3, 784.0, 1046.5];
  const mono = sequence(notes.map((f, i) => [i * 0.14, tone({ dur: 0.9 - i * 0.1, freq: f, amp: 0.25, attack: 0.005, release: 0.6, bright: 0.5 })]));
  return [mono, mono.slice()];
}

// ---------- 加工とミックス ----------

export function addInto(target, source, at, gain = 1) {
  const from = Math.floor(at * RATE);
  const n = Math.min(source.length, target.length - from);
  for (let i = Math.max(0, -from); i < n; i++) target[from + i] += source[i] * gain;
}

const rms = (channels) => {
  let sum = 0;
  let count = 0;
  for (const ch of channels) for (let i = 0; i < ch.length; i += 4) { sum += ch[i] * ch[i]; count++; }
  return Math.sqrt(sum / Math.max(1, count));
};

/** 曲の頭と終わりの無音を落とし、音量をそろえる（RMSを target に）。 */
export function prepareMusic([left, right], target = 0.1) {
  const loud = (i) => Math.abs(left[i]) > 0.01 || Math.abs(right[i]) > 0.01;
  let start = 0;
  while (start < left.length && !loud(start)) start++;
  let end = left.length;
  while (end > start && !loud(end - 1)) end--;
  const l = left.slice(Math.max(0, start - RATE * 0.02), end);
  const r = right.slice(Math.max(0, start - RATE * 0.02), end);
  const gain = target / Math.max(1e-6, rms([l, r]));
  for (let i = 0; i < l.length; i++) { l[i] *= gain; r[i] *= gain; }
  return [l, r];
}

/** 曲を seconds 秒に切り、最後を fade 秒でフェードアウトする。 */
export function cut([left, right], seconds, fade = 1) {
  const n = Math.min(left.length, Math.floor(seconds * RATE));
  const l = left.slice(0, n);
  const r = right.slice(0, n);
  const f = Math.floor(fade * RATE);
  for (let i = 0; i < f && i < n; i++) {
    const g = i / f;
    l[n - 1 - i] *= g;
    r[n - 1 - i] *= g;
  }
  return [l, r];
}

/** 曲を length 秒ぶん、つなぎ目を crossfade 秒で重ねながら繰り返す。 */
export function loop([left, right], length, crossfade = 2) {
  const n = Math.floor(length * RATE);
  const l = new Float32Array(n);
  const r = new Float32Array(n);
  const x = Math.min(Math.floor(crossfade * RATE), Math.floor(left.length / 3));
  const stride = left.length - x;
  for (let at = 0; at < n; at += stride) {
    for (let i = 0; i < left.length && at + i < n; i++) {
      let g = 1;
      if (at > 0 && i < x) g = i / x;
      if (i >= left.length - x && at + stride < n) g *= (left.length - i) / x;
      l[at + i] += left[i] * g;
      r[at + i] += right[i] * g;
    }
  }
  return [l, r];
}

/**
 * 1本にミックスする。
 * - voices: [{ at, pcm }] 声と効果音（モノラル、左右に同じ量）
 * - music: [{ at, audio: [左, 右], gain, fadeIn, fadeOut, duck }] BGMとジングル。
 *   duck に数を渡した曲は、声のある間だけその倍率に下げる（0.4 でおよそ -8dB）。
 * 最後に全体の音量をそろえる（loudness は音のある部分のRMS。0.125 でおよそ -16 LUFS）。
 */
export function mix({ duration, voices, music, loudness = 0.125 }) {
  const n = Math.ceil(duration * RATE);
  const left = new Float32Array(n);
  const right = new Float32Array(n);

  // 声のある区間から、なめらかに動く下げ幅を作る（10ms単位）。
  const BLOCK = RATE / 100;
  const blocks = Math.ceil(n / BLOCK);
  const talking = new Float32Array(blocks);
  for (const { at, pcm } of voices) {
    const from = Math.floor((at * RATE) / BLOCK);
    const to = Math.ceil(((at * RATE) + pcm.length) / BLOCK);
    for (let b = Math.max(0, from - 15); b < Math.min(blocks, to + 30); b++) talking[b] = 1;
  }
  const talk = new Float32Array(blocks); // 0: 声なし〜1: 声あり
  let level = 0;
  for (let b = 0; b < blocks; b++) {
    const want = talking[b];
    level += (want - level) * (want > level ? 0.25 : 0.04);
    talk[b] = level;
  }

  for (const cue of music) {
    const [l, r] = cue.audio;
    const from = Math.floor(cue.at * RATE);
    const fadeIn = Math.max(1, Math.floor((cue.fadeIn ?? 0) * RATE));
    const fadeOut = Math.max(1, Math.floor((cue.fadeOut ?? 0) * RATE));
    for (let i = 0; i < l.length; i++) {
      const at = from + i;
      if (at < 0 || at >= n) continue;
      let g = cue.gain ?? 1;
      if (i < fadeIn) g *= i / fadeIn;
      if (l.length - i < fadeOut) g *= (l.length - i) / fadeOut;
      if (cue.duck) g *= 1 - (1 - cue.duck) * talk[Math.floor(at / BLOCK)];
      left[at] += l[i] * g;
      right[at] += r[i] * g;
    }
  }
  for (const { at, pcm, gain = 1 } of voices) {
    addInto(left, pcm, at, gain);
    addInto(right, pcm, at, gain);
  }

  // 音のある部分（10msごとのRMSが -45dB を超える部分）の平均が loudness になるよう音量をそろえ、
  // はみ出したピークだけをやわらかく抑える。遅延は出ない。
  let sum = 0;
  let count = 0;
  for (let b = 0; b < blocks; b++) {
    let s = 0;
    const from = b * BLOCK;
    const to = Math.min(n, from + BLOCK);
    for (let i = from; i < to; i++) s += left[i] * left[i] + right[i] * right[i];
    const blockRms = Math.sqrt(s / Math.max(1, (to - from) * 2));
    if (blockRms > 0.0056) { sum += blockRms * blockRms; count++; }
  }
  const gain = count ? loudness / Math.sqrt(sum / count) : 1;
  const KNEE = 0.6;
  const ROOM = 0.15;
  const limit = (v) => {
    const a = Math.abs(v * gain);
    return a <= KNEE ? v * gain : Math.sign(v) * (KNEE + ROOM * Math.tanh((a - KNEE) / ROOM));
  };
  for (let i = 0; i < n; i++) { left[i] = limit(left[i]); right[i] = limit(right[i]); }
  return [left, right];
}
