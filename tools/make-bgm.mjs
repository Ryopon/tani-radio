// 番組のBGMを、起動中の ComfyUI の YuE2 で生成する。
// 下の CUES の曲ごとに1本ずつ作り、local/bgm/<名前>.flac に書き出す。
// 書き出したあと、tools/bgm-loop.mjs でループにし、試聴ページ local/bgm/index.html を作り直す。
// サンプル回（tools/make-sample.mjs）は、ここにある曲を使ってミックスする。
// 生成物はリポジトリに入れない（tasks/03-bgm.md）。
//
// 使い方: node tools/make-bgm.mjs [--force] [曲の名前 ...]
//   名前を省くと、まだ無い曲だけを作る。--force を付けると、あっても作り直す。
//   --seed <数> で種を変えられる（既定は曲ごとに固定）。
//   ComfyUI の場所は環境変数 COMFYUI_URL で変えられる（既定は http://127.0.0.1:8188）。
//   チェックポイント名は環境変数 YUE2_CKPT で変えられる（既定は yue2_3b_int8_convrot.safetensors）。
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const COMFY = process.env.COMFYUI_URL ?? 'http://127.0.0.1:8188';
const CKPT = process.env.YUE2_CKPT ?? 'yue2_3b_int8_convrot.safetensors';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'local', 'bgm');

// 曲の一覧。style は YuE2 のタグ（英語のカンマ区切り）。歌は入れないので、歌詞は区切りだけにする。
// 実在の歌手や既存曲に似せる指定はしない（tasks/03-bgm.md）。
export const CUES = {
  theme: {
    label: 'テーマ曲（OPとED）',
    style: 'instrumental, no vocals, bright morning radio theme, acoustic guitar, glockenspiel, ukulele, light percussion, cheerful, warm, major key, 110 bpm',
    seconds: 40,
    seed: 11,
  },
  news: {
    label: 'ニュースの下に流す曲',
    style: 'instrumental, no vocals, calm lo-fi background music, soft electric piano, mellow bass, gentle brushed drums, relaxed, unobtrusive, 85 bpm',
    seconds: 60,
    seed: 21,
  },
  trivia: {
    label: '雑学コーナーの下に流す曲',
    style: 'instrumental, no vocals, playful curious background music, pizzicato strings, marimba, light woodwinds, whimsical, soft, 100 bpm',
    seconds: 60,
    seed: 31,
  },
  morning1: {
    label: '朝のlo-fi その1（エレピ）',
    style: 'instrumental, no vocals, morning lo-fi hip hop, warm rhodes electric piano, soft vinyl crackle, mellow boom bap drums, deep soft bass, chill, cozy, steady groove, 80 bpm',
    seconds: 60,
    seed: 51,
  },
  morning2: {
    label: '朝のlo-fi その2（ギター）',
    style: 'instrumental, no vocals, sunny morning lo-fi, clean jazzy electric guitar, soft keys, light shaker, laid-back drums, warm bass, gentle, relaxed, steady groove, 88 bpm',
    seconds: 60,
    seed: 61,
  },
  morning3: {
    label: '朝のlo-fi その3（ピアノ）',
    style: 'instrumental, no vocals, lo-fi chillhop for a morning radio show, muted piano chords, soft pads, gentle bells, dusty drums, smooth bass, calm, bright, steady groove, 76 bpm',
    seconds: 60,
    seed: 71,
  },
  // ミニゲーム「どぱがき！ヤバイバー」のプレイ中の曲（夜の森の遺跡、ドット絵、次々に影を倒す）。2案作って聞き比べる
  game1: {
    label: 'ゲーム：プレイ中 その1（レトロ）',
    style: 'instrumental, no vocals, energetic retro video game music, chiptune square wave lead, fast arpeggios, driving drums, pulsing bass, night adventure, heroic, minor key, 140 bpm',
    seconds: 60,
    seed: 81,
  },
  game2: {
    label: 'ゲーム：プレイ中 その2（ファンタジー）',
    style: 'instrumental, no vocals, upbeat fantasy action game music, bright synth brass, plucky arpeggiated synths, punchy drums, mysterious forest ruins at night, hopeful, exciting, steady groove, 132 bpm',
    seconds: 60,
    seed: 91,
  },
  // 携帯ゲーム機（32ビット世代）くらいの音: 矩形波と三角波に、少しだけサンプルの太鼓とストリングス
  game3: {
    label: 'ゲーム：プレイ中 その3（携帯機の冒険）',
    style: 'instrumental, no vocals, 32-bit handheld console era video game music, chiptune with sampled instruments, pulse wave melody, soft triangle bass, sampled drum kit, light string pads, upbeat adventure, catchy hook, major key, 150 bpm',
    seconds: 60,
    seed: 101,
  },
  game4: {
    label: 'ゲーム：プレイ中 その4（携帯機の夜のダンジョン）',
    style: 'instrumental, no vocals, 32-bit handheld console era video game music, dungeon battle theme, square wave lead, fast arpeggios, sampled orchestra hits, slap bass, tight drums, tense but fun, minor key, 145 bpm',
    seconds: 60,
    seed: 111,
  },
  // 反抗・レジスタンスの雰囲気。ギターが前に出る、明るすぎない短調の疾走曲（既存のゲーム曲の名前は書かず、特徴だけで指定する）
  game5: {
    label: 'ゲーム：プレイ中 その5（レジスタンス・ギター）',
    style: 'instrumental, no vocals, handheld action game soundtrack, driving rock with chiptune synths, overdriven electric guitar riffs, palm muted chugs, pulse wave counter melody, punchy drums, melancholic, determined, rebellion, resistance, minor key, 120 bpm',
    seconds: 60,
    seed: 121,
  },
  game6: {
    label: 'ゲーム：プレイ中 その6（レジスタンス・シンセ）',
    style: 'instrumental, no vocals, handheld action game soundtrack, dark synth rock, distorted guitar lead melody, fast synth arpeggios, steady rock drums, bass guitar, lonely hero fighting back, bittersweet, tense, minor key, 120 bpm',
    seconds: 60,
    seed: 131,
  },
};
const LYRICS = '[intro]\n\n[instrumental]\n\n[outro]\n';

