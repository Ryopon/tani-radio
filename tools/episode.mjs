// 台本（docs/script-format.md）から、エンジンが再生する1回分（episode.json と音声）を組み立てる。
// 生成ツール（tools/make-episode.mjs）とサンプル回（tools/make-sample.mjs）の両方がこれを使う。
// 音声の部品は tools/audio.mjs。ここでは時刻の割り当て、表情・ポーズ・記号のトラック、BGM の音量、クレジットを決める。
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  RATE, VOICE_CREDIT, beepSpeech, decodeFile, encodeMp3, encodeWav, hasFfmpeg, mix, muiSound, placeholderMusic, playLoop, speak,
  voiceUnavailableReason,
} from './audio.mjs';
import { CORNER_TITLES, LINE_GAP, SENTENCE_GAP, cleanUrl, splitSentences } from './script.mjs';

const ROOT = join(import.meta.dirname, '..');

const GAP = LINE_GAP; // セリフ間の間（VOICEVOXの音声には前後に0.1秒ずつ無音がある）

/**
 * セリフを文ごとに読み上げ、文と文のあいだに SENTENCE_GAP の無音を挟んでつなぐ（話す速さは変えずに、文の区切りに余白を持たせる）。
 * どれか1文でも読み上げられなければ null。
 */
async function speakLine(text) {
  const parts = [];
  for (const sentence of splitSentences(text)) {
    const speech = await speak(sentence);
    if (!speech) return null;
    parts.push(speech);
  }
  if (parts.length === 1) return parts[0];
  const gap = Math.round(SENTENCE_GAP * RATE);
  const pcm = new Float32Array(parts.reduce((n, p) => n + p.pcm.length, 0) + gap * (parts.length - 1));
  const mouth = [];
  let at = 0;
  for (const part of parts) {
    pcm.set(part.pcm, at);
    for (const seg of part.mouth) mouth.push({ ...seg, start: seg.start + at / RATE, end: seg.end + at / RATE });
    at += part.pcm.length + gap;
  }
  return { pcm, mouth };
}
const MUI_LINE = 1.1; // mui の心の声1つぶんの長さ
const INTRO = 4.5; // 最初のセリフまで、曲だけが流れる時間
const OUTRO = 7; // 最後のセリフのあと、曲を流す時間
const BUMPER = 2; // コーナーの頭で、セリフの前に曲だけを聞かせる時間
const XFADE = 1.2; // 章が変わるとき、BGMの音量を移す時間
const EMOTE_LENGTH = 1.6; // 記号を出す長さ
const HOLD = 6; // 表情とポーズを、セリフの終わりから保つ最長の秒数

/** 番組の頭から終わりまで、1曲（tools/make-bgm.mjs の CUES の名前）を途切れさせずに流し続ける（tasks/03）。 */
export const BGM = 'morning1';
const OPENING = new Set(['op', 'ed']); // 話していないときは大きめに流す章
// 声の下では、どちらも声よりおよそ21dB小さくなる（2026-11-14、うるさいので半分に下げた）。
const BED_GAIN = { theme: 0.55, corner: 0.225 };
const BED_DUCK = { theme: 0.15, corner: 0.4 };

const round = (n) => Math.round(n * 1000) / 1000;

function loadMusic(name) {
  const file = join(ROOT, 'local', 'bgm', `${name}.loop.flac`);
  const info = join(ROOT, 'local', 'bgm', `${name}.loop.json`);
  if (!hasFfmpeg() || !existsSync(file) || !existsSync(info)) return null;
  return { audio: decodeFile(file), ...JSON.parse(readFileSync(info, 'utf8')) };
}

