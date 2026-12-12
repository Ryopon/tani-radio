// ゲーム（game/）で使う日本語の書体を用意する。npm run game:font
// Web 書き出しにはパソコンの書体が入らないので、サイトと同じ M PLUS Rounded 1c（太字）を同梱する。
// @fontsource の書体は文字の範囲ごとに分かれているので、ゲームの文に出てくる文字を含むファイルだけを
// game/fonts/ に写し、読む順番を game/fonts/list.json に書く（game/scripts/main.gd の _setup_font）。
// ゲームの文（.gd と data/*.json）を書き換えたら、もう一度実行する。
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = join(root, 'node_modules/@fontsource/m-plus-rounded-1c');
const game = join(root, 'game');
const out = join(game, 'fonts');
const WEIGHT = 700;

// 1. CSS から「ファイル名 → 文字の範囲」を読む
const css = readFileSync(join(pkg, `${WEIGHT}.css`), 'utf8');
const faces = [];
for (const block of css.split('@font-face').slice(1)) {
  const file = /url\(\.\/files\/([^)]+\.woff2)\)/.exec(block)?.[1];
  const range = /unicode-range:\s*([^;]+);/.exec(block)?.[1];
  if (!file || !range) continue;
  const ranges = range.split(',').map((part) => {
    const r = part.trim().replace(/^U\+/i, '');
    if (r.includes('?')) return [parseInt(r.replace(/\?/g, '0'), 16), parseInt(r.replace(/\?/g, 'F'), 16)];
    const [a, b] = r.split('-');
    return [parseInt(a, 16), parseInt(b ?? a, 16)];
  });
  faces.push({ file, ranges });
}

// 2. ゲームの文に出てくる文字を集める
function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (e.name.startsWith('.') || e.name === 'build' || e.name === 'fonts') return [];
    const p = join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}
const chars = new Set();
for (const file of walk(game)) {
  if (!/\.(gd|json|tscn)$/.test(file)) continue;
  for (const ch of readFileSync(file, 'utf8')) chars.add(ch.codePointAt(0));
}
// 数字と英字は文に無くても表示するので、いつも入れる
for (let c = 0x20; c < 0x7f; c++) chars.add(c);

// 3. 文字を含むファイルを選ぶ（ラテン文字のファイルを最初に置く）
const picked = new Set();
const missing = [];
for (const c of chars) {
  if (c < 0x20) continue;
  const face = faces.find((f) => f.ranges.some(([a, b]) => c >= a && c <= b));
  if (face) picked.add(face.file);
  else missing.push(String.fromCodePoint(c));
}
const files = [...picked].sort((a, b) => (a.includes('-latin-') ? -1 : b.includes('-latin-') ? 1 : a.localeCompare(b)));

// 要らなくなった書体だけを消し、残るものには触らない（Godot が書いた .import の uid を変えないため）。
mkdirSync(out, { recursive: true });
for (const f of readdirSync(out)) {
  const font = f.replace(/\.import$/, '');
  if (font.endsWith('.woff2') && !files.includes(font)) rmSync(join(out, f), { force: true });
}
for (const f of files) {
  const dest = join(out, f);
  if (!existsSync(dest)) copyFileSync(join(pkg, 'files', f), dest);
}
writeFileSync(join(out, 'list.json'), JSON.stringify(files, null, 2) + '\n');
copyFileSync(join(pkg, 'LICENSE'), join(out, 'LICENSE-OFL.txt'));

console.log(`${files.length} 個のファイルを game/fonts/ に置きました（${chars.size} 字）`);
if (missing.length) console.log(`書体に無い文字: ${missing.filter((c) => c.trim()).join(' ')}`);