function prompt(cue, seed, prefix) {
  return {
    ckpt: { class_type: 'CheckpointLoaderSimple', inputs: { ckpt_name: CKPT } },
    abc: {
      class_type: 'YuE2GenerateABC',
      inputs: {
        clip: ['ckpt', 1], style: cue.style, lyrics: LYRICS, seed, mode: 'full',
        max_abc_tokens: 8192, temperature: 0.7, top_p: 0.9, top_k: 30, repetition_penalty: 1.005, penalty_window: 100,
      },
    },
    music: {
      class_type: 'YuE2GenerateMusic',
      inputs: {
        clip: ['ckpt', 1], style: cue.style, lyrics: LYRICS, abc: ['abc', 0], seed, mode: 'full',
        max_duration: cue.seconds, temperature: 1.0, top_p: 0.95, top_k: 100, repetition_penalty: 1.2,
      },
    },
    latent: { class_type: 'EmptyYuE2LatentAudio', inputs: { seconds: ['music', 1], batch_size: 1 } },
    negative: { class_type: 'ConditioningZeroOut', inputs: { conditioning: ['music', 0] } },
    sampler: {
      class_type: 'KSampler',
      inputs: {
        model: ['ckpt', 0], positive: ['music', 0], negative: ['negative', 0], latent_image: ['latent', 0],
        seed, steps: 32, cfg: 1, sampler_name: 'dpm_2', scheduler: 'sgm_uniform', denoise: 1,
      },
    },
    decode: { class_type: 'VAEDecodeAudio', inputs: { samples: ['sampler', 0], vae: ['ckpt', 2] } },
    save: { class_type: 'SaveAudio', inputs: { audio: ['decode', 0], filename_prefix: prefix } },
  };
}

async function request(path, init) {
  const response = await fetch(`${COMFY}${path}`, init);
  if (!response.ok) throw new Error(`${path} が失敗しました（${response.status}）: ${await response.text()}`);
  return response;
}

async function generate(name, cue, seed) {
  const { prompt_id: id } = await (
    await request('/prompt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: prompt(cue, seed, `tani-radio/${name}`) }),
    })
  ).json();
  const started = Date.now();
  for (;;) {
    await new Promise((resolve) => setTimeout(resolve, 3000));
    // 生成中の ComfyUI は返事が遅れることがある。そのときは待って聞き直す
    let history;
    try {
      history = (await (await request(`/history/${id}`)).json())[id];
    } catch {
      continue;
    }
    if (!history) continue;
    if (history.status?.status_str === 'error') {
      const message = history.status.messages?.find(([kind]) => kind === 'execution_error')?.[1];
      throw new Error(`${name} の生成に失敗しました: ${message?.exception_message ?? '不明なエラー'}`);
    }
    const file = history.outputs?.save?.audio?.[0];
    if (!file) continue;
    const query = new URLSearchParams({ filename: file.filename, subfolder: file.subfolder, type: file.type });
    const data = Buffer.from(await (await request(`/view?${query}`)).arrayBuffer());
    writeFileSync(join(OUT, `${name}.flac`), data);
    return Math.round((Date.now() - started) / 1000);
  }
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const args = process.argv.slice(2);
  const force = args.includes('--force');
  const seedAt = args.indexOf('--seed');
  const seedOverride = seedAt >= 0 ? Number(args[seedAt + 1]) : null;
  const names = args.filter((a, i) => !a.startsWith('--') && (seedAt < 0 || i !== seedAt + 1));
  const unknown = names.filter((n) => !CUES[n]);
  if (unknown.length) {
    console.error(`知らない曲: ${unknown.join('、')}（${Object.keys(CUES).join('、')} から選ぶ）`);
    process.exit(1);
  }
  try {
    await request('/system_stats');
  } catch (error) {
    console.error(`ComfyUI に接続できません（${COMFY}）。ComfyUI を起動してから実行してください。`);
    console.error(String(error));
    process.exit(1);
  }
  mkdirSync(OUT, { recursive: true });
  const { makeLoop, writeIndex } = await import('./bgm-loop.mjs');
  for (const name of names.length ? names : Object.keys(CUES)) {
    if (!force && !names.length && existsSync(join(OUT, `${name}.flac`))) {
      console.log(`あるので飛ばします: ${name}`);
      continue;
    }
    const cue = CUES[name];
    console.log(`生成中: ${name}（${cue.label}、最長${cue.seconds}秒）`);
    const took = await generate(name, cue, seedOverride ?? cue.seed);
    console.log(`生成しました: local/bgm/${name}.flac（${took}秒かかった）`);
    const info = makeLoop(name);
    console.log(`  ループ: ${info.bpm} BPM、${info.beats}拍（${info.loopStart.toFixed(2)}〜${info.loopEnd.toFixed(2)}秒）、似かた ${info.score}、継ぎ目 ${info.seam}倍`);
  }
  writeIndex(Object.fromEntries(Object.entries(CUES).map(([k, v]) => [k, v.label])));
}
