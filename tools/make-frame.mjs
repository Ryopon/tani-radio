// その回だけの仕掛けの枠のページ（public/custom-frame-v1.html）を、src/engine/custom-frame.js から作る。
// 橋渡しのスクリプトをページの中に直接書き、その SHA-256 だけを CSP の script-src に許す（'self' は許さない）。
// 使い方: node tools/make-frame.mjs [--check]
//   --check: 書き出さずに、今のファイルが src/engine/custom-frame.js から作ったものと同じかだけを確かめる（違えば終了コード1）。
// v1 を公開したあとは中身を変えない。変えるときは v2 の新しいファイルにする。
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const script = readFileSync(join(ROOT, 'src', 'engine', 'custom-frame.js'), 'utf8').replace(/\r\n/g, '\n');
const hash = createHash('sha256').update(script, 'utf8').digest('base64');
const csp = [
  "default-src 'none'",
  `script-src 'sha256-${hash}' blob:`,
  "style-src 'unsafe-inline'",
  'img-src blob: data:',
  'font-src data:',
  "connect-src 'none'",
  "worker-src 'none'",
  "frame-src 'none'",
  "media-src 'none'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');
const html = `<!doctype html>
<!-- tools/make-frame.mjs で src/engine/custom-frame.js から作る。手で書き換えない。 -->
<html lang="ja"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="robots" content="noindex">
<style>html,body{margin:0;height:100%;overflow:hidden;background:transparent}#root{position:relative;width:100%;height:100%}</style>
</head><body><div id="root"></div><script>${script}</script></body></html>
`;
const target = join(ROOT, 'public', 'custom-frame-v1.html');
if (process.argv.includes('--check')) {
  const current = readFileSync(target, 'utf8').replace(/\r\n/g, '\n');
  if (current !== html) {
    console.error('public/custom-frame-v1.html が src/engine/custom-frame.js と合っていません。node tools/make-frame.mjs を実行してください（公開済みなら v2 を作る）');
    process.exit(1);
  }
  process.exit(0);
}
writeFileSync(target, html);
console.log(`public/custom-frame-v1.html を書きました（script-src 'sha256-${hash}'）`);
