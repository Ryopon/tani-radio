// muiの効果音の試聴ページを作る。
// tools/audio.mjs の MUI_SOUNDS を全部 WAV にして、local/mui-sounds/ に音声と index.html を書き出す。
// つつかれたときの音（src/engine/poke-sound.ts）はブラウザで合成するので、ページのボタンから鳴らす。
//
// 使い方: node tools/mui-sounds.mjs のあと、npm run dev で開発サーバーを起動し、
// http://localhost:5173/local/mui-sounds/index.html を開く。
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MUI_SOUNDS, encodeWav } from './audio.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'local', 'mui-sounds');

// 名前、説明、自動で選ばれる条件（tools/audio.mjs の autoMuiSound と同じ内容）。
const LABELS = {
  yes: ['肯定・ふつう', '上の条件に当たらないとき全部（笑い、無表情、note、exclaim など）'],
  surprise: ['驚き', '表情 surprise、記号 question'],
  question: ['疑問「ん？」', 'sound で指定したときだけ'],
  heart: ['ハート', '記号 heart'],
  down: ['ジト目・落ち込み・虚無', '表情 jito・void、記号 gloom'],
  cry: ['泣き', '表情 cry'],
  laugh: ['笑い「きゅきゅきゅっ」', 'sound で指定したときだけ'],
  exclaim: ['「！」', 'sound で指定したときだけ'],
  idea: ['ひらめき「ぴこーん」', '記号 idea'],
  sparkle: ['キラキラ', '記号 sparkle'],
  note: ['ごきげん「ふんふ〜ん」', 'sound で指定したときだけ'],
  sweat: ['汗「あせあせ」', '記号 sweat'],
};

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const rows = [];
for (const [name, make] of Object.entries(MUI_SOUNDS)) {
  const pcm = make().map((v) => v * 0.5); // サンプル回と同じ音量
  writeFileSync(join(OUT, `${name}.wav`), encodeWav([pcm, pcm]));
  const [label, when] = LABELS[name] ?? [name, ''];
  rows.push(`<tr><td><code>${name}</code></td><td>${label}</td><td>${when}</td><td><button data-src="${name}.wav">▶</button></td></tr>`);
}

writeFileSync(join(OUT, 'index.html'), `<!doctype html>
<html lang="ja">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>muiの効果音</title>
<style>
  body { font-family: system-ui, sans-serif; margin: 24px 16px; max-width: 760px; color: #222; background: #fafafa; }
  table { border-collapse: collapse; width: 100%; }
  td, th { border-bottom: 1px solid #ddd; padding: 8px 6px; text-align: left; vertical-align: middle; }
  th { font-size: 13px; color: #666; font-weight: 600; }
  td:nth-child(3) { font-size: 13px; color: #666; }
  button { font-size: 16px; padding: 4px 14px; cursor: pointer; }
</style>
<h1>muiの効果音</h1>
<p>台本のセリフに <code>sound</code> を書くとその音が、書かなければ表情と記号から選んだ音が鳴る。</p>
<table>
<tr><th>名前</th><th>音</th><th>自動で選ばれる条件</th><th></th></tr>
${rows.join('\n')}
</table>
<h2>つつかれたとき</h2>
<p>muiは下の3種類から、前回と違うものを選んで鳴らす。</p>
<p id="poke"></p>
<script type="module">
  import { POKE_SOUNDS, playPoke } from '/src/engine/poke-sound.ts';
  let ctx;
  const audio = new Audio();
  for (const button of document.querySelectorAll('button[data-src]')) {
    button.onclick = () => { audio.src = button.dataset.src; void audio.play(); };
  }
  const poke = document.getElementById('poke');
  const add = (label, who, variant) => {
    const button = document.createElement('button');
    button.textContent = label;
    button.onclick = () => { ctx ??= new AudioContext(); playPoke(ctx, who, variant); };
    poke.append(button, ' ');
  };
  ['きゅっ', 'ぷにっ', 'きゅるっ'].slice(0, POKE_SOUNDS.mui.length).forEach((label, i) => add(label, 'mui', i));
  add('ランダム', 'mui');
  add('ryopon', 'ryopon', 0);
</script>
</html>
`);
console.log(`muiの効果音 ${rows.length}種類を書き出しました: ${OUT}`);
