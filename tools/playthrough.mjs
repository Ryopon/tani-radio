// 通し再生テスト。1回分を画面なしの Chrome で、音を消して最後まで早送りで再生し、再生できる回かを確かめる（tasks/08）。
// 公開前チェック（tasks/09）からも呼ぶ。仕組みは tools/record.mjs と同じ（tools/browser.mjs）。
//
// 使い方: node tools/playthrough.mjs <回のフォルダ> [--fallback] [--rate 16]
//   回のフォルダは、episode.json と audio.mp3 などがあるフォルダ（tools/make-episode.mjs の出力）。
//   --fallback を付けると、その回だけの仕掛けが壊れていたときに、custom トラックを空にした通常版の episode.json を
//   書いて custom/ を消し、もう一度通す。
//
// 終了コード: 0 合格、2 仕掛けを外した通常版に切り替えて合格、1 不合格（再生できない回）。
//
// 確かめること:
// - ページのエラー、コンソールのエラー（仕掛けの枠の中も含む。CSP の違反もここに出る）
// - 音声を読めるか、再生が始まるか、音声の長さが episode.json の duration と1秒以上違わないか
// - 仕掛けの区間の頭・途中・少し戻した位置へ移っても壊れないか、タップを受ける仕掛けは枠を押しても壊れないか
// - 1秒を超えて画面が止まる処理がないか（仕掛けの枠の中も見る）
// - 外（localhost 以外）へのリクエストがないか
// - 全体が決まった時間内に終わるか（仕掛けの無限ループで止まったときも、ここで打ち切って不合格にする）
// - 早送りで最後まで流して、時間内に「おしまい」の帯が出るか
import { createReadStream, existsSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { launchChrome, startServer, trackProgramAudio } from './browser.mjs';

const TYPES = { '.json': 'application/json', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.js': 'text/javascript' };
const SITE_CHARS = resolve(import.meta.dirname, '..', 'local', 'site', 'chars');
/** 回ごとに固定したエンジン（tools/engine.mjs）。本番の /engine/<ハッシュ>/ と同じ形で出す。出したもの（engines/）になければ、試しに作ったもの（local/engine-builds/）。 */
const ENGINES = resolve(import.meta.dirname, '..', 'engines');
const TRIAL_ENGINES = resolve(import.meta.dirname, '..', 'local', 'engine-builds');
const enginesFor = (path) => (existsSync(join(ENGINES, path.slice('/engine/'.length))) ? ENGINES : TRIAL_ENGINES);
const LONG_TASK = 1000; // これより長く画面が止まったら失敗（ミリ秒）

/** 回のフォルダを /_check/ep/<日付>/ に、その1回だけの一覧を /_check/episodes.json に出す vite のプラグイン。Range に対応する。 */
function checkSite(dir, episode) {
  const root = resolve(dir);
  const list = [{ date: episode.date, number: episode.number, title: episode.title, duration: episode.duration, public: true, scene: episode.tracks?.scene?.[0]?.procedural }];
  const prefix = `/_check/ep/${episode.date}/`;
  return {
    name: 'tani-radio-check',
    // 見本の一覧の代わりにこの回だけの一覧を読ませる。data-dev-engine を外し、回が指すエンジン（なければ殻の LEGACY_ENGINE）で再生する。
    transformIndexHtml: (html) => html
      .replace('data-episodes="/_sample/episodes.json"', 'data-episodes="/_check/episodes.json"')
      .replace('data-episode-base="/_sample/ep/"', 'data-episode-base="/_check/ep/"')
      .replace(/\s+data-dev-engine(="[^"]*")?(?=[\s>])/, ''),
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = decodeURIComponent((req.url ?? '').split('?')[0]);
        if (path === '/_check/episodes.json') {
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(list));
          return;
        }
        // その回のフォルダと、本番の形のキャラクター素材（local/site/chars/。tools/site-assets.mjs が置く）、エンジン（engines/）を出す。
        const mount = [[prefix, root], ['/chars/', SITE_CHARS], ['/engine/', enginesFor(path)]].find(([p]) => path.startsWith(p));
        if (!mount) return next();
        const file = normalize(join(mount[1], path.slice(mount[0].length)));
        if (!file.startsWith(mount[1] + sep) || !existsSync(file) || !statSync(file).isFile()) {
          res.statusCode = 404;
          res.end();
          return;
        }
        const size = statSync(file).size;
        res.setHeader('Content-Type', TYPES[extname(file)] ?? 'application/octet-stream');
        res.setHeader('Accept-Ranges', 'bytes');
        const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
        if (range) {
          const start = range[1] ? Number(range[1]) : size - Number(range[2]);
          const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
          res.statusCode = 206;
          res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`);
          res.setHeader('Content-Length', String(end - start + 1));
          createReadStream(file, { start, end }).pipe(res);
          return;
        }
        res.setHeader('Content-Length', String(size));
        createReadStream(file).pipe(res);
      });
    },
  };
}

/** 1回通す。{ problems, customErrors } を返す。 */
async function playthrough(dir, { rate = 16, log = console.log } = {}) {
  const episode = JSON.parse(readFileSync(join(dir, 'episode.json'), 'utf8'));
  const problems = [];
  const server = await startServer({ plugins: [checkSite(dir, episode)] });
  const browser = await launchChrome();
  // 全体の見張り。仕掛けの無限ループでページが止まると evaluate が戻らないので、時間が来たらブラウザごと閉じる。
  const segments = episode.tracks?.custom?.length ?? 0;
  const budget = ((episode.duration / rate) + segments * 12 + 90) * 1000;
  let timedOut = false;
  const watchdog = setTimeout(() => {
    timedOut = true;
    void browser.close();
  }, budget);
  try {
    return await run();
  } catch (error) {
    if (!timedOut) throw error;
    problems.push(`決まった時間（${Math.round(budget / 1000)}秒）内に終わりませんでした。ページが止まっています（仕掛けの無限ループなど）`);
    return { problems, customErrors: [], hung: true };
  } finally {
    clearTimeout(watchdog);
    await browser.close().catch(() => {});
    await server.close();
  }

  async function run() {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ja-JP' });
    const page = await context.newPage();
    page.on('pageerror', (error) => problems.push(`ページのエラー: ${error.message}`));
    page.on('console', (message) => {
      if (message.type() === 'error') problems.push(`コンソールのエラー: ${message.text().slice(0, 300)}`);
    });
    await trackProgramAudio(page);
    // 外へのリクエストは、仕掛けが抜け出そうとした印になる。
    const external = new Set();
    page.on('request', (request) => {
      const url = request.url();
      if (!/^(https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/|data:|blob:|about:)/.test(url)) external.add(url.slice(0, 120));
    });
    await page.addInitScript((limit) => {
      window.__longTasks = [];
      try {
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) if (entry.duration > limit) window.__longTasks.push(Math.round(entry.duration));
        }).observe({ type: 'longtask', buffered: true });
      } catch {
        /* longtask を数えられないブラウザでは見ない */
      }
    }, LONG_TASK);

    await page.goto(`${server.url}ep/${episode.date}/`);
    const play = page.locator('.btn-play');
    await play.waitFor({ state: 'visible', timeout: 20000 });
    // URL を直接開くと、プレイヤーが自分で再生を始める（ブラウザに止められたら、再生を促す面を出す）。
    // 鳴っているときに再生ボタンを押すと止めてしまうので、始まっていないときだけ押す。
    await page.waitForFunction(() => window.__programAudio && !window.__programAudio.paused, null, { timeout: 5000 }).catch(() => {});
    if (!(await page.evaluate(() => !!window.__programAudio && !window.__programAudio.paused))) {
      const prompt = page.locator('.start-play');
      await ((await prompt.isVisible()) ? prompt : play).click();
    }
    try {
      await page.waitForFunction(() => window.__programAudio && !window.__programAudio.paused && Number.isFinite(window.__programAudio.duration), null, { timeout: 20000 });
    } catch {
      const state = await page.evaluate(() => ({ error: window.__programAudio?.error?.code ?? null, src: window.__programAudio?.currentSrc ?? '' }));
      problems.push(`再生が始まりませんでした（音声を読めないか、再生ボタンが効きません。MediaError ${state.error ?? 'なし'}、${state.src.split('/').pop() || '音声なし'}）`);
      return { problems, customErrors: [] };
    }
    const audioDuration = await page.evaluate(() => window.__programAudio.duration);
    if (Math.abs(audioDuration - episode.duration) > 1) problems.push(`音声の長さ（${audioDuration.toFixed(1)}秒）が episode.json の duration（${episode.duration}秒）と合いません`);
    log(`  再生を始めました（${Math.round(audioDuration)}秒）`);
    // 開発サーバーの最初の読み込み（変換）で止まった分は数えない。ここからの止まりだけを見る。
    await page.waitForTimeout(1000);
    await page.evaluate(() => { window.__longTasks = []; });

    const seek = (t) => page.evaluate((to) => { window.__programAudio.currentTime = to; }, t);
    for (const seg of episode.tracks?.custom ?? []) {
      log(`  仕掛け ${seg.module}（${seg.start}〜${seg.end}秒）`);
      const mid = (seg.start + seg.end) / 2;
      // 区間の頭へ移り、枠が出る（mount）か、仕掛けのエラーが記録されるまで待つ。どちらも来なければ仕掛けの問題。
      await seek(seg.start + 0.2);
      const settled = await page
        .waitForFunction((module) => [...(document.querySelector('.player-frame > div')?.shadowRoot?.querySelectorAll('iframe.custom-frame') ?? [])].some((f) => f.style.visibility === 'visible') || (window.__taniRadio?.customErrors ?? []).some((e) => e.module === module), seg.module, { timeout: 7000 })
        .then(() => true, () => false);
      if (!settled) problems.push(`仕掛け ${seg.module} が、区間に入っても始まりませんでした`);
      for (const t of [mid, Math.max(seg.start, mid - 1)]) {
        await seek(t);
        await page.waitForTimeout(1500);
      }
      if (seg.interactive) {
        const frame = page.locator('iframe.custom-frame');
        if (await frame.count()) {
          const box = await frame.first().boundingBox();
          if (box) for (const [fx, fy] of [[0.5, 0.4], [0.3, 0.6]]) await page.mouse.click(box.x + box.width * fx, box.y + box.height * fy);
          await page.waitForTimeout(800);
        }
      }
      await seek(seg.end + 0.5); // 区間の外へ飛ぶ
      await page.waitForTimeout(500);
    }

    // 頭から早送りで最後まで流す。
    await seek(0);
    await page.evaluate((r) => { window.__programAudio.playbackRate = r; void window.__programAudio.play(); }, rate);
    const limit = (episode.duration / rate) * 1000 + 30000;
    try {
      await page.locator('.ending').waitFor({ state: 'visible', timeout: limit });
    } catch {
      const at = await page.evaluate(() => window.__programAudio?.currentTime ?? -1);
      problems.push(`時間内に最後まで再生できませんでした（${Math.round(at)}秒の位置で止まっています）`);
    }
    // 長く止まった処理は、親のページと仕掛けの枠の両方で数える（枠は別のプロセスで動くことがある）。
    const longTasks = [];
    for (const frame of page.frames()) longTasks.push(...(await frame.evaluate(() => window.__longTasks ?? []).catch(() => [])));
    if (external.size) problems.push(`外へのリクエストがありました: ${[...external].slice(0, 3).join('、')}`);
    if (longTasks.length) problems.push(`画面が長く止まりました（${longTasks.slice(0, 5).join('、')}ミリ秒）`);
    const customErrors = await page.evaluate(() => window.__taniRadio?.customErrors ?? []);
    return { problems, customErrors };
  }
}

/** 仕掛けを外した通常版にする（episode.json の custom を消し、custom/ を消す）。 */
function dropCustom(dir) {
  const file = join(dir, 'episode.json');
  const episode = JSON.parse(readFileSync(file, 'utf8'));
  delete episode.tracks.custom;
  writeFileSync(file, JSON.stringify(episode, null, 1));
  rmSync(join(dir, 'custom'), { recursive: true, force: true });
}

const report = ({ problems, customErrors }) => {
  for (const p of problems) console.error(`  ${p}`);
  for (const e of customErrors) console.error(`  仕掛け ${e.module}: ${e.kind} ${e.message}`);
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2);
  const dir = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--rate');
  const rate = Number(args[args.indexOf('--rate') + 1]) || 16;
  if (!dir || !existsSync(join(dir, 'episode.json'))) {
    console.error('使い方: node tools/playthrough.mjs <回のフォルダ> [--fallback] [--rate 16]');
    process.exit(1);
  }
  try {
    // 枠のページが、その元のスクリプトから作ったものと合っているか（作り直し忘れや、公開後の書き換えを見つける）。
    try {
      execFileSync(process.execPath, [join(import.meta.dirname, 'make-frame.mjs'), '--check'], { stdio: 'inherit' });
    } catch {
      process.exit(1);
    }
    console.log(`${dir} を通して再生します`);
    const first = await playthrough(dir, { rate });
    // 仕掛けのある回は、問題の種類によらず、仕掛けを外した通常版で通し直せる（仕掛けが原因のエラーは、
    // 枠の中のコンソール、CSP の違反、長く止まる処理、時間切れなど、customErrors に入らない形でも出るため）。
    const hasCustom = (JSON.parse(readFileSync(join(dir, 'episode.json'), 'utf8')).tracks?.custom ?? []).length > 0;
    if (!first.problems.length && !first.customErrors.length) {
      console.log('合格しました');
      process.exit(0);
    }
    console.error('通し再生で問題が見つかりました');
    report(first);
    if (!args.includes('--fallback') || !hasCustom) process.exit(1);
    console.log('仕掛けを外した通常版にして、もう一度通します');
    dropCustom(dir);
    const second = await playthrough(dir, { rate });
    if (second.problems.length || second.customErrors.length) {
      console.error('通常版でも問題があります');
      report(second);
      process.exit(1);
    }
    console.log('通常版で合格しました（仕掛けは外しました）');
    process.exit(2);
  } catch (error) {
    console.error(`通し再生テストを続けられませんでした: ${error.message}`);
    process.exit(1);
  }
}
