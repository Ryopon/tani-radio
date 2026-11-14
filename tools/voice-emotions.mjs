// 表情ごとの読み方を、スタイルを変えずに調整値だけで作り分ける試作。
// tools/voice.config.json の ryopon の設定を基本にし、表情ごとに差分を足した候補を作る。
// 起動中の VOICEVOX エンジンを使い、local/voice-samples/emotions/ に音声と聴き比べページを書き出す。
//
// 使い方: node tools/voice-emotions.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ENGINE = process.env.VOICEVOX_URL ?? 'http://127.0.0.1:50021';
const OUT = join(ROOT, 'local', 'voice-samples', 'emotions');
const voice = JSON.parse(readFileSync(join(ROOT, 'tools', 'voice.config.json'), 'utf8')).ryopon;

// ryopon の表情（無表情は基本の設定そのもの）と、試す文。
// 候補の値は基本の設定への差分。endRise は最後の句の高さを上げる量（語尾上げ）。
const FACES = [
  {
    face: '笑い',
    text: 'それはいいですね。わたしも、ちょっとやってみたくなりました。',
    candidates: [
      { label: '控えめ', diff: { pitchScale: 0.02, intonationScale: 0.2 } },
      { label: '強め', diff: { pitchScale: 0.03, intonationScale: 0.35, speedScale: 0.03 } },
    ],
  },
  {
    face: '驚き',
    text: 'えっ、本当ですか。そんなことまでできるんですね。',
    candidates: [
      { label: '控えめ', diff: { pitchScale: 0.03, intonationScale: 0.3 } },
      { label: '強め', diff: { pitchScale: 0.05, intonationScale: 0.5, speedScale: 0.05 } },
      { label: '語尾上げ', diff: { pitchScale: 0.02, intonationScale: 0.3 }, endRise: 0.12 },
    ],
  },
  {
    face: '泣き',
    text: 'それは、ちょっと寂しいですね。わたしも少し、しんみりしてしまいました。',
    candidates: [
      { label: '控えめ', diff: { pitchScale: -0.03, intonationScale: -0.15, speedScale: -0.1 } },
      { label: '強め', diff: { pitchScale: -0.05, intonationScale: -0.25, speedScale: -0.15, pauseLengthScale: 0.2 } },
    ],
  },
  {
    face: '虚無',
    text: 'なるほど。そういうことも、ありますよね。',
    candidates: [
      { label: '控えめ', diff: { pitchScale: -0.04, intonationScale: -0.4 } },
      { label: '強め', diff: { pitchScale: -0.06, intonationScale: -0.6, speedScale: -0.1, pauseLengthScale: 0.3 } },
    ],
  },
];

const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const round = (n) => Math.round(n * 1000) / 1000;

async function request(path, init) {
  const response = await fetch(`${ENGINE}${path}`, init);
  if (!response.ok) throw new Error(`${path} が失敗しました（${response.status}）`);
  return response;
}

let speakers;
try {
  speakers = await (await request('/speakers')).json();
} catch (error) {
  console.error(`VOICEVOX エンジンに接続できません（${ENGINE}）。エンジンを起動してから実行してください。`);
  console.error(String(error));
  process.exit(1);
}
const speaker = speakers.find((s) => s.name === voice.speaker);
const style = speaker?.styles.find((s) => s.name === voice.style);
if (!style) {
  console.error(`見つからない声: ${voice.speaker}（${voice.style}）`);
  process.exit(1);
}
mkdirSync(OUT, { recursive: true });

/** 基本の設定に差分を足した値。 */
const apply = (diff = {}) => {
  const params = { ...voice.params };
  for (const [key, value] of Object.entries(diff)) params[key] = round((params[key] ?? 1) + value);
  return params;
};

const describe = (params) =>
  `話速 ${params.speedScale}／高さ ${params.pitchScale}／抑揚 ${params.intonationScale}／間 ${params.pauseLengthScale}`;

let counter = 0;
async function synth(text, params, endRise = 0) {
  const query = await (await request(`/audio_query?speaker=${style.id}&text=${encodeURIComponent(text)}`, { method: 'POST' })).json();
  Object.assign(query, params);
  if (endRise) {
    // 文末の句の各モーラの高さを上げる。無声のモーラ（高さ 0）は触らない。
    const last = query.accent_phrases[query.accent_phrases.length - 1];
    last.moras.forEach((mora, i) => {
      if (mora.pitch > 0) mora.pitch += endRise * ((i + 1) / last.moras.length);
    });
  }
  const wav = Buffer.from(
    await (
      await request(`/synthesis?speaker=${style.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(query),
      })
    ).arrayBuffer(),
  );
  const file = `e${String(++counter).padStart(3, '0')}.wav`;
  writeFileSync(join(OUT, file), wav);
  return { file, seconds: wav.readUInt32LE(40) / wav.readUInt32LE(28) };
}

const rows = [];
for (const face of FACES) {
  const cells = [{ label: '基本（無表情）', detail: describe(voice.params), ...(await synth(face.text, voice.params)) }];
  for (const candidate of face.candidates) {
    const params = apply(candidate.diff);
    const detail = describe(params) + (candidate.endRise ? `／語尾 +${candidate.endRise}` : '');
    cells.push({ label: candidate.label, detail, ...(await synth(face.text, params, candidate.endRise)) });
  }
  rows.push({ face: face.face, text: face.text, cells });
  console.log(`生成しました: ${face.face}（${cells.length}パターン）`);
}

const html = `<!doctype html>
<html lang="ja">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ryopon 表情ごとの読み方</title>
<style>
  body { margin: 24px auto; max-width: 1080px; padding: 0 16px; font-family: system-ui, sans-serif; line-height: 1.6; color: #1f1b16; background: #f7f4ee; }
  h1 { font-size: 20px; font-weight: 500; }
  h2 { margin-top: 32px; font-size: 16px; font-weight: 500; }
  p { font-size: 14px; color: #5e554a; }
  .cells { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 12px; }
  .cell { padding: 12px; background: #fdfbf7; border-radius: 12px; font-size: 14px; }
  .cell small { display: block; margin-top: 4px; color: #7b7266; font-size: 12px; }
  audio { width: 100%; height: 36px; margin-top: 8px; }
</style>
<h1>ryopon 表情ごとの読み方</h1>
<p>スタイルは ${escapeHtml(voice.style)} のまま、話速・高さ・抑揚・間だけで表情を作り分けた候補です。基本の設定は ${escapeHtml(describe(voice.params))}。</p>
${rows
  .map(
    (row) => `<section>
<h2>${escapeHtml(row.face)}</h2>
<p>${escapeHtml(row.text)}</p>
<div class="cells">${row.cells
      .map((cell) => `<div class="cell">${escapeHtml(cell.label)}<small>${escapeHtml(cell.detail)}・${cell.seconds.toFixed(1)}秒</small><audio controls preload="none" src="${cell.file}"></audio></div>`)
      .join('')}</div>
</section>`,
  )
  .join('\n')}
<p>音声は VOICEVOX:${escapeHtml(voice.speaker)} で生成しました。利用には声の利用規約が適用されます。</p>
</html>
`;
writeFileSync(join(OUT, 'index.html'), html);
console.log(`聴き比べページ: ${join(OUT, 'index.html')}`);
