// ミニゲーム（game/build/web/、npm run game:build で作る）を R2 に上げる。サイトの /game/ で遊べるようになる。
//
// 使い方: node tools/publish-game.mjs [--local]
//   --local  wrangler dev の手元の R2 に上げる（試し）。付けなければ本物の R2（--remote）
//
// - Godot の本体（index.wasm）は 30MB を超え、Worker の静的アセットの上限（1ファイル 25MiB）に入らないので、R2 に置く。
// - ファイルは中身のハッシュ名のフォルダ（game/<ハッシュ>/）に置き、最後に game/current.json をそのハッシュに向ける。
//   Worker は /game/ を /game/<ハッシュ>/ へ転送する。一度上げたフォルダは書き換えない（長くキャッシュしてよい）。
// - Godot の index.html は、見た目とスクリプトをページの中に書いている。ページの CSP を 'self' だけにできるよう、
//   ここで boot.css と boot.js に出す。
// - ゲームのスクリプトはこのサイトの権限で動くので、game/ にコミットしていない変更があるときは上げない
//   （レビューしていないものを置かないように。tools/publish.mjs のエンジンと同じ考え方）。
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const BUILD = join(ROOT, 'game', 'build', 'web');
const OUT = join(ROOT, 'local', 'site', 'game');
const BUCKET = 'tani-radio';
const WRANGLER = join(ROOT, 'node_modules', 'wrangler', 'bin', 'wrangler.js');
const local = process.argv.includes('--local');

/** 上げるファイルと型。Worker（worker/index.js の GAME_FILES）が返すのもこれだけ。 */
const FILES = {
  'index.html': 'text/html; charset=utf-8',
  'boot.css': 'text/css; charset=utf-8',
  'boot.js': 'text/javascript; charset=utf-8',
  'index.js': 'text/javascript; charset=utf-8',
  'index.audio.worklet.js': 'text/javascript; charset=utf-8',
  'index.audio.position.worklet.js': 'text/javascript; charset=utf-8',
  'index.wasm': 'application/wasm',
  'index.pck': 'application/octet-stream',
  'index.png': 'image/png',
  'index.icon.png': 'image/png',
  'index.apple-touch-icon.png': 'image/png',
};

function fail(message) {
  console.error(message);
  process.exit(1);
}

function readDotEnv(names) {
  const file = join(ROOT, '.env');
  const values = {};
  if (!existsSync(file)) return values;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (m && names.includes(m[1])) values[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  return values;
}
// 無人で上げるときの API トークン（tasks/16 の「秘密情報」）。なければ wrangler login のログインで動く。
const ENV = { ...process.env, ...readDotEnv(['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID']) };

function put(key, file, type) {
  const result = spawnSync(process.execPath, [WRANGLER, 'r2', 'object', 'put', `${BUCKET}/${key}`, '--file', file, '--content-type', type, local ? '--local' : '--remote'], {
    cwd: ROOT,
    encoding: 'utf8',
    env: ENV,
  });
  if (result.status !== 0) fail(`${key} を上げられませんでした\n${result.stdout ?? ''}${result.stderr ?? ''}`);
  console.log(`  上げた ${key}`);
}

if (!existsSync(join(BUILD, 'index.html'))) fail('game/build/web/ がありません。先に npm run game:build で書き出してください');
if (spawnSync('git', ['diff', '--quiet', 'HEAD', '--', 'game'], { cwd: ROOT }).status !== 0) {
  fail('game/ にコミットしていない変更があります。コミットして書き出し直してから上げてください');
}

// index.html の中の <style> と <script> を外に出す。
let html = readFileSync(join(BUILD, 'index.html'), 'utf8');
const style = /<style>([\s\S]*?)<\/style>/.exec(html);
const script = /<script>([\s\S]*?)<\/script>/.exec(html);
if (!style || !script) fail('index.html の形が想定と違います（<style> と <script> が1つずつあるはず）');
html = html.replace(style[0], '<link rel="stylesheet" href="boot.css" />').replace(script[0], '<script src="boot.js"></script>').replace('<html lang="en">', '<html lang="ja">');
if (/<script>|<style>|\son[a-z]+=/i.test(html)) fail('index.html にページの中のスクリプトか見た目が残っています');

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'index.html'), html);
writeFileSync(join(OUT, 'boot.css'), style[1]);
writeFileSync(join(OUT, 'boot.js'), script[1]);
const hash = createHash('sha256');
const paths = {};
for (const name of Object.keys(FILES).sort()) {
  const file = existsSync(join(OUT, name)) ? join(OUT, name) : join(BUILD, name);
  if (!existsSync(file)) fail(`${name} がありません`);
  hash.update(name).update('\0').update(readFileSync(file));
  paths[name] = file;
}
const id = hash.digest('hex').slice(0, 16);

console.log(`ゲームを上げます（${local ? '手元の R2' : '本物の R2'}、game/${id}/）`);
for (const [name, file] of Object.entries(paths)) put(`game/${id}/${name}`, file, FILES[name]);
const current = join(OUT, 'current.json');
writeFileSync(current, JSON.stringify({ id, at: new Date().toISOString() }) + '\n');
put('game/current.json', current, 'application/json');
console.log(`上げました。/game/ で遊べます（game/${id}/）`);
