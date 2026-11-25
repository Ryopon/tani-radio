// エンジンの束を作り、回ごとに固定できるようにする道具（docs/engine-design.md の「エンジンの固定」、docs/release.md）。
//
// 使い方:
//   node tools/engine.mjs build     作業中のソースから束を作り、local/engine-builds/<ハッシュ>/engine.js に置く（試し。
//                                   通し再生テストでは使えるが、回に書いたり R2 に上げたりはできない）
//   node tools/engine.mjs release [--api-changed]
//                                   コミット済みのソースから束を作り、最新の公開回で通して再生してから、
//                                   engines/<ハッシュ>/engine.js に置き、engines/release.json に「これから作る回のエンジン」として書く。
//                                   殻とのつなぎの版（ENGINE_API）が前のエンジンと違うときは、殻を先にデプロイしてから --api-changed を付ける
//   node tools/engine.mjs current   engines/release.json のエンジンを確かめて、episode.json に書く URL を出す
//
// - 束は src/engine/index.ts を入口にした ES モジュール1つ（CSS は中に入る）。ハッシュは engine.js の sha256 の頭16桁。
// - engines/ はリポジトリに入れる（自分たちのコードで、公開してよい。R2 の engine/ の元で、控えにもなる）。git に改行を変えさせない
//   （.gitattributes）。一度置いた engines/<ハッシュ>/ は書き換えない。毎朝の生成の AI は engines/ に書けない（.claude/daily-settings.json）。
// - 毎朝の生成（tools/daily.mjs）は、作業中のソースではなく engines/release.json のエンジンを回に書く。
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = join(import.meta.dirname, '..');
/** 出したエンジン（回に書けるのは、ここにあるものだけ）。 */
export const ENGINES_DIR = join(ROOT, 'engines');
/** 試しに作ったエンジン（通し再生テストだけで使う。local/ なのでリポジトリにも R2 にも入らない）。 */
export const TRIAL_DIR = join(ROOT, 'local', 'engine-builds');
const RELEASE_FILE = join(ENGINES_DIR, 'release.json');
export const ENGINE_URL = /^\/engine\/([a-f0-9]{16})\/$/;
/** 束の対象のブラウザ。Vite を上げても出力が黙って変わらないよう固定する（Vite 8 の既定と同じ値）。 */
const TARGET = ['chrome111', 'edge111', 'firefox114', 'safari16.4', 'ios16.4'];
/** release の前に、コミットされていなければならないもの（束の中身を決めるもの）。 */
const SOURCES = ['src', 'package.json', 'package-lock.json', 'tsconfig.json', 'tools/engine.mjs'];

export const engineFile = (hash, dir = ENGINES_DIR) => join(dir, hash, 'engine.js');
export const hashOf = (file) => createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 16);

/** 日本時間の日付（YYYY-MM-DD）。 */
const todayJst = () => new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);

/** ソースの殻とのつなぎの版（src/engine/index.ts の ENGINE_API）。 */
function sourceApi() {
  const match = /export const ENGINE_API = (\d+);/.exec(readFileSync(join(ROOT, 'src', 'engine', 'index.ts'), 'utf8'));
  if (!match) throw new Error('src/engine/index.ts に ENGINE_API が見つかりません');
  return Number(match[1]);
}

