// ロゴマーク（assets/brand/mark.svg）から、ホーム画面とアプリ用のPNGアイコンを public/ に書き出す。
// マークの形を変えたら npm run icons で作り直し、生成物もコミットする。
// 地は明るい灰色で塗り、マークは中央に置く。端末が角を丸めたり円く切り抜いたりしても欠けないよう、
// マークは一辺の62%に収める（PWAの maskable は中央80%が安全な範囲）。
// 地まで塗った正方形なので、public/manifest.webmanifest では同じPNGを any と maskable の両方に使う（tasks/23）。
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const mark = readFileSync(join(root, 'assets/brand/mark.svg'), 'utf8')
  .replace(/<\?xml[^>]*>/, '')
  .replace(/<!--[\s\S]*?-->/g, '');
const inner = mark.slice(mark.indexOf('>') + 1, mark.lastIndexOf('</svg>'));

const MARK_SHARE = 0.62;
const BACKGROUND = '#f2f2f0';

function icon(size) {
  const scale = (size * MARK_SHARE) / 48;
  const offset = (size - 48 * scale) / 2;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><rect width="${size}" height="${size}" fill="${BACKGROUND}"/><g transform="translate(${offset} ${offset}) scale(${scale})">${inner}</g></svg>`;
  return new Resvg(svg).render().asPng();
}

for (const [name, size] of [
  ['apple-touch-icon.png', 180],
  ['icon-192.png', 192],
  ['icon-512.png', 512],
]) {
  writeFileSync(join(root, 'public', name), icon(size));
  console.log(`public/${name}（${size}px）`);
}
