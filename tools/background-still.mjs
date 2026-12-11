// 背景の静止画を、エンジンと同じシェーダから書き出す（tasks/14、docs/engine-design.md の「背景の描き方」）。
// 画面なしの Chrome でエンジンの ProceduralBackground を動かし、次の2枚を作る。
// - img/bg.webp: WebGL が使えないとき用の背景。3000×3000 で、舞台（横 1000）の左上が (1000, 800) に来る。
// - img/thumb.jpg: 窓の外の景色だけの 640×360。アーカイブのサムネイルに使う。
// - img/og.jpg: 回ごとの共有用の画像（1200×630。tools/episode-og.mjs）。render に回の情報（題名、番号、台本の share）を渡したときだけ。
// 生成ツール（tools/make-episode.mjs）とサンプル回（tools/make-sample.mjs）が使う。Chrome を1回立てて、何回分でも描ける。
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launchChrome, startServer } from './browser.mjs';
import { ENGINE_URL, checkEngine, engineFile } from './engine.mjs';
import { episodeOgPage, openOgTab } from './episode-og.mjs';
import { drawOgArt } from './og-art.mjs';

export const STILL_SIZE = 3000;
export const STILL_STAGE = [1000, 800, 1000];
export const THUMB = [640, 360];

/**
 * エンジンの背景だけを読み込むページを出す vite のプラグイン。
 * engineHash を渡すと、回が指す固定のエンジン（engines/<ハッシュ>/engine.js）の背景で描く（回の画面と静止画の絵をそろえる）。
 * 省くと作業中のソース（見本の回）。
 */
const stillPage = (engineHash) => ({
  name: 'tani-radio-still',
  configureServer(server) {
    if (engineHash) {
      server.middlewares.use(`/engine/${engineHash}/engine.js`, (_req, res) => {
        res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
        res.end(readFileSync(engineFile(engineHash)));
      });
    }
    const from = engineHash
      ? `import { ProceduralBackground, shadowsFor } from '/engine/${engineHash}/engine.js';`
      : `import { ProceduralBackground } from '/src/engine/background.ts';
import { shadowsFor } from '/src/engine/stage.ts';`;
    server.middlewares.use('/__still.html', (_req, res) => {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.end(`<!doctype html><meta charset="utf-8"><script type="module">
${from}
window.__still = (spec, date, rigs, size, stage, thumb) => {
  const bg = ProceduralBackground.create();
  if (!bg) throw new Error('WebGL が使えません');
  const webp = bg.still(spec, date, size, stage, shadowsFor(rigs));
  const jpg = bg.snapshot(spec, date, thumb[0], thumb[1]);
  bg.destroy();
  return { webp, jpg };
};
window.__ready = true;
</script>`);
    });
  },
});

/**
 * 静止画を描く道具を用意する。charsDir は rig.json のあるフォルダ（足元の影の位置を、立ち絵の大きさから決める）。
 * 返り値の render(spec, date, outDir, og) で outDir/img/ に2枚を書き、close で片付ける。
 * info（{ title, number, share }）を渡すと、回ごとの共有用の画像（img/og.jpg）も書く。og(date, info, outDir) はそれだけを書く。
 * share は台本の share（{ hook, art }）。art があれば ComfyUI で物の絵を描く。og は episode.json に持たせる share
 * （{ hook, art, alt }。alt は og:image:alt に使う文）を返す。
 */
export async function openStillRenderer(charsDir, engineUrl) {
  const engineHash = engineUrl === undefined ? undefined : ENGINE_URL.exec(engineUrl)?.[1];
  if (engineUrl !== undefined && !engineHash) throw new Error(`エンジンの URL が正しくありません（${engineUrl}）`);
  const problem = engineHash && checkEngine(engineHash);
  if (problem) throw new Error(problem);
  const rigs = Object.fromEntries(['ryopon', 'mui'].map((who) => {
    const rig = JSON.parse(readFileSync(join(charsDir, who, 'rig.json'), 'utf8'));
    return [who, { width: rig.width, height: rig.height }];
  }));
  const server = await startServer({ plugins: [stillPage(engineHash), episodeOgPage] });
  let browser;
  try {
    browser = await launchChrome({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    const page = await browser.newPage();
    page.on('pageerror', (error) => console.error(`背景の書き出しのページのエラー: ${error.message}`));
    await page.goto(`${server.url}__still.html`);
    await page.waitForFunction(() => window.__ready, null, { timeout: 30000 });
    const ogTab = await openOgTab(browser, server.url, charsDir);
    const og = async (date, { title, number, share = {} }, outDir, log = console.log) => {
      const art = share.art ? await drawOgArt(share.art, date, log) : undefined;
      mkdirSync(join(outDir, 'img'), { recursive: true });
      const result = await ogTab.draw({ date, number, title, hook: share.hook, art }, join(outDir, 'img', 'og.jpg'));
      if (result.hookSource !== 'hook' && share.hook) log(`  共有用の画像: つかみ（${share.hook.join('／')}）が決まりに合わないので、${result.hookSource === 'title' ? '題名' : '番組名'}で描きました`);
      for (const problem of result.problems) log(`  警告 共有用の画像: ${problem}`);
      return { ...(share.hook ? { hook: share.hook } : {}), ...(share.art ? { art: share.art } : {}), alt: result.alt };
    };
    return {
      og,
      async render(spec, date, outDir, info, log) {
        const { webp, jpg } = await page.evaluate(({ spec, date, rigs, size, stage, thumb }) => window.__still(spec, date, rigs, size, stage, thumb), { spec, date, rigs, size: STILL_SIZE, stage: STILL_STAGE, thumb: THUMB });
        const decode = (url) => Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
        mkdirSync(join(outDir, 'img'), { recursive: true });
        writeFileSync(join(outDir, 'img', 'bg.webp'), decode(webp));
        writeFileSync(join(outDir, 'img', 'thumb.jpg'), decode(jpg));
        const share = info ? await og(date, info, outDir, log) : undefined;
        return { background: 'img/bg.webp', thumbnail: 'img/thumb.jpg', ...(share ? { og: 'img/og.jpg', share } : {}) };
      },
      async close() {
        await browser.close();
        await server.close();
      },
    };
  } catch (error) {
    await browser?.close();
    await server.close();
    throw new Error(`背景の静止画を書き出せません（${error.message}）。Chrome が要ります（環境変数 CHROME_PATH で場所を変えられる）`, { cause: error });
  }
}
