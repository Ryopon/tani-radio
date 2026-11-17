// サイトに同梱しているものの、ライセンスの全文を public/third-party-licenses.txt にまとめる（tasks/13）。
// 「免責事項とクレジット」からリンクする。アイコン（Lucide、ISC と一部 MIT）と書体（SIL Open Font License）は、
// 配布物に著作権表示と許諾文を含めることが条件なので、全文を載せる。
// 使い方: node tools/make-licenses.mjs（依存物の版を上げたら実行し直す）
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const parts = [
  ['アイコン: Lucide（https://lucide.dev/）', join(ROOT, 'assets', 'licenses', 'lucide.txt')],
  ['書体: M PLUS Rounded 1c（@fontsource/m-plus-rounded-1c）', join(ROOT, 'node_modules', '@fontsource', 'm-plus-rounded-1c', 'LICENSE')],
  ['書体: IBM Plex Mono（@fontsource/ibm-plex-mono）', join(ROOT, 'node_modules', '@fontsource', 'ibm-plex-mono', 'LICENSE')],
  ['書体: IBM Plex Sans JP（@fontsource/ibm-plex-sans-jp）', join(ROOT, 'node_modules', '@fontsource', 'ibm-plex-sans-jp', 'LICENSE')],
];
const rule = '='.repeat(72);
const text = [
  'わくてく たにらじお！ が同梱しているもののライセンス',
  '',
  '番組のコードは MIT License（https://github.com/Ryopon/tani-radio）。りょぽんとむいちゃんの絵と名前、番組名とロゴは権利を留保しています。',
  '声（VOICEVOX もち子さん(cv明日葉よもぎ)）と BGM（YuE2 で生成）のクレジットは、サイトの「免責事項とクレジット」にあります。',
  '',
  ...parts.flatMap(([title, file]) => [rule, title, rule, '', readFileSync(file, 'utf8').replace(/\r\n/g, '\n').trim(), '']),
].join('\n');
writeFileSync(join(ROOT, 'public', 'third-party-licenses.txt'), `${text}\n`);
console.log('public/third-party-licenses.txt を書きました');
