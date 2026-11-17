// 画面なしの Chrome でサイトを動かす道具。録画（tools/record.mjs）と通し再生テスト（tools/playthrough.mjs）で共通に使う。
// - 開発サーバー（vite）をスクリプトの中で立てる。plugins で、テスト用の配り方を足せる。
// - インストール済みの Chrome を playwright-core で画面なしで動かす。場所は環境変数 CHROME_PATH で変えられる。
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const ROOT = join(import.meta.dirname, '..');

/**
 * 開発サーバーを立てる。返り値の url がサイトの頭、close で止める。
 * ファイルの監視はしない（Windows では、監視がフォルダをつかんで、生成ツールのフォルダの名前の変更が EPERM で失敗するため）。
 */
export async function startServer({ plugins = [] } = {}) {
  const server = await createServer({ root: ROOT, logLevel: 'warn', plugins, server: { port: 5190, strictPort: false, watch: null } });
  await server.listen();
  return { url: server.resolvedUrls.local[0], close: () => server.close() };
}

/**
 * Chrome を画面なしで立てる。
 * audio: true にすると、タブの音を録れるように --mute-audio を外す（録画用）。既定は音を消したまま。
 */
export function launchChrome({ audio = false, args = [] } = {}) {
  return chromium.launch({
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
    headless: true,
    ...(audio ? { ignoreDefaultArgs: ['--mute-audio'] } : {}),
    args: ['--autoplay-policy=no-user-gesture-required', ...args],
  });
}

/**
 * 番組の音声（new Audio() で作られ、DOM に入らない）を、再生が始まったら window.__programAudio で見られるようにする。
 * ページを開く前に呼ぶ。
 */
export function trackProgramAudio(page) {
  return page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (...rest) {
      window.__programAudio = this;
      return play.apply(this, rest);
    };
  });
}
