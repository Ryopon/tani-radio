// 共有用の画像（OGP、1200×630）の案を、立ち絵入りで何パターンか書き出す（tasks/18）。
// 立ち絵は本番と同じ素材（public/_sample/chars/。npm run sample が local/characters/ などから写す）を使う。
// 立ち絵はリポジトリに入れない素材なので、書き出し先も local/og/ にする。選んだものを本番に出す方法は tasks/18 に書く。
// 使い方: node tools/make-og-variants.mjs [背景の静止画（回の img/bg.webp）]
import { existsSync, mkdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { launchChrome, startServer } from './browser.mjs';

const ROOT = join(import.meta.dirname, '..');
const OUT = join(ROOT, 'local', 'og');
const SIZE = { width: 1200, height: 630 };
const bgArg = process.argv[2] ?? join(ROOT, 'local', 'site', 'ep', '2026-11-23', 'img', 'bg.webp');
if (!existsSync(bgArg)) throw new Error(`背景の静止画がありません: ${bgArg}`);
const BG = `/${relative(ROOT, bgArg).replaceAll('\\', '/')}`;
const RYOPON = '/_sample/chars/ryopon/stand.png';
const MUI = '/_sample/chars/mui/stand.png';

const COMMON = `
  html, body { margin: 0; width: ${SIZE.width}px; height: ${SIZE.height}px; overflow: hidden; }
  body { position: relative; font-family: 'M PLUS Rounded 1c', 'IBM Plex Sans JP', sans-serif; color: #1d1f20; }
  .fill { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .ch { position: absolute; display: block; }
  .logo svg { display: block; }
  .name { margin: 0; font-weight: 800; letter-spacing: 0.02em; line-height: 1.1; }
  .sub { margin: 0; font-family: 'IBM Plex Sans JP', sans-serif; font-weight: 700; color: #5f6463; }
  .pill { display: inline-block; padding: 10px 26px; border-radius: 999px; font-family: 'IBM Plex Sans JP', sans-serif; font-weight: 700; }
`;

/** 案ごとの見た目と中身。{{LOGO}} はロゴのマーク、{{NAME}} は番組名に置き換わる。 */
const VARIANTS = {
  // A: スタジオの部屋に二人がいて、左に番組名の札。
  'a-studio': {
    css: `
      .bg { filter: saturate(1.05); }
      .card { position: absolute; left: 64px; top: 64px; display: flex; flex-direction: column; gap: 18px; padding: 40px 48px 44px;
        border-radius: 44px; background: rgb(255 255 255 / 0.86); box-shadow: 0 18px 50px rgb(0 0 0 / 0.16); }
      .card .logo svg { width: 96px; height: 96px; }
      .name { font-size: 64px; }
      .sub { font-size: 28px; }
      .ryopon { right: 150px; bottom: -30px; height: 560px; filter: drop-shadow(0 14px 18px rgb(0 0 0 / 0.18)); }
      .mui { right: 40px; bottom: 18px; height: 200px; filter: drop-shadow(0 10px 12px rgb(0 0 0 / 0.16)); }
    `,
    html: `<img class="fill bg" src="${BG}" alt="">
      <div class="card"><span class="logo">{{LOGO}}</span><p class="name">わくてく<br>たにらじお！</p><p class="sub">毎朝8時ごろ・約10分のラジオ番組</p></div>
      <img class="ch ryopon" src="${RYOPON}" alt=""><img class="ch mui" src="${MUI}" alt="">`,
  },
  // B: 生成りの地のポスター。大きな番組名と、右に大きく二人。β版の札つき。
  'b-poster': {
    css: `
      body { background: #f4efe6; }
      .dots { position: absolute; inset: 0; background-image: radial-gradient(rgb(214 58 44 / 0.12) 2.5px, transparent 2.5px); background-size: 34px 34px; }
      .band { position: absolute; left: 0; right: 0; bottom: 0; height: 120px; background: #d63a2c; }
      .text { position: absolute; left: 72px; top: 70px; display: flex; flex-direction: column; gap: 22px; }
      .text .logo svg { width: 88px; height: 88px; color: #1d1f20; }
      .name { font-size: 92px; }
      .pill { background: #1d1f20; color: #fff; font-size: 28px; align-self: flex-start; }
      .beta { position: absolute; left: 72px; bottom: 30px; margin: 0; color: #fff; font-weight: 800; font-size: 44px; letter-spacing: 0.06em; line-height: 1; }
      .ryopon { right: 40px; bottom: -110px; height: 690px; transform: scaleX(-1); }
      .mui { right: 610px; bottom: 22px; height: 170px; transform: scaleX(-1); }
    `,
    html: `<div class="dots"></div><div class="band"></div>
      <div class="text"><span class="logo">{{LOGO}}</span><p class="name">わくてく<br>たにらじお！</p><span class="pill">毎朝8時ごろ・約10分</span></div>
      <p class="beta">β版 配信中！</p>
      <img class="ch mui" src="${MUI}" alt=""><img class="ch ryopon" src="${RYOPON}" alt="">`,
  },
  // C: 窓の外の谷の空（背景シェーダ）に、上に番組名の帯、下に二人。
  'c-sky': {
    css: `
      .banner { position: absolute; left: 50%; top: 52px; transform: translateX(-50%); display: flex; align-items: center; gap: 26px;
        padding: 24px 48px; border-radius: 999px; background: rgb(255 255 255 / 0.88); box-shadow: 0 14px 40px rgb(0 0 0 / 0.14); white-space: nowrap; }
      .banner .logo svg { width: 76px; height: 76px; }
      .name { font-size: 66px; }
      .sub { position: absolute; left: 50%; top: 196px; transform: translateX(-50%); padding: 10px 28px; border-radius: 999px; background: rgb(255 255 255 / 0.78); font-size: 28px; white-space: nowrap; }
      .ryopon { left: 250px; bottom: -70px; height: 400px; filter: drop-shadow(0 12px 16px rgb(0 0 0 / 0.2)); }
      .mui { left: 560px; bottom: 26px; height: 150px; filter: drop-shadow(0 10px 12px rgb(0 0 0 / 0.18)); }
    `,
    html: `<img class="fill sky" alt="">
      <div class="banner"><span class="logo">{{LOGO}}</span><p class="name">わくてく たにらじお！</p></div>
      <p class="sub">毎朝8時ごろ・約10分のラジオ番組</p>
      <img class="ch ryopon" src="${RYOPON}" alt=""><img class="ch mui" src="${MUI}" alt="">`,
    sky: true,
  },
  // D: 二人があいさつしている場面。会話枠と心の声の吹き出し、下に番組名の帯。
  'd-greeting': {
    css: `
      .bg { filter: brightness(1.02); }
      .ryopon { left: 90px; bottom: -40px; height: 520px; }
      .mui { left: 520px; bottom: 130px; height: 170px; }
      .say { position: absolute; left: 520px; top: 70px; padding: 26px 40px; border-radius: 34px; background: #fff; font-size: 46px; font-weight: 800;
        box-shadow: 0 12px 30px rgb(0 0 0 / 0.14); }
      .say::after { content: ''; position: absolute; left: -26px; top: 60px; border: 18px solid transparent; border-right: 28px solid #fff; }
      .think { position: absolute; left: 700px; top: 250px; padding: 16px 30px; border-radius: 999px; background: rgb(255 255 255 / 0.92); font-size: 34px; font-weight: 800; color: #6b6f6e; }
      .strip { position: absolute; left: 0; right: 0; bottom: 0; height: 132px; display: flex; align-items: center; gap: 24px; padding: 0 56px;
        background: rgb(29 31 32 / 0.9); color: #fff; }
      .strip .logo svg { width: 72px; height: 72px; color: #fff; }
      .strip .name { font-size: 52px; }
      .strip .sub { margin-left: auto; font-size: 28px; color: #d9dcdb; }
    `,
    html: `<img class="fill bg" src="${BG}" alt="">
      <img class="ch ryopon" src="${RYOPON}" alt=""><img class="ch mui" src="${MUI}" alt="">
      <p class="say">おはようございます！</p><p class="think">（おはよう！）</p>
      <div class="strip"><span class="logo">{{LOGO}}</span><p class="name">わくてく たにらじお！</p><p class="sub">毎朝8時ごろ・約10分</p></div>`,
  },
};

function page(name) {
  const v = VARIANTS[name];
  return `<!doctype html><html lang="ja"><head><meta charset="utf-8"><style>${COMMON}${v.css}</style></head><body>
${v.html}
<script type="module">
  import '@fontsource/m-plus-rounded-1c/800.css';
  import '@fontsource/ibm-plex-sans-jp/700.css';
  import { ProceduralBackground } from '/src/engine/background.ts';
  import { logo } from '/src/engine/ui.ts';
  for (const el of document.querySelectorAll('.logo')) el.replaceChildren(logo());
  const sky = document.querySelector('.sky');
  if (sky) {
    const bg = ProceduralBackground.create();
    if (!bg) throw new Error('WebGL が使えません');
    sky.src = bg.snapshot({ kind: 'valley', time: 'morning', weather: 'clear' }, '2026-11-23', ${SIZE.width}, ${SIZE.height});
  }
  await document.fonts.ready;
  await Promise.all([...document.images].map((img) => img.complete && img.src ? null : new Promise((r) => { img.onload = img.onerror = r; })));
  await new Promise((r) => setTimeout(r, 300));
  window.__ready = true;
</script></body></html>`;
}

const plugin = {
  name: 'tani-radio-og-variants',
  configureServer(server) {
    server.middlewares.use('/__og-variant', async (req, res) => {
      const name = new URL(req.url ?? '/', 'http://x').searchParams.get('v') ?? '';
      if (!VARIANTS[name]) {
        res.statusCode = 404;
        res.end();
        return;
      }
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.end(await server.transformIndexHtml(`/__og-variant?v=${name}`, page(name)));
    });
  },
};

mkdirSync(OUT, { recursive: true });
const server = await startServer({ plugins: [plugin] });
let browser;
try {
  browser = await launchChrome({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const name of Object.keys(VARIANTS)) {
    const tab = await browser.newPage({ viewport: SIZE, deviceScaleFactor: 1 });
    tab.on('pageerror', (error) => console.error(`${name}: ページのエラー: ${error.message}`));
    await tab.goto(`${server.url}__og-variant?v=${name}`);
    await tab.waitForFunction(() => window.__ready, null, { timeout: 30000 });
    const file = join(OUT, `og-${name}.png`);
    await tab.screenshot({ path: file, clip: { x: 0, y: 0, ...SIZE } });
    await tab.close();
    console.log(`書きました: ${relative(ROOT, file)}`);
  }
} finally {
  await browser?.close();
  await server.close();
}
