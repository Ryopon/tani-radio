// 回ごとの共有用の画像（OGP、1200×630）を img/og.jpg に書き出す（tasks/18 の「回ごとの共有用の画像」）。
// 番組共通の画像（B案: 生成りの地のポスター、左右反転したりょぽん、赤い帯）と同じ作りに、その回のタイトル、第N回と日付、
// 窓の外の景色（その回の背景シェーダの場面）を載せる。立ち絵はリポジトリに入れない素材なので、画像は回のフォルダ（R2）にだけ置く。
//
// 毎朝の生成では、背景の静止画を描く道具（tools/background-still.mjs）が、静止画と一緒にこれで描く。
// 使い方（作り直し・公開済みの回に足す）: node tools/episode-og.mjs <回のフォルダ>... [--chars-dir <フォルダ>]
//   回のフォルダは episodes/<日付>/ か local/site/ep/<日付>/。img/og.jpg を書く（あれば書き直す）。
//   公開済みの回に足したら、episodes/ と local/site/ep/ の両方に置き、node tools/publish.mjs <日付> で上げ直す
//   （og.jpg はまだ上げていないファイルなので上がり、一覧に og が付く。ほかのファイルは上げ直さない）。
//   --chars-dir は立ち絵（ryopon/stand.png、mui/stand.png）のあるフォルダ。省くと public/_sample/chars/。
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
// 互いに読み合うが、相手のものは呼ぶときにしか使わないので、読み込みの順は問わない。
import { openStillRenderer } from './background-still.mjs';

const ROOT = join(import.meta.dirname, '..');
export const OG_SIZE = { width: 1200, height: 630 };
/** 窓（その回の景色）の大きさ。背景シェーダでこの大きさに描く。 */
export const OG_WINDOW = [520, 400];
/** 書き出す JPEG の画質（0〜100）。SNS が読み込める大きさ（数百KB）に収める。 */
const QUALITY = 88;

const page = `<!doctype html><html lang="ja"><head><meta charset="utf-8"><style>
  html, body { margin: 0; width: ${OG_SIZE.width}px; height: ${OG_SIZE.height}px; overflow: hidden; }
  body { position: relative; background: #f4efe6; color: #1d1f20; font-family: 'M PLUS Rounded 1c', 'IBM Plex Sans JP', sans-serif; }
  .dots { position: absolute; inset: 0; background-image: radial-gradient(rgb(214 58 44 / 0.12) 2.5px, transparent 2.5px); background-size: 34px 34px; }
  .band { position: absolute; left: 0; right: 0; bottom: 0; height: 104px; background: #d63a2c; }
  .show { position: absolute; left: 64px; bottom: 0; height: 104px; margin: 0; display: flex; align-items: center; gap: 18px;
    color: #fff; font-weight: 800; font-size: 40px; letter-spacing: 0.04em; white-space: nowrap; }
  .show .logo svg { display: block; width: 56px; height: 56px; color: #fff; }
  .text { position: absolute; left: 64px; top: 56px; width: 530px; height: 414px; display: flex; flex-direction: column; gap: 26px; }
  .pill { align-self: flex-start; margin: 0; padding: 10px 26px; border-radius: 999px; background: #1d1f20; color: #fff;
    font-family: 'IBM Plex Sans JP', sans-serif; font-weight: 700; font-size: 30px; white-space: nowrap; }
  .title { flex: 1; min-height: 0; margin: 0; display: flex; align-items: center; }
  .title span { display: block; font-weight: 800; line-height: 1.22; letter-spacing: 0.02em; word-break: auto-phrase; text-wrap: balance; overflow-wrap: anywhere; }
  .window { position: absolute; right: 56px; top: 48px; width: ${OG_WINDOW[0]}px; height: ${OG_WINDOW[1]}px; border-radius: 40px; overflow: hidden;
    box-shadow: 0 0 0 12px #fff, 0 18px 40px rgb(0 0 0 / 0.16); background: #c9d6dc; }
  .window img { display: block; width: 100%; height: 100%; object-fit: cover; }
  .ch { position: absolute; display: block; }
  .ryopon { right: 36px; bottom: -150px; height: 560px; transform: scaleX(-1); }
  .mui { right: 470px; bottom: 26px; height: 136px; transform: scaleX(-1); }
</style></head><body>
<div class="dots"></div>
<div class="window"><img class="sky" alt=""></div>
<div class="band"></div>
<p class="show"><span class="logo"></span><span class="show-name"></span></p>
<div class="text"><p class="pill"></p><p class="title"><span></span></p></div>
<img class="ch mui" alt=""><img class="ch ryopon" alt="">
<script type="module">
  import '@fontsource/m-plus-rounded-1c/800.css';
  import '@fontsource/ibm-plex-sans-jp/700.css';
  import { SHOW_NAME, dayLabel, logo } from '/src/engine/ui.ts';
  const $ = (s) => document.querySelector(s);
  const load = (img, src) => { img.src = src; return img.decode(); };
  /**
   * タイトルを枠に収める。大きい字から始めて、枠に収まるまで小さくする。
   * 60px までは3行以内で収め、それでも入らない長いタイトルは4行まで許す（小さい字で3行に詰めるより読みやすい）。
   */
  function fit(el, box) {
    for (let size = 76; size >= 36; size -= 2) {
      el.style.fontSize = size + 'px';
      const lines = Math.round(el.getBoundingClientRect().height / (size * 1.22));
      if (lines <= (size >= 60 ? 3 : 4) && el.scrollHeight <= box.clientHeight && el.scrollWidth <= box.clientWidth) return;
    }
  }
  window.__og = async ({ title, number, date, sky, ryopon, mui }) => {
    $('.show .logo').replaceChildren(logo());
    $('.show-name').textContent = SHOW_NAME;
    $('.pill').textContent = (Number.isInteger(number) ? '第' + number + '回・' : '') + dayLabel(date);
    const titleEl = $('.title span');
    titleEl.textContent = title;
    await Promise.all([load($('.sky'), sky), load($('.ryopon'), ryopon), load($('.mui'), mui)]);
    await document.fonts.ready;
    fit(titleEl, $('.title'));
  };
  window.__ogReady = true;
</script></body></html>`;