/** 作業中のソースから束を作り、dir/<ハッシュ>/engine.js に置いてハッシュを返す。同じ中身がすでにあれば、それを使う。 */
export async function buildEngine({ dir = TRIAL_DIR, log = console.log } = {}) {
  const { build } = await import('vite');
  // 束の中の区切りのコメント（// src/engine/…）は、実行したフォルダからの相対パスになる。どこから動かしても同じ中身になり、
  // 手元のフォルダの構成が束に入らないよう、リポジトリの頭で作る。
  const cwd = process.cwd();
  process.chdir(ROOT);
  const out = mkdtempSync(join(tmpdir(), 'tani-radio-engine-'));
  try {
    await build({
      root: ROOT,
      configFile: false,
      publicDir: false,
      logLevel: 'warn',
      build: {
        outDir: out,
        emptyOutDir: true,
        target: TARGET,
        sourcemap: false,
        minify: true,
        copyPublicDir: false,
        lib: { entry: join(ROOT, 'src', 'engine', 'index.ts'), formats: ['es'], fileName: () => 'engine.js' },
      },
    });
    const files = readdirSync(out);
    if (files.length !== 1 || files[0] !== 'engine.js') throw new Error(`束が engine.js 1つになりませんでした（${files.join('、')}）`);
    const built = join(out, 'engine.js');
    const text = readFileSync(built, 'utf8');
    if (/\.\.\/|[A-Za-z]:[\\/]|\/Users\//.test(text.match(/^\/\/ .*$/gm)?.join('\n') ?? '')) throw new Error('束の中に、リポジトリの外のパスが入っています');
    const hash = hashOf(built);
    const dest = engineFile(hash, dir);
    if (existsSync(dest)) {
      if (hashOf(dest) !== hash) throw new Error(`${dest} の中身がハッシュと合いません。書き換えられています`);
      log(`同じエンジンがもうあります: ${hash}`);
    } else {
      mkdirSync(join(dir, hash), { recursive: true });
      const tmp = `${dest}.tmp-${process.pid}`;
      cpSync(built, tmp);
      renameSync(tmp, dest);
      log(`エンジンを作りました: ${hash}`);
    }
    return hash;
  } finally {
    rmSync(out, { recursive: true, force: true });
    process.chdir(cwd);
  }
}

/** 出したエンジン（engines/<ハッシュ>/engine.js）があり、中身がハッシュと合っているか。合わなければ理由を返す。 */
export function checkEngine(hash) {
  const file = engineFile(hash);
  if (!existsSync(file)) return `engines/${hash}/engine.js がありません（出したエンジンだけを回に使えます）`;
  if (hashOf(file) !== hash) return `engines/${hash}/engine.js の中身がハッシュと合いません`;
  return null;
}

/** これから作る回のエンジン（engines/release.json）。無いか壊れていれば投げる。 */
export function releasedEngine() {
  if (!existsSync(RELEASE_FILE)) throw new Error('engines/release.json がありません。node tools/engine.mjs release でエンジンを出してください');
  const release = JSON.parse(readFileSync(RELEASE_FILE, 'utf8'));
  if (!/^[a-f0-9]{16}$/.test(String(release.hash))) throw new Error('engines/release.json の hash が正しくありません');
  const problem = checkEngine(release.hash);
  if (problem) throw new Error(problem);
  return { ...release, url: `/engine/${release.hash}/` };
}

function git(args) {
  return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();
}

/** 最新の公開回のフォルダ（local/site/episodes.json で公開になっているもの）。 */
function latestPublished() {
  const list = JSON.parse(readFileSync(join(ROOT, 'local', 'site', 'episodes.json'), 'utf8'));
  const date = list.filter((e) => e.public).map((e) => e.date).sort().at(-1);
  if (!date || !existsSync(join(ROOT, 'episodes', date, 'episode.json'))) throw new Error('通し再生に使う公開回が見つかりません');
  return date;
}

async function release({ apiChanged = false } = {}) {
  const dirty = git(['status', '--porcelain', '--', ...SOURCES]);
  if (dirty) throw new Error(`エンジンのもとになるファイルに、コミットしていない変更があります。コミットしてから出してください\n${dirty}`);
  const previous = existsSync(RELEASE_FILE) ? JSON.parse(readFileSync(RELEASE_FILE, 'utf8')) : null;
  const api = sourceApi();
  // つなぎの版が変わったエンジンは、それを動かせる殻が本番に出てからでないと、翌朝の回が開けなくなる。
  if (previous && previous.api !== api && !apiChanged) {
    throw new Error(`殻とのつなぎの版（ENGINE_API）が ${previous.api} から ${api} に変わっています。新しい版を動かせる殻を先にデプロイしてから、--api-changed を付けて出してください`);
  }
  const commit = git(['rev-parse', 'HEAD']);
  const version = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version;
  const hash = await buildEngine();

  // 最新の公開回を、新しいエンジンで通して再生する（壊れたエンジンを翌朝の回に使わないように）。
  const date = latestPublished();
  const tmp = mkdtempSync(join(tmpdir(), 'tani-radio-release-'));
  try {
    const dir = join(tmp, date);
    cpSync(join(ROOT, 'episodes', date), dir, { recursive: true });
    const episode = JSON.parse(readFileSync(join(dir, 'episode.json'), 'utf8'));
    episode.engine = `/engine/${hash}/`;
    writeFileSync(join(dir, 'episode.json'), JSON.stringify(episode, null, 1));
    console.log(`${date} の回を、新しいエンジンで通して再生します`);
    const run = spawnSync(process.execPath, [join(ROOT, 'tools', 'playthrough.mjs'), `${dir}/`], { cwd: ROOT, stdio: 'inherit' });
    if (run.status !== 0) throw new Error('新しいエンジンでの通し再生に合格しませんでした。engines/ は変えていません');
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }

  // 合格したものだけを engines/ に置き、これから作る回のエンジンにする。
  const dest = engineFile(hash);
  if (!existsSync(dest)) {
    mkdirSync(join(ENGINES_DIR, hash), { recursive: true });
    cpSync(engineFile(hash, TRIAL_DIR), `${dest}.tmp-${process.pid}`);
    renameSync(`${dest}.tmp-${process.pid}`, dest);
  }
  const problem = checkEngine(hash);
  if (problem) throw new Error(problem);
  const record = { hash, api, version, commit, released: todayJst() };
  const tmpFile = `${RELEASE_FILE}.tmp-${process.pid}`;
  writeFileSync(tmpFile, `${JSON.stringify(record, null, 2)}\n`);
  renameSync(tmpFile, RELEASE_FILE);
  console.log(previous?.hash === hash ? `エンジンは変わっていません（${hash}）。版の記録だけ更新しました` : `これから作る回のエンジンを ${hash}（${version}）にしました`);
  console.log('engines/ をコミットし、R2 に上げてください（node tools/publish.mjs engines）');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const command = process.argv[2];
  try {
    if (command === 'build') console.log(await buildEngine());
    else if (command === 'release') await release({ apiChanged: process.argv.includes('--api-changed') });
    else if (command === 'current') console.log(releasedEngine().url);
    else {
      console.error('使い方: node tools/engine.mjs build | release [--api-changed] | current');
      process.exitCode = 1;
    }
  } catch (error) {
    console.error(`エンジン: ${error.message}`);
    process.exitCode = 1;
  }
}
