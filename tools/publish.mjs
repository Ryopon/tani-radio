// 公開の道具（tasks/16）。公開前のチェックに合格した回だけを R2 に上げ、一覧（episodes.json）に足す。
//
// 使い方:
//   node tools/publish.mjs <日付> [--local]          その回を公開する
//   node tools/publish.mjs <日付> --unpublish [--local]   その回を非公開にする（一覧の public を false にする。Worker がその回のファイルを 404 にする）
//   node tools/publish.mjs og <画像> [--local]          共有用の画像（OGP、1200×630 の PNG）を R2 の og.png に置く。Worker が /og.png で返す
//   node tools/publish.mjs engines [--local]            engines/ のエンジン（出してコミットしたもの）のうち、まだ上げていないものを R2 の engine/<ハッシュ>/ に上げる
//                                                       （殻の LEGACY_ENGINE は、殻をデプロイする前にこれで上げる。docs/release.md）
//   --local  wrangler dev の手元の R2 に上げる（試し）。付けなければ本物の R2（--remote）
//
// 本物の R2 に新しく公開できたら、.env の DISCORD_WEBHOOK_URL に告知を送る（tools/announce.mjs）。上げ直しと --local では送らない。
//
// 一度上げた回のファイルは書き換えない（docs/engine-design.md の柱3）。キャラクター素材は中身のハッシュ名のフォルダに置くので、
// 同じものは二度上げない。上げたキーは local/site/uploaded-<local|remote>.json に残す。
// エンジン（engines/<ハッシュ>/engine.js、tools/engine.mjs）も同じ。上げる前に、中身がハッシュと合うかを確かめる
// （Worker は engine.js をこのサイトの権限で動くスクリプトとして返すので、ここが関門になる）。
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { announce } from './announce.mjs';
import { setStatus } from './history.mjs';
import { isDate } from './script.mjs';
import { ENGINES_DIR, ENGINE_URL, checkEngine, engineFile } from './engine.mjs';
import { SITE_DIR, ensureSiteDir, siteFiles } from './site-assets.mjs';

