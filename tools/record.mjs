// サイトを開いてから番組が終わるまでを、音声つきの動画に録画する。検証用で、録画はリポジトリにもサイトにも入れない。
// アーカイブ画面を少し見せ → 回のカードを押して再生 → 「おしまい」が出たら少し待って止める。
//
// しくみ:
// - 開発サーバー（vite）をこのスクリプトの中で立て、インストール済みの Chrome を playwright-core で画面なしで動かす。
// - 画面と音声を、Chrome のタブの取り込み（getDisplayMedia の preferCurrentTab）と MediaRecorder で一緒に録る。
//   同じ取り込みで録るので、口パクや字幕と声がずれない。
//   playwright は画面なしの Chrome に --mute-audio を付けるが、これがあるとタブの音が無音で録れるので外す。
//   代わりに suppressLocalAudioPlayback で、録画中の音をスピーカーから出さない。
// - 取り込んだ WebM を ffmpeg で MP4（H.264 / AAC）にする。
//
// 使い方: node tools/record.mjs [--date 2026-11-14] [--out ファイル名.mp4]
//   --date を省くと、アーカイブの一番上のカードを押す。
//   --out を省くと local/recordings/<日付>-<時刻>.mp4 に書き出す（.gitignore 済み）。
//   Chrome の場所は環境変数 CHROME_PATH で変えられる（既定は playwright の channel: 'chrome' が探す場所）。
//   サンプル回は先に `npm run sample` で作っておく（`npm run record` はまとめて行う）。
import { execFileSync, spawnSync } from 'node:child_process';
import { createWriteStream, mkdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const option = (name) => {
  const at = args.indexOf(name);
  return at >= 0 ? args[at + 1] : undefined;
};
const DATE = option('--date');
const now = new Date();
const pad = (n) => String(n).padStart(2, '0');
const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;

// 390×844 は ui-design.md の基準の画面。2倍の解像度で録る。
const VIEW = { width: 390, height: 844 };
const SCALE = 2;
const ARCHIVE_HOLD = 3; // 押す前にアーカイブ画面を見せる秒数
const ENDING_HOLD = 3; // 「おしまい」が出てから止めるまでの秒数

const server = await createServer({ root: ROOT, logLevel: 'warn', server: { port: 5190, strictPort: false } });
await server.listen();
const site = server.resolvedUrls.local[0];

const browser = await chromium.launch({
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
  headless: true,
  ignoreDefaultArgs: ['--mute-audio'],
  args: ['--auto-accept-this-tab-capture', '--autoplay-policy=no-user-gesture-required'],
});

let exitCode = 0;
const webm = join(ROOT, 'local', 'recordings', `.capture-${stamp}.webm`);
try {
  const context = await browser.newContext({ viewport: VIEW, deviceScaleFactor: SCALE, locale: 'ja-JP' });
  const page = await context.newPage();
  page.on('pageerror', (error) => console.error(`ページのエラー: ${error.message}`));

  // 番組の音声（new Audio() で作られ、DOMに入らない）を後から見つけられるようにする。
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (...rest) {
      window.__programAudio = this;
      return play.apply(this, rest);
    };
  });

  mkdirSync(dirname(webm), { recursive: true });
  const file = createWriteStream(webm);
  await page.exposeFunction('__recordChunk', (base64) => {
    file.write(Buffer.from(base64, 'base64'));
  });

  await page.goto(site);
  const card = DATE ? page.locator(`.card[data-date="${DATE}"]`) : page.locator('.card').first();
  await card.waitFor({ state: 'visible', timeout: 15000 });
  await card.scrollIntoViewIfNeeded(); // 録画中に一覧が飛ばないよう、押すカードを先に見える位置へ
  await page.waitForTimeout(800); // 一覧の表示の動きが落ち着くのを待つ

  // getDisplayMedia は押す操作の中で呼ぶ必要があるので、キーを押したときに始める。
  await page.evaluate(
    ({ width, height }) => {
      const start = async (event) => {
        if (event.key !== 'F9') return;
        window.removeEventListener('keydown', start, true);
        event.stopImmediatePropagation();
        try {
          const stream = await navigator.mediaDevices.getDisplayMedia({
            video: { width: { ideal: width }, height: { ideal: height }, frameRate: { ideal: 30, max: 30 } },
            audio: { suppressLocalAudioPlayback: true, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
            preferCurrentTab: true,
            selfBrowserSurface: 'include',
            surfaceSwitching: 'exclude',
            systemAudio: 'exclude',
          });
          const [audioTrack] = stream.getAudioTracks();
          if (!audioTrack) throw new Error('タブの音声を取り込めませんでした');
          const recorder = new MediaRecorder(stream, {
            mimeType: 'video/webm;codecs=vp9,opus',
            videoBitsPerSecond: 8_000_000,
            audioBitsPerSecond: 192_000,
          });
          let sending = Promise.resolve();
          recorder.ondataavailable = (e) => {
            if (!e.data.size) return;
            sending = sending.then(
              () =>
                new Promise((done) => {
                  const reader = new FileReader();
                  reader.onload = () => {
                    // data URL の型に「codecs=vp9,opus」とカンマが入るので、「base64,」の後ろを取る。
                    const url = String(reader.result);
                    window.__recordChunk(url.slice(url.indexOf('base64,') + 7)).then(done, done);
                  };
                  reader.readAsDataURL(e.data);
                }),
            );
          };
          window.__stopRecording = () =>
            new Promise((done) => {
              recorder.onstop = () => {
                stream.getTracks().forEach((t) => t.stop());
                sending.then(done);
              };
              recorder.stop();
            });
          recorder.start(1000);
          const video = stream.getVideoTracks()[0].getSettings();
          const suppressed = audioTrack.getSettings().suppressLocalAudioPlayback;
          window.__recordState = `recording ${video.width}x${video.height}、音声あり、スピーカー${suppressed ? 'から出さない' : 'からも出る'}`;
        } catch (error) {
          window.__recordState = `error: ${error}`;
        }
      };
      window.addEventListener('keydown', start, true);
    },
    { width: VIEW.width * SCALE, height: VIEW.height * SCALE },
  );
  await page.keyboard.press('F9');
  await page.waitForFunction(() => window.__recordState, null, { timeout: 10000 });
  const state = await page.evaluate(() => window.__recordState);
  if (state.startsWith('error')) throw new Error(`録画を始められませんでした（${state}）`);
  console.log(`録画を始めました（${state}）`);

  await page.waitForTimeout(ARCHIVE_HOLD * 1000);
  await card.click();
  await page.waitForFunction(
    () => window.__programAudio && !window.__programAudio.paused && Number.isFinite(window.__programAudio.duration),
    null,
    { timeout: 15000 },
  );
  const duration = await page.evaluate(() => window.__programAudio.duration);
  console.log(`再生を始めました（${Math.round(duration)}秒の回）。終わるまで待ちます`);

  await page.locator('.ending').waitFor({ state: 'visible', timeout: (duration + 60) * 1000 });
  await page.waitForTimeout(ENDING_HOLD * 1000);
  await page.evaluate(() => window.__stopRecording());
  await new Promise((done) => file.end(done));

  const out = resolve(option('--out') ?? join(ROOT, 'local', 'recordings', `${DATE ?? 'latest'}-${stamp}.mp4`));
  mkdirSync(dirname(out), { recursive: true });
  execFileSync('ffmpeg', [
    '-v', 'error', '-y', '-i', webm,
    // 取り込みの最初の1フレームだけ等倍の大きさで来ることがあるので、出力の大きさを決めておく。
    '-vf', `scale=${VIEW.width * SCALE}:${VIEW.height * SCALE},fps=30`,
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out,
  ]);
  rmSync(webm, { force: true });

  // 音声が無音で録れていたら知らせる（Chrome の起動の仕方が変わったときなど）。
  const { stderr } = spawnSync('ffmpeg', ['-v', 'info', '-i', out, '-map', '0:a', '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' });
  const loudest = Number(/max_volume: (-?[\d.]+)/.exec(stderr)?.[1] ?? -Infinity);
  if (loudest < -60) console.warn(`音声がほぼ無音です（最大 ${loudest} dB）`);
  console.log(`録画しました: ${out}`);
} catch (error) {
  console.error(String(error));
  exitCode = 1;
} finally {
  await browser.close();
  await server.close();
}
process.exit(exitCode);
