// 共有用の画像（OGP、1200×630）を public/og.png に書き出す（tasks/18）。
// 画面なしの Chrome で、背景シェーダの谷の景色の上に、ロゴのマークと番組名を置いて撮る。書体はサイトと同じ IBM Plex Sans JP。
// 使い方: node tools/make-og.mjs（ロゴや番組名、背景を変えたら実行し直す）
import { join } from 'node:path';
import { launchChrome, startServer } from './browser.mjs';

const ROOT = join(import.meta.dirname, '..');
const OUT = join(ROOT, 'public', 'og.png');
const SIZE = { width: 1200, height: 630 };

const page = `<!doctype html><html lang="ja"><head><meta charset="utf-8">
<style>
  html, body { margin: 0; width: ${SIZE.width}px; height: ${SIZE.height}px; overflow: hidden; }
  body { position: relative; font-family: 'IBM Plex Sans JP', sans-serif; }
  #bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .card { position: absolute; left: 80px; bottom: 80px; display: flex; gap: 36px; align-items: center; padding: 40px 56px;
    border-radius: 48px; background: rgb(255 255 255 / 0.82); color: #1d1f20; box-shadow: 0 18px 50px rgb(0 0 0 / 0.14); }
  .card svg { width: 132px; height: 132px; }
  .name { margin: 0; font-size: 76px; font-weight: 700; letter-spacing: 0.04em; }
  .sub { margin: 8px 0 0; font-size: 32px; font-weight: 700; color: #6b6f6e; }
</style></head><body>
<img id="bg" alt="">
<div class="card"><span id="logo"></span><div><p class="name"></p><p class="sub">毎朝8時ごろ・約10分のラジオ番組</p></div></div>
<script type="module">
  import '@fontsource/ibm-plex-sans-jp/700.css';
  import { ProceduralBackground } from '/src/engine/background.ts';
  import { SHOW_NAME, logo } from '/src/engine/ui.ts';
  document.querySelector('.name').textContent = SHOW_NAME;
  document.querySelector('#logo').replaceWith(logo());
  const bg = ProceduralBackground.create();
  if (!bg) throw new Error('WebGL が使えません');
  const img = document.querySelector('#bg');
  img.src = bg.snapshot({ kind: 'valley', season: 'autumn', time: 'morning', weather: 'clear' }, '2026-11-01', ${SIZE.width}, ${SIZE.height});
  await img.decode();
  await document.fonts.ready;
  window.__ready = true;
</script></body></html>`;

const ogPage = {
  name: 'tani-radio-og',
  configureServer(server) {
    server.middlewares.use('/__og.html', async (req, res) => {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.end(await server.transformIndexHtml(req.url ?? '/__og.html', page));
    });
  },
};

const server = await startServer({ plugins: [ogPage] });
let browser;
try {
  browser = await launchChrome({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const tab = await browser.newPage({ viewport: SIZE, deviceScaleFactor: 1 });
  tab.on('pageerror', (error) => console.error(`ページのエラー: ${error.message}`));
  await tab.goto(`${server.url}__og.html`);
  await tab.waitForFunction(() => window.__ready, null, { timeout: 30000 });
  await tab.screenshot({ path: OUT, clip: { x: 0, y: 0, ...SIZE } });
  console.log(`共有用の画像を書きました: ${OUT}`);
} finally {
  await browser?.close();
  await server.close();
}
