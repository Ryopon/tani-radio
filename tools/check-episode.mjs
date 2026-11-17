// 公開前の自動チェック（docs/daily-generation.md の「公開前の自動チェック」、tasks/09）。
// 形式と尺 → 避けたい話題の語 → 画像の出典 → 通し再生（仕掛けが壊れていれば通常版に切り替える）の順に行う。
//
// 使い方: node tools/check-episode.mjs <回のフォルダ> [--chars-dir <サイトの頭に当たるフォルダ>]
//   --chars-dir を省くと public/（開発サーバーと同じ。episode.json の /_sample/chars/ などを public/_sample/chars/ で探す）
// 終了コード: 0 合格、2 仕掛けを外した通常版で合格、1 不合格（公開しない）。
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkLength, validateEpisode } from './validate-episode.mjs';

const ROOT = join(import.meta.dirname, '..');
const NG_FILE = join(ROOT, 'local', 'otayori', 'ng-words.txt');
/** 字幕で調べる NG ワードの節（おたより用の personal、injection、ad は、番組のセリフでは誤検出が多いので使わない）。 */
const TOPIC_SECTIONS = new Set(['politics', 'religion', 'abuse', 'adult']);

/** 比べやすい形にする（全角・半角をそろえ、空白と記号を除き、小文字に）。かなはそろえない（「デモ」が「でも」に当たるため）。 */
export function fold(text) {
  return String(text)
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]/gu, '');
}

/** NG ワードのリストを、節ごとに読む。 */
export function readNgWords(file = NG_FILE) {
  const sections = new Map();
  let current = '';
  for (const raw of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const head = /^\[(\w+)\]$/.exec(line);
    if (head) current = head[1];
    else if (current) (sections.get(current) ?? sections.set(current, []).get(current)).push(fold(line));
  }
  return sections;
}

function main() {
  const args = process.argv.slice(2);
  const dir = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--chars-dir');
  const charsDir = args.includes('--chars-dir') ? args[args.indexOf('--chars-dir') + 1] : join(ROOT, 'public');
  if (!dir || !existsSync(join(dir, 'episode.json'))) {
    console.error('使い方: node tools/check-episode.mjs <回のフォルダ> [--chars-dir <素材のフォルダ>]');
    return 1;
  }
  const episode = JSON.parse(readFileSync(join(dir, 'episode.json'), 'utf8'));
  const problems = [];

  // 形式と尺
  problems.push(...validateEpisode(episode, { dir, charsDir }));
  const length = checkLength(episode);
  console.log(length.table.join('\n'));
  problems.push(...length.errors.map((e) => `尺: ${e}`));

  // 避けたい話題（語の判定。AI による見直しは docs/prompts/daily.md の「最後の見直し」）
  if (existsSync(NG_FILE)) {
    const words = readNgWords();
    for (const [i, line] of (episode.tracks?.subtitle ?? []).entries()) {
      const text = fold(line.text);
      for (const [section, list] of words) {
        if (!TOPIC_SECTIONS.has(section)) continue;
        const hit = list.find((w) => w && text.includes(w));
        if (hit) problems.push(`避けたい話題（${section}）の語が字幕にあります: ${i + 1}行目「${line.text.slice(0, 40)}」`);
      }
    }
  } else {
    problems.push(`NG ワードのリスト（${NG_FILE}）がないので、避けたい話題を調べられません`);
  }

  // URL、メールアドレス、電話番号らしいもの。おたより由来の文が、どのコーナーに出ても拾う（docs/otayori.md）。
  const PERSONAL = [
    [/https?:|www[.]|[a-z0-9-]+[.](com|net|org|jp|io|co)(?![a-z])|dot\s*com|ドット\s*(com|コム)/i, 'URL らしいもの'],
    [/[a-z0-9._%+-]+@[a-z0-9.-]+[.][a-z]{2,}|＠/i, 'メールアドレスらしいもの'],
    [/(?<![0-9])0[0-9]{1,4}[-ー－ ]?[0-9]{1,4}[-ー－ ]?[0-9]{3,4}(?![0-9])/, '電話番号らしいもの'],
  ];
  const texts = [
    ...(episode.tracks?.subtitle ?? []).map((s, i) => [`字幕 ${i + 1}行目`, s.text]),
    ...(episode.chapters ?? []).flatMap((c) => [[`コーナー「${c.title}」`, c.title], ...(c.items ?? []).map((item) => [`話題「${item.title}」`, item.title])]),
    ...(episode.tracks?.card ?? []).flatMap((c, i) => [[`カード${i + 1}の見出し`, c.title], [`カード${i + 1}の本文`, c.body ?? '']]),
    ['タイトル', episode.title],
  ];
  for (const [where, text] of texts) {
    const value = String(text ?? '').normalize('NFKC');
    for (const [pattern, what] of PERSONAL) if (pattern.test(value)) problems.push(`${where}に${what}があります: 「${value.slice(0, 40)}」`);
  }

  // 画像の出典。画像の取り込みを作るまでは、カードの画像そのものを公開しない（docs/news-sources.md の「画像」）。
  for (const [i, card] of (episode.tracks?.card ?? []).entries()) {
    if (card.image) problems.push(`カード${i + 1}に画像があります。画像の出典の確認ができるまでは使えません`);
  }

  if (problems.length) {
    console.error(`公開前のチェックに失敗しました（${problems.length}件）`);
    for (const p of problems) console.error(`  ${p}`);
    return 1;
  }

  // 通し再生。仕掛けが壊れていれば、通常版に切り替えて通し直す。
  try {
    execFileSync(process.execPath, [join(ROOT, 'tools', 'playthrough.mjs'), dir, '--fallback'], { stdio: 'inherit' });
    console.log('公開前のチェックに合格しました');
    return 0;
  } catch (error) {
    if (error.status === 2) {
      console.log('仕掛けを外した通常版で、公開前のチェックに合格しました');
      return 2;
    }
    console.error('通し再生で不合格になりました');
    return 1;
  }
}

process.exit(main());
