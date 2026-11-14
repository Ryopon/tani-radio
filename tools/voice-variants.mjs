// 1人の声で、スタイルと読み方の調整値を変えたパターンを作る。
// 起動中の VOICEVOX エンジンを使い、local/voice-samples/<声の名前>/ に音声と聴き比べページを書き出す。
// 生成物は声ごとの利用規約に従うもので、リポジトリには入れない。
//
// 使い方: node tools/voice-variants.mjs [声の名前]   （省略すると もち子さん）
//   エンジンの場所は環境変数 VOICEVOX_URL で変えられる（既定は http://127.0.0.1:50021）。
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ENGINE = process.env.VOICEVOX_URL ?? 'http://127.0.0.1:50021';
const NAME = process.argv[2] ?? 'もち子さん';
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'local', 'voice-samples', NAME.replace(/[\\/:*?"<>|]/g, '_'));

// 番組の3場面。tools/voice-samples.mjs と同じ文。
const LINES = [
  { label: 'オープニング', text: 'おはようございます。谷ラジオ、今日の放送です。今日もゆっくりはじめていきましょう。' },
  { label: 'ニュース', text: '最初のニュースです。手のひらに乗る小さなロボットが、折り紙のように自分で形を変えて歩けるようになりました。' },
  { label: 'おたより', text: 'おたよりをいただきました。わたしも最近、朝の散歩をはじめたんです。むいちゃんも気になりますか？' },
];

// 表情に合わせた読み分けを試す文。ryopon の表情（笑い、驚き、泣き、虚無）に対応する。
const FACE_LINES = [
  { label: '笑い', text: 'それはいいですね。わたしも、ちょっとやってみたくなりました。', style: '喜び' },
  { label: '驚き', text: 'えっ、本当ですか。そんなことまでできるんですね。', style: '喜び' },
  { label: '泣き', text: 'それは、ちょっと寂しいですね。わたしも少し、しんみりしてしまいました。', style: '泣き' },
  { label: '虚無', text: 'なるほど。そういうことも、ありますよね。', style: 'のんびり' },
];

const DEFAULT = { speedScale: 1, pitchScale: 0, intonationScale: 1, pauseLengthScale: 1 };

const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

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
const speaker = speakers.find((s) => s.name === NAME);
if (!speaker) {
  console.error(`見つからない声: ${NAME}`);
  process.exit(1);
}
const styleId = (name) => (speaker.styles.find((s) => s.name === name) ?? speaker.styles[0]).id;
const base = speaker.styles.find((s) => s.name === 'ノーマル') ?? speaker.styles[0];
mkdirSync(OUT, { recursive: true });

let counter = 0;
/** 1つの文を指定の声と調整値で読ませ、ファイル名と秒数を返す。 */
async function synth(text, style, params) {
  const query = await (await request(`/audio_query?speaker=${style}&text=${encodeURIComponent(text)}`, { method: 'POST' })).json();
  Object.assign(query, DEFAULT, params);
  const wav = Buffer.from(
    await (
      await request(`/synthesis?speaker=${style}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(query),
      })
    ).arrayBuffer(),
  );
  const file = `v${String(++counter).padStart(3, '0')}.wav`;
  writeFileSync(join(OUT, file), wav);
  const seconds = wav.readUInt32LE(40) / wav.readUInt32LE(28); // data の大きさ ÷ 1秒あたりのバイト数
  return { file, seconds };
}

const describe = (style, params) => {
  const parts = [style];
  if (params.speedScale !== undefined && params.speedScale !== 1) parts.push(`話速 ${params.speedScale}`);
  if (params.pitchScale) parts.push(`高さ ${params.pitchScale > 0 ? '+' : ''}${params.pitchScale}`);
  if (params.intonationScale !== undefined && params.intonationScale !== 1) parts.push(`抑揚 ${params.intonationScale}`);
  if (params.pauseLengthScale !== undefined && params.pauseLengthScale !== 1) parts.push(`間 ${params.pauseLengthScale}`);
  return parts.join('／');
};

// 各節は、行（パターン）× 列（文）の表になる。
const sections = [
  {
    title: 'スタイル',
    note: '調整値は初期値のまま、スタイルだけを変えたもの。',
    rows: speaker.styles.map((s) => ({ label: s.name, style: s.name, params: {} })),
  },
  {
    title: '話速',
    note: '番組は約10分なので、速さは尺に直結する。ニュースの列の秒数を目安に。',
    rows: [0.9, 1.0, 1.1, 1.2].map((v) => ({ label: `話速 ${v}`, style: base.name, params: { speedScale: v } })),
  },
  {
    title: '高さ',
    note: '声の高さ。小さな差でも印象が変わる。',
    rows: [-0.04, -0.02, 0, 0.02, 0.04].map((v) => ({ label: `高さ ${v > 0 ? '+' : ''}${v}`, style: base.name, params: { pitchScale: v } })),
  },
  {
    title: '抑揚',
    note: '大きいほど感情豊か、小さいほど淡々とする。',
    rows: [0.8, 1.0, 1.2, 1.4].map((v) => ({ label: `抑揚 ${v}`, style: base.name, params: { intonationScale: v } })),
  },
  {
    title: '間',
    note: '句読点での間の長さ。',
    rows: [0.7, 1.0, 1.3].map((v) => ({ label: `間 ${v}`, style: base.name, params: { pauseLengthScale: v } })),
  },
  {
    title: '組み合わせ案',
    note: 'ryopon の進行役としての方向性をいくつか組み合わせたもの。',
    rows: [
      { label: '落ち着いた朝', style: base.name, params: { speedScale: 1.0, pitchScale: -0.02, intonationScale: 0.9, pauseLengthScale: 1.1 } },
      { label: '明るい進行', style: base.name, params: { speedScale: 1.08, pitchScale: 0.02, intonationScale: 1.25 } },
      { label: 'ニュース読み', style: base.name, params: { speedScale: 1.12, intonationScale: 0.9, pauseLengthScale: 0.85 } },
      { label: 'のんびり朝', style: 'のんびり', params: { speedScale: 1.05 } },
      { label: '喜びを控えめに', style: '喜び', params: { intonationScale: 0.85 } },
    ],
  },
];

const pages = [];
for (const section of sections) {
  const rows = [];
  for (const row of section.rows) {
    const cells = [];
    for (const line of LINES) cells.push(await synth(line.text, styleId(row.style), row.params));
    rows.push({ label: row.label, detail: describe(row.style, row.params), cells });
  }
  pages.push({ ...section, columns: LINES.map((l) => l.label), rows });
  console.log(`生成しました: ${section.title}（${rows.length}パターン）`);
}

// 表情に合わせた読み分け: 同じ文を、ノーマルと表情に合うスタイルで読む。
{
  const rows = [];
  for (const line of FACE_LINES) {
    const normal = await synth(line.text, base.id, {});
    const styled = await synth(line.text, styleId(line.style), {});
    rows.push({ label: line.label, detail: line.text, cells: [normal, styled], heads: [base.name, line.style] });
  }
  pages.push({
    title: '表情に合わせた読み分け',
    note: 'セリフごとに表情を指定するので、表情に合わせてスタイルを切り替えられる。左がノーマル、右が表情に合わせたスタイル。',
    columns: ['ノーマル', '表情に合わせたスタイル'],
    rows,
  });
  console.log(`生成しました: 表情に合わせた読み分け（${rows.length}パターン）`);
}

const table = (page) => `
<section>
<h2>${escapeHtml(page.title)}</h2>
<p>${escapeHtml(page.note)}</p>
<table>
<tr><th>パターン</th>${page.columns.map((c) => `<th>${escapeHtml(c)}</th>`).join('')}</tr>
${page.rows
  .map(
    (row) =>
      `<tr><td>${escapeHtml(row.label)}<small>${escapeHtml(row.detail)}</small></td>${row.cells
        .map((cell, i) => `<td><audio controls preload="none" src="${cell.file}"></audio><small>${row.heads ? `${escapeHtml(row.heads[i])}・` : ''}${cell.seconds.toFixed(1)}秒</small></td>`)
        .join('')}</tr>`,
  )
  .join('\n')}
</table>
</section>`;

const html = `<!doctype html>
<html lang="ja">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(NAME)} 読み方のパターン</title>
<style>
  body { margin: 24px auto; max-width: 1080px; padding: 0 16px; font-family: system-ui, sans-serif; line-height: 1.6; color: #1f1b16; background: #f7f4ee; }
  h1 { font-size: 20px; font-weight: 500; }
  h2 { margin-top: 40px; font-size: 16px; font-weight: 500; }
  nav a { margin-right: 12px; font-size: 14px; color: #5e554a; }
  p, li { font-size: 14px; color: #5e554a; }
  table { width: 100%; border-collapse: collapse; background: #fdfbf7; border-radius: 12px; }
  th, td { padding: 12px; border-bottom: 1px solid rgba(31, 27, 22, 0.1); text-align: left; vertical-align: top; font-size: 14px; }
  th { font-weight: 500; }
  td small { display: block; margin-top: 4px; color: #7b7266; font-size: 12px; }
  audio { width: 100%; min-width: 200px; height: 36px; }
</style>
<h1>${escapeHtml(NAME)} 読み方のパターン</h1>
<p>スタイルと調整値を1つずつ変えたものと、組み合わせ案です。調整値を書いていないものは初期値（話速 1、高さ 0、抑揚 1、間 1）です。</p>
<nav>${pages.map((p, i) => `<a href="#s${i}">${escapeHtml(p.title)}</a>`).join('')}</nav>
<ol>${LINES.map((line) => `<li>${escapeHtml(line.label)}: ${escapeHtml(line.text)}</li>`).join('')}</ol>
${pages.map((p, i) => table(p).replace('<section>', `<section id="s${i}">`)).join('\n')}
<p>音声は VOICEVOX:${escapeHtml(NAME)} で生成しました。利用には声の利用規約が適用されます。</p>
</html>
`;
writeFileSync(join(OUT, 'index.html'), html);
console.log(`聴き比べページ: ${join(OUT, 'index.html')}`);