const ROOT = join(import.meta.dirname, '..');
const BUCKET = 'tani-radio';
const WRANGLER = join(ROOT, 'node_modules', 'wrangler', 'bin', 'wrangler.js');
const TYPES = { json: 'application/json', mp3: 'audio/mpeg', webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png', svg: 'image/svg+xml', js: 'text/plain' };
/** エンジンのファイルの R2 のキー。Worker はこの形のキーだけを text/javascript で返す。 */
const engineKey = (hash) => `engine/${hash}/engine.js`;

const args = process.argv.slice(2);
const date = args.find((a) => !a.startsWith('--'));
const local = args.includes('--local');
const target = local ? 'local' : 'remote';
const uploadedFile = join(SITE_DIR, `uploaded-${target}.json`);
const listFile = join(SITE_DIR, local ? 'episodes.local.json' : 'episodes.json');

function fail(message) {
  console.error(`公開を止めました: ${message}`);
  process.exit(1);
}

function writeJson(file, data) {
  const tmp = `${file}.tmp-${process.pid}`;
  writeFileSync(tmp, `${JSON.stringify(data, null, 1)}\n`);
  renameSync(tmp, file);
}

function readJson(file, fallback) {
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : fallback;
}

/** リポジトリ直下の .env（.gitignore 済み、毎朝の AI は読めない）から、決めた名前の値だけを読む。 */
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
const DOT_ENV = readDotEnv(['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID', 'DISCORD_WEBHOOK_URL']);

// 無人で公開するときの API トークン（tasks/16 の「秘密情報」）。CLOUDFLARE_API_TOKEN と CLOUDFLARE_ACCOUNT_ID だけを wrangler に渡す。
// なければ wrangler login のログインで動く。
const ENV = { ...process.env };
for (const name of ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID']) if (DOT_ENV[name]) ENV[name] = DOT_ENV[name];

/** 1つのファイルを R2 に置く。 */
function put(key, file, type = TYPES[key.split('.').pop().toLowerCase()] ?? 'application/octet-stream') {
  const result = spawnSync(process.execPath, [WRANGLER, 'r2', 'object', 'put', `${BUCKET}/${key}`, '--file', file, '--content-type', type, local ? '--local' : '--remote'], {
    cwd: ROOT,
    encoding: 'utf8',
    env: ENV,
  });
  if (result.status !== 0) fail(`${key} を上げられませんでした\n${result.stdout ?? ''}${result.stderr ?? ''}`);
  console.log(`  上げた ${key}`);
}

/** エンジンを1つ上げる（上げてあれば何もしない）。中身がハッシュと合わなければ止める。 */
function putEngine(hash, uploaded) {
  const problem = checkEngine(hash);
  if (problem) fail(problem);
  const key = engineKey(hash);
  if (uploaded.has(key)) return;
  put(key, engineFile(hash), 'text/javascript');
  uploaded.add(key);
  writeJson(uploadedFile, [...uploaded]);
}

function main() {
  if (date === 'engines') {
    ensureSiteDir();
    const uploaded = new Set(readJson(uploadedFile, []));
    const hashes = existsSync(ENGINES_DIR) ? readdirSync(ENGINES_DIR).filter((name) => /^[a-f0-9]{16}$/.test(name)) : [];
    if (!hashes.length) fail('engines/ にエンジンがありません');
    // まとめて上げるのは、コミットして変更のないものだけ（レビューしていない束を、このサイトの権限で動くスクリプトとして置かないように）。
    for (const hash of hashes) {
      const path = `engines/${hash}/engine.js`;
      const tracked = spawnSync('git', ['ls-files', '--error-unmatch', path], { cwd: ROOT }).status === 0;
      const clean = spawnSync('git', ['diff', '--quiet', 'HEAD', '--', path], { cwd: ROOT }).status === 0;
      if (!tracked || !clean) fail(`${path} がコミットされていません。コミットしてから上げてください`);
    }
    for (const hash of hashes) putEngine(hash, uploaded);
    console.log(`エンジンを上げました（${target}、${hashes.length}個。上げてあったものは飛ばしました）`);
    return null;
  }
  if (date === 'og') {
    const file = args.filter((a) => !a.startsWith('--'))[1];
    if (!file || !existsSync(file) || !file.toLowerCase().endsWith('.png')) fail('使い方: node tools/publish.mjs og <画像.png> [--local]');
    put('og.png', file);
    console.log(`共有用の画像を置きました（${target}）`);
    return;
  }
  if (!date || !isDate(date)) fail('使い方: node tools/publish.mjs <YYYY-MM-DD> [--unpublish] [--local]');
  ensureSiteDir();
  const list = readJson(listFile, []);
  const uploaded = new Set(readJson(uploadedFile, []));

  if (args.includes('--unpublish')) {
    const entry = list.find((e) => e.date === date);
    if (!entry) fail(`${date} の回は一覧にありません`);
    entry.public = false;
    writeJson(listFile, list);
    put('episodes.json', listFile);
    if (!local) setStatus(date, 'unpublished');
    console.log(`${date} の回を非公開にしました（ブラウザに残った分は、最長で音声1日、ほかは1時間で消えます）`);
    return;
  }

  const source = join(ROOT, 'episodes', date);
  if (!existsSync(join(source, 'episode.json'))) fail(`episodes/${date}/episode.json がありません`);
  // 公開前のチェック（本番の形の素材を指していること、見本の素材を指していないことを含む）。
  const check = spawnSync(process.execPath, [join(ROOT, 'tools', 'check-episode.mjs'), `${source}/`, '--publish', '--chars-dir', SITE_DIR], { cwd: ROOT, stdio: 'inherit' });
  if (check.status !== 0 && check.status !== 2) fail('公開前のチェックに合格しませんでした');

  const episode = JSON.parse(readFileSync(join(source, 'episode.json'), 'utf8'));
  // キャラクター素材（/chars/<ハッシュ>/）
  const ids = new Set(
    [...Object.values(episode.characters ?? {}), episode.emotes]
      .map((url) => /^\/chars\/([a-f0-9]{8,64})\//.exec(String(url ?? ''))?.[1])
      .filter(Boolean),
  );
  if (!ids.size) fail('episode.json のキャラクター素材が /chars/<ハッシュ>/ を指していません');
  // エンジン（/engine/<ハッシュ>/）。回のファイルより先に上げる。固定する前に公開した回（engine なし）は、殻の LEGACY_ENGINE で再生する。
  if (episode.engine !== undefined) {
    const hash = ENGINE_URL.exec(String(episode.engine))?.[1];
    if (!hash) fail(`episode.json の engine が /engine/<ハッシュ>/ ではありません（${String(episode.engine).slice(0, 60)}）`);
    putEngine(hash, uploaded);
  }
  for (const id of ids) {
    const files = siteFiles(join('chars', id));
    if (!files.length) fail(`local/site/chars/${id}/ がありません`);
    for (const { file, key } of files) {
      if (uploaded.has(key)) continue;
      put(key, file);
      uploaded.add(key);
      writeJson(uploadedFile, [...uploaded]);
    }
  }

  // 回のファイル。手元の置き場（local/site/ep/<日付>/）に写してから上げる。すでに上げた回は書き換えない。
  const siteEp = join(SITE_DIR, 'ep', date);
  if (!existsSync(siteEp)) cpSync(source, siteEp, { recursive: true });
  // 公開したあとで足した共有用の画像（node tools/episode-og.mjs episodes/<日付>/）は、置き場にも写す。ほかのファイルは写し直さない。
  const og = join('img', 'og.jpg');
  if (existsSync(join(source, og)) && !existsSync(join(siteEp, og))) cpSync(join(source, og), join(siteEp, og));
  for (const { file, key } of siteFiles(join('ep', date))) {
    if (uploaded.has(key)) continue;
    put(key, file);
    uploaded.add(key);
    writeJson(uploadedFile, [...uploaded]);
  }

  // 一覧は最後に足す（ファイルがそろう前に一覧に出ないように）。
  const entry = {
    date,
    ...(episode.number ? { number: episode.number } : {}),
    title: episode.title,
    duration: episode.duration,
    public: true,
    ...(episode.tracks?.scene?.[0]?.procedural ? { scene: episode.tracks.scene[0].procedural } : {}),
    ...(existsSync(join(siteEp, 'img', 'thumb.jpg')) ? { thumbnail: `ep/${date}/img/thumb.jpg` } : {}),
    // 回ごとの共有用の画像（tools/episode-og.mjs）。Worker がその回の URL の og:image にする。
    ...(existsSync(join(siteEp, 'img', 'og.jpg')) ? { og: `ep/${date}/img/og.jpg` } : {}),
    // その画像の代替テキスト（画像の中の文字。tools/episode-og.mjs）。Worker が og:image:alt にする。
    ...(existsSync(join(siteEp, 'img', 'og.jpg')) && typeof episode.share?.alt === 'string' ? { ogAlt: episode.share.alt } : {}),
  };
  // すでに公開していた回を上げ直したときは、告知を重ねない。
  const wasPublic = list.some((e) => e.date === date && e.public);
  const next = [...list.filter((e) => e.date !== date), entry].sort((a, b) => a.date.localeCompare(b.date));
  writeJson(listFile, next);
  put('episodes.json', listFile);
  if (!local) setStatus(date, 'published');
  console.log(`${date} の回を公開しました（${target}）`);
  return local || wasPublic ? null : entry;
}

const published = main();
if (published) await announce(published, DOT_ENV.DISCORD_WEBHOOK_URL);