/**
 * 台本から1回分を作り、outDir に episode.json と音声を書く。台本チェック（checkScript）を通したものを渡すこと。
 *
 * options:
 * - outDir: 書き出すフォルダ（呼ぶ側が用意した一時フォルダ）
 * - characters / emotes: episode.json に書く素材のURL（{ ryopon, mui } と記号のフォルダ）
 * - number: 回の番号（省くと書かない）
 * - engine: この回を再生するエンジンの URL（/engine/<ハッシュ>/。tools/engine.mjs）。省くと書かない（見本の回は作業中のエンジンで再生する）
 * - background: WebGL が使えないときの静止画（回のフォルダからの相対パス）。省くと書かない
 * - allowPlaceholder: VOICEVOX（とキャッシュ）や BGM の曲が無いとき、電子音や合成の仮の曲で代用するか。
 *   既定は false で、代用が要るなら何も書かずに例外で止める（無人の生成で壊れた音声を公開しないため）。
 * - stems: 指定すると、声（ryopon と mui）と BGM を別々に WAV で書き出す（ラジオ音質の聴き比べ用。tasks/20）
 * - log: 進み具合を出す関数
 *
 * 返り値は { episode, audioFile, notes }。
 */
export async function buildEpisode(script, options) {
  const { outDir, characters, emotes, allowPlaceholder = false, log = () => {} } = options;
  const tracks = { subtitle: [], ryoponMouth: [], ryoponFace: [], ryoponPose: [], muiFace: [], muiPose: [], emote: [], scene: [], card: [], prop: [], custom: [] };
  const chapters = [];
  const sources = [];
  const lines = []; // { who, start, end, face, pose }
  const voices = []; // { at, pcm, gain }
  const beds = []; // { chapter, start, end } 章ごとのBGMの音量の区間
  const used = { voicevox: 0, beep: 0 };
  let openCard = null;
  let t = INTRO;

  const addSource = (src) => {
    const url = cleanUrl(src.url);
    if (url && !sources.some((s) => s.url === url)) sources.push({ title: src.title, name: src.name, url });
  };

  async function say(line, where) {
    if (line.pause !== undefined) {
      t += line.pause;
      return;
    }
    const start = t;
    if (line.who === 'ryopon') {
      let speech;
      try {
        speech = await speakLine(line.read ?? line.text);
      } catch (error) {
        throw new Error(`${where}: ryopon の読み上げに失敗しました（${error.name === 'TimeoutError' ? 'VOICEVOX が60秒応答しません' : error.message}）`, { cause: error });
      }
      if (speech) used.voicevox++;
      else if (allowPlaceholder) {
        speech = beepSpeech(line.text);
        used.beep++;
      } else {
        throw new Error(`${where}: ryopon のセリフを読み上げられません。${voiceUnavailableReason()}（tasks/17 の「VOICEVOXエンジン」の手順で起動してください）`);
      }
      voices.push({ at: start, pcm: speech.pcm, who: 'ryopon' });
      for (const seg of speech.mouth) tracks.ryoponMouth.push({ start: round(start + seg.start), end: round(start + seg.end), shape: seg.shape });
      t += speech.pcm.length / RATE;
    } else {
      voices.push({ at: start + 0.05, pcm: muiSound(line), gain: 0.5, who: 'mui' });
      t += MUI_LINE;
    }
    tracks.subtitle.push({ start: round(start), end: round(t), who: line.who, text: line.text });
    lines.push({ who: line.who, start, end: t, face: line.face, pose: line.pose });
    if (line.emote) {
      // 同じ人の前の記号がまだ出ていれば、ここで打ち切る（短いセリフが続くと重なるため）。
      const previous = tracks.emote.findLast((seg) => seg.who === line.who);
      if (previous && previous.end > start) previous.end = round(start);
      tracks.emote.push({ start: round(start), end: round(start + EMOTE_LENGTH), who: line.who, symbol: line.emote });
    }
    t += GAP;
  }

  const closeCard = () => {
    if (openCard) openCard.end = round(t - GAP);
    openCard = null;
  };

  for (const [c, corner] of script.corners.entries()) {
    closeCard();
    const first = chapters.length === 0;
    const chapterStart = first ? 0 : t;
    if (!first) {
      // 同じ曲のまま、前の章の音量から次の章の音量へ XFADE 秒かけて移し、セリフの前に少し曲だけを聞かせる。
      beds[beds.length - 1].end = t + XFADE / 2;
      t += BUMPER;
    }
    chapters.push({ id: corner.id, title: corner.title ?? CORNER_TITLES[corner.id], start: round(chapterStart) });
    beds.push({ chapter: corner.id, start: first ? 0 : chapterStart - XFADE / 2, end: 0 });
    log(`  ${corner.id}`);

    for (const [i, line] of (corner.lines ?? []).entries()) await say(line, `corners[${c}].lines[${i}]`);
    for (const [n, topic] of (corner.topics ?? []).entries()) {
      closeCard();
      const chapter = chapters[chapters.length - 1];
      (chapter.items ??= []).push({ title: topic.title, start: round(t) });
      const url = topic.source && cleanUrl(topic.source.url);
      if (topic.card || topic.source) {
        openCard = {
          start: round(t),
          end: 0,
          kind: corner.id === 'otayori' ? 'letter' : corner.id === 'trivia' ? 'trivia' : 'news',
          title: topic.card?.title ?? topic.title,
          body: topic.card?.body ?? '',
          image: topic.card?.image ?? null,
          ...(url ? { source: { name: topic.source.name, url } } : {}),
        };
        tracks.card.push(openCard);
      }
      if (topic.source) addSource(topic.source);
      const topicStart = t;
      for (const [i, line] of topic.lines.entries()) await say(line, `corners[${c}].topics[${n}].lines[${i}]`);
      // 小物も、その話題のあいだ出す。
      if (topic.prop) tracks.prop.push({ start: round(topicStart), end: round(t - GAP), ...topic.prop });
      // その回だけの仕掛けは、その話題のあいだ動かす。
      if (topic.custom) {
        const { module, images, interactive, rect } = topic.custom;
        tracks.custom.push({ start: round(topicStart), end: round(t - GAP), module: `custom/${module}`, ...(images?.length ? { images } : {}), ...(interactive ? { interactive } : {}), ...(rect ? { rect } : {}) });
      }
    }
    if (corner.id === 'trivia') for (const ref of corner.references ?? []) addSource(ref);
  }
  closeCard();
  const duration = round(t - GAP + OUTRO);
  beds[beds.length - 1].end = duration;

  tracks.scene.push({
    start: 0,
    end: duration,
    ...(options.background ? { background: options.background } : {}),
    procedural: script.scene ?? { kind: 'valley' },
  });

  // 表情とポーズは、同じ話者の次のセリフが始まるまで保つ（最長でセリフ終了の HOLD 秒後まで）。
  for (const who of ['ryopon', 'mui']) {
    const own = lines.filter((l) => l.who === who);
    own.forEach((line, i) => {
      const until = Math.min(own[i + 1]?.start ?? duration, line.end + HOLD);
      if (line.face) tracks[`${who}Face`].push({ start: round(line.start), end: round(until), face: line.face });
      if (line.pose) tracks[`${who}Pose`].push({ start: round(line.start), end: round(until), pose: line.pose });
    });
  }

  // ---------- BGM ----------
  // 曲はイントロから最後まで1本で鳴らし、章ごとに切り出して音量を変える。
  // OPとEDは話していないときに大きく、コーナーは小さく流す。どちらも声の間は下げる。
  // 隣の章の区間は同じ音を XFADE 秒重ねて切り替えるので、曲は途切れず音量だけが移る。
  let music = loadMusic(BGM);
  if (!music) {
    const why = hasFfmpeg()
      ? `local/bgm/${BGM}.loop.flac と ${BGM}.loop.json が見つかりません（tools/make-bgm.mjs と tools/bgm-loop.mjs で作る。tasks/03）`
      : 'ffmpeg が見つからないので BGM を読めません';
    if (!allowPlaceholder) throw new Error(`BGM: ${why}`);
    const audio = placeholderMusic(12, [220.0, 277.2, 329.6, 277.2]);
    music = { audio, loopStart: 0, loopEnd: audio[0].length / RATE, placeholder: true };
  }
  const [bgmLeft, bgmRight] = playLoop(music, duration, true);
  const cues = beds.map((bed, i) => {
    const role = OPENING.has(bed.chapter) ? 'theme' : 'corner';
    const from = Math.max(0, Math.round(bed.start * RATE));
    const to = Math.min(bgmLeft.length, Math.round(bed.end * RATE));
    const last = i === beds.length - 1;
    return { at: from / RATE, audio: [bgmLeft.slice(from, to), bgmRight.slice(from, to)], gain: BED_GAIN[role], fadeIn: i === 0 ? 0 : XFADE, fadeOut: last ? 3 : XFADE, duck: BED_DUCK[role] };
  });

  mkdirSync(outDir, { recursive: true });
  const audio = mix({ duration, voices, music: cues });
  let audioFile;
  if (hasFfmpeg()) {
    audioFile = 'audio.mp3';
    // 画面を通さずに MP3 だけを聞く人にも、AI 生成であることと声のクレジットが届くように、タグに入れる（tasks/13）。
    encodeMp3(audio, join(outDir, audioFile), '128k', {
      title: script.title,
      artist: 'わくてく たにらじお！',
      album: `わくてく たにらじお！ ${script.date}`,
      date: script.date.slice(0, 4),
      // 文は src/site/notices.ts の SHORT_NOTICE と同じ。
      comment: `番組の台本と声は、AIと合成音声で作っています。内容が正しいとは限りません。声: ${VOICE_CREDIT}${used.beep ? '（一部が仮の音）' : ''}`,
    });
  } else if (allowPlaceholder) {
    audioFile = 'audio.wav';
    writeFileSync(join(outDir, audioFile), encodeWav(audio));
  } else {
    throw new Error('ffmpeg が見つからないので MP3 を書き出せません（環境変数 FFMPEG で場所を指定できます）');
  }
  if (options.stems) writeStems(options.stems, { duration, voices, cues, gain: audio.gain });

  const credits = [];
  if (used.voicevox) credits.push(`声: ${VOICE_CREDIT}`);
  if (!music.placeholder) credits.push('BGM: YuE2 で生成');
  if (allowPlaceholder && (used.beep || music.placeholder)) credits.push('仮の音は tools/audio.mjs で合成');

  const episode = {
    schema: 1,
    ...(options.engine ? { engine: options.engine } : {}),
    date: script.date,
    ...(options.number ? { number: options.number } : {}),
    title: script.title,
    duration,
    audio: audioFile,
    characters,
    emotes,
    chapters,
    tracks,
    sources,
    credits,
  };
  if (!tracks.custom.length) delete tracks.custom;
  if (!tracks.prop.length) delete tracks.prop;
  writeFileSync(join(outDir, 'episode.json'), JSON.stringify(episode, null, 1));
  const notes = [
    `声: VOICEVOX ${used.voicevox}行${used.beep ? `、電子音 ${used.beep}行（${voiceUnavailableReason()}）` : ''}`,
    `BGM: ${BGM}${music.placeholder ? '（見つからないので合成の仮の曲）' : ''}`,
  ];
  return { episode, audioFile, notes };
}

/** 声と BGM を、同じ音量の調整で別々に書き出す。足し合わせると、ほぼ本番のミックスになる。 */
function writeStems(dir, { duration, voices, cues, gain }) {
  mkdirSync(dir, { recursive: true });
  // 本番のミックスと同じ倍率で、声だけ、BGMだけを書く。
  const voiceOnly = mix({ duration, voices, music: cues, include: 'voice', fixedGain: gain });
  const musicOnly = mix({ duration, voices, music: cues, include: 'music', fixedGain: gain });
  writeFileSync(join(dir, 'voice.wav'), encodeWav(voiceOnly));
  writeFileSync(join(dir, 'music.wav'), encodeWav(musicOnly));
}