/** 回ごとの共有用の画像のページを出す vite のプラグイン（/__og-episode.html）。 */
export const episodeOgPage = {
  name: 'tani-radio-episode-og',
  configureServer(server) {
    server.middlewares.use('/__og-episode.html', async (req, res) => {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.end(await server.transformIndexHtml(req.url ?? '/__og-episode.html', page));
    });
  },
};

const dataUrl = (file, type) => `data:${type};base64,${readFileSync(file).toString('base64')}`;

/**
 * 共有用の画像を描くタブを開く。serverUrl は episodeOgPage を入れた開発サーバーの頭、charsDir は立ち絵のフォルダ。
 * 返り値の draw({ title, number, date, sky }, file) で、sky（窓の景色の画像の data URL）を窓にして file に JPEG を書く。
 */
export async function openOgTab(browser, serverUrl, charsDir) {
  const ryopon = dataUrl(join(charsDir, 'ryopon', 'stand.png'), 'image/png');
  const mui = dataUrl(join(charsDir, 'mui', 'stand.png'), 'image/png');
  const tab = await browser.newPage({ viewport: OG_SIZE, deviceScaleFactor: 1 });
  tab.on('pageerror', (error) => console.error(`共有用の画像のページのエラー: ${error.message}`));
  return {
    async draw({ title, number, date, sky }, file) {
      // 回ごとにページを読み直す（前の回の字の大きさや画像を持ち越さない）。
      await tab.goto(`${serverUrl}__og-episode.html`);
      await tab.waitForFunction(() => window.__ogReady, null, { timeout: 30000 });
      await tab.evaluate((data) => window.__og(data), { title, number, date, sky, ryopon, mui });
      const jpg = await tab.screenshot({ type: 'jpeg', quality: QUALITY, clip: { x: 0, y: 0, ...OG_SIZE } });
      writeFileSync(file, jpg);
    },
  };
}

// ---------- コマンドとして使うとき（作り直し・公開済みの回に足す） ----------
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2);
  const at = args.indexOf('--chars-dir');
  const charsDir = resolve(at >= 0 ? args[at + 1] : join(ROOT, 'public', '_sample', 'chars'));
  const dirs = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--chars-dir').map((d) => resolve(d));
  if (!dirs.length) {
    console.error('使い方: node tools/episode-og.mjs <回のフォルダ>... [--chars-dir <フォルダ>]');
    process.exit(2);
  }
  // 窓の景色は、その回のエンジンの背景で描く（回の画面とそろえる）。エンジンごとに描く道具を開く。
  const byEngine = new Map();
  for (const dir of dirs) {
    const file = join(dir, 'episode.json');
    if (!existsSync(file)) throw new Error(`${file} がありません`);
    const episode = JSON.parse(readFileSync(file, 'utf8'));
    const list = byEngine.get(episode.engine) ?? [];
    list.push({ dir, episode });
    byEngine.set(episode.engine, list);
  }
  for (const [engine, list] of byEngine) {
    const stills = await openStillRenderer(charsDir, engine);
    try {
      for (const { dir, episode } of list) {
        const spec = episode.tracks?.scene?.[0]?.procedural ?? { kind: 'valley' };
        mkdirSync(join(dir, 'img'), { recursive: true });
        await stills.og(spec, episode.date, { title: episode.title, number: episode.number }, dir);
        console.log(`書きました: ${join(dir, 'img', 'og.jpg')}`);
      }
    } finally {
      await stills.close();
    }
  }
}
