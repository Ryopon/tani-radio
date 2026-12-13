// ミニゲームの BGM を、生成済みの曲（local/bgm/<名前>.loop.flac）から game/audio/ に写す。
// 曲は tools/make-bgm.mjs の game1 / game2 などで ComfyUI の YuE2 に作らせ、tools/bgm-loop.mjs でループにしたもの。
//
// 書き出すもの:
//   game/audio/bgm.ogg   曲の頭からループの終わりまで（Ogg Vorbis）。ゲームは終わりまで来たら loopStart へ戻る
//   game/audio/bgm.json  { loopStart, loopEnd, bpm, source }（秒）
//
// 使い方: node tools/game-bgm.mjs <名前>（例: game1）
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BGM = join(ROOT, 'local', 'bgm');
const OUT = join(ROOT, 'game', 'audio');
const FFMPEG = process.env.FFMPEG ?? 'ffmpeg';

const name = process.argv[2];
if (!name) {
  console.error('使い方: node tools/game-bgm.mjs <名前>（例: game1）');
  process.exit(1);
}
const src = join(BGM, `${name}.loop.flac`);
const info = join(BGM, `${name}.loop.json`);
if (!existsSync(src) || !existsSync(info)) {
  console.error(`ループ済みの曲がありません: local/bgm/${name}.loop.flac（先に node tools/make-bgm.mjs ${name}）`);
  process.exit(1);
}
const loop = JSON.parse(readFileSync(info, 'utf8'));
// Web で軽くなるよう 44.1kHz・品質4（およそ128kbps）にする
execFileSync(FFMPEG, ['-y', '-loglevel', 'error', '-i', src, '-ar', '44100', '-c:a', 'libvorbis', '-q:a', '4', join(OUT, 'bgm.ogg')]);
writeFileSync(join(OUT, 'bgm.json'), JSON.stringify({ loopStart: loop.loopStart, loopEnd: loop.loopEnd, bpm: loop.bpm, source: name }, null, 1) + '\n');
console.log(`game/audio/bgm.ogg に写しました（${name}、ループ ${loop.loopStart.toFixed(2)}〜${loop.loopEnd.toFixed(2)}秒、${loop.bpm} BPM）`);
