// ゲーム（game/）を Web 向けに書き出す。npm run game:build
// Godot 4.8 の実行ファイルを環境変数 GODOT で指定する（無ければ PATH の godot を使う）。
// 書き出し先は game/build/web/。最後に、ファイルの大きさと圧縮したときの大きさを出す。
import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const game = join(root, 'game');
const outDir = join(game, 'build/web');
const godot = process.env.GODOT || 'godot';

function run(args) {
  const r = spawnSync(godot, ['--headless', '--path', game, ...args], { stdio: 'inherit' });
  if (r.error) {
    console.error(`Godot を起動できません（${godot}）。環境変数 GODOT に Godot 4.8 の実行ファイルを指定してください。`);
    process.exit(1);
  }
  if (r.status !== 0) process.exit(r.status ?? 1);
}

mkdirSync(outDir, { recursive: true });
run(['--import']);
run(['--export-release', 'Web', join(outDir, 'index.html')]);

const mib = (n) => `${(n / 1024 / 1024).toFixed(2)} MiB`;
let raw = 0;
let br = 0;
for (const name of readdirSync(outDir)) {
  const buf = readFileSync(join(outDir, name));
  const b = brotliCompressSync(buf, { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } }).length;
  const gz = gzipSync(buf, { level: 9 }).length;
  raw += statSync(join(outDir, name)).size;
  br += b;
  console.log(`${name.padEnd(28)} ${mib(buf.length).padStart(11)}  gzip ${mib(gz).padStart(10)}  brotli ${mib(b).padStart(10)}`);
}
console.log(`合計 ${mib(raw)}（brotli で ${mib(br)}）`);
