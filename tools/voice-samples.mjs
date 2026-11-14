// 声の聴き比べ用サンプルを作る。
// 起動中の VOICEVOX エンジンに、番組の台本に近い同じ文を候補の声で読ませ、
// local/voice-samples/ に音声と聴き比べページ（index.html）を書き出す。
// 生成物は声ごとの利用規約に従うもので、リポジトリには入れない。
//
// 使い方: node tools/voice-samples.mjs [--tuned] [声の名前 ...]
//   名前を省くと、下の DEFAULT_VOICES を使う。
//   --tuned を付けると、tools/voice.config.json の ryopon の調整値（話速、高さなど）で読ませ、
//   local/voice-samples/tuned/ に書き出す。
//   エンジンの場所は環境変数 VOICEVOX_URL で変えられる（既定は http://127.0.0.1:50021）。
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ENGINE = process.env.VOICEVOX_URL ?? 'http://127.0.0.1:50021';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const TUNED = args.includes('--tuned');
const names = args.filter((a) => a !== '--tuned');
const PARAMS = TUNED ? JSON.parse(readFileSync(join(ROOT, 'tools', 'voice.config.json'), 'utf8')).ryopon.params : {};
const OUT = join(ROOT, 'local', 'voice-samples', ...(TUNED ? ['tuned'] : []));

const DEFAULT_VOICES = [
  'もち子さん', '冥鳴ひまり', '小夜/SAYO', 'ナースロボ＿タイプＴ', '後鬼',
  '九州そら', 'No.7', 'WhiteCUL', '春日部つむぎ',
  '玄野武宏', '剣崎雌雄', '雀松朱司', '青山龍星', '白上虎太郎',
  '栗田まろん',
];

// 番組の3つの場面。内容は聴き比べ用の例文。
const LINES = [
  { label: 'オープニング', text: 'おはようございます。谷ラジオ、今日の放送です。今日もゆっくりはじめていきましょう。' },
  { label: 'ニュース', text: '最初のニュースです。手のひらに乗る小さなロボットが、折り紙のように自分で形を変えて歩けるようになりました。' },
  { label: 'おたより', text: 'おたよりをいただきました。わたしも最近、朝の散歩をはじめたんです。むいちゃんも気になりますか？' },
];

const escapeHtml = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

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

const wanted = names.length > 0 ? names : DEFAULT_VOICES;
mkdirSync(OUT, { recursive: true });

const rows = [];
for (const name of wanted) {
  const speaker = speakers.find((s) => s.name === name);
  if (!speaker) {
    console.warn(`見つからない声: ${name}`);
    continue;
  }
  const style = speaker.styles.find((s) => s.name === 'ノーマル') ?? speaker.styles[0];
  const files = [];
  for (const [i, line] of LINES.entries()) {
    const query = await (await request(`/audio_query?speaker=${style.id}&text=${encodeURIComponent(line.text)}`, { method: 'POST' })).json();
    Object.assign(query, PARAMS);
    const wav = await request(`/synthesis?speaker=${style.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(query),
    });
    const file = `${style.id}-${i + 1}.wav`;
    writeFileSync(join(OUT, file), Buffer.from(await wav.arrayBuffer()));
    files.push(file);
  }
  rows.push({ name, style: style.name, otherStyles: speaker.styles.filter((s) => s !== style).map((s) => s.name), files });
  console.log(`生成しました: ${name}（${style.name}）`);
}

const html = `<!doctype html>
<html lang="ja">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ryoponの声 聴き比べ</title>
<style>
  body { margin: 24px auto; max-width: 1080px; padding: 0 16px; font-family: system-ui, sans-serif; line-height: 1.6; color: #1f1b16; background: #f7f4ee; }
  h1 { font-size: 20px; font-weight: 500; }
  p, li { font-size: 14px; color: #5e554a; }
  table { width: 100%; border-collapse: collapse; background: #fdfbf7; border-radius: 12px; }
  th, td { padding: 12px; border-bottom: 1px solid rgba(31, 27, 22, 0.1); text-align: left; vertical-align: top; font-size: 14px; }
  th { font-weight: 500; }
  td small { display: block; color: #7b7266; }
  audio { width: 100%; min-width: 200px; height: 36px; }
</style>
<h1>ryoponの声 聴き比べ</h1>
<p>同じ文を、候補の声で読ませたものです。${TUNED ? `調整値: ${Object.entries(PARAMS).map(([k, v]) => `${k} ${v}`).join('、')}` : '話速や高さは初期値のままです。'}</p>
<ol>${LINES.map((line) => `<li>${escapeHtml(line.label)}: ${escapeHtml(line.text)}</li>`).join('')}</ol>
<table>
<tr><th>声</th>${LINES.map((line) => `<th>${escapeHtml(line.label)}</th>`).join('')}</tr>
${rows
  .map(
    (row) =>
      `<tr><td>${escapeHtml(row.name)}<small>${escapeHtml(row.style)}${row.otherStyles.length ? `／ほかのスタイル: ${escapeHtml(row.otherStyles.join('、'))}` : ''}</small></td>${row.files
        .map((file) => `<td><audio controls preload="none" src="${file}"></audio></td>`)
        .join('')}</tr>`,
  )
  .join('\n')}
</table>
<p>音声は VOICEVOX で生成しました。利用には各声の利用規約が適用されます。</p>
</html>
`;
writeFileSync(join(OUT, 'index.html'), html);
console.log(`聴き比べページ: ${join(OUT, 'index.html')}`);
