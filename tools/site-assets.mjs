// 本番の形の置き場（local/site/）。R2 に上げるものを、R2 と同じキーの形で手元に並べる（tasks/16）。
//   local/site/chars/<ハッシュ>/chars/ryopon/…、chars/mui/…、emotes/…   キャラクター素材と記号の素材（中身のハッシュ名のフォルダ。書き換えない）
//     （chars/ と emotes/ を兄弟にするのは、生成ツールの形式チェックが、二つの URL の共通の頭を素材の置き場の頭として探すため）
//   local/site/ep/<日付>/…                                    公開した回
//   local/site/episodes.json                                   全回の一覧
// キャラクター素材の元は public/_sample/chars/ と public/_sample/emotes/（npm run sample が、local/characters/ や assets/characters/ があればそれを写す）。
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
export const SITE_DIR = join(ROOT, 'local', 'site');
const SOURCES = [
  ['chars/ryopon', join(ROOT, 'public', '_sample', 'chars', 'ryopon')],
  ['chars/mui', join(ROOT, 'public', '_sample', 'chars', 'mui')],
  ['emotes', join(ROOT, 'public', '_sample', 'emotes')],
];

function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)]));
}

/** キャラクター素材を local/site/chars/<ハッシュ>/ に置き、episode.json に書く URL を返す。 */
export function stageChars() {
  const hash = createHash('sha256');
  for (const [name, dir] of SOURCES) {
    if (!existsSync(dir)) throw new Error(`${relative(ROOT, dir)} がありません。先に npm run sample で素材をそろえてください`);
    for (const file of files(dir).sort()) {
      hash.update(`${name}/${relative(dir, file).replaceAll('\\', '/')}\0`);
      hash.update(readFileSync(file));
    }
  }
  const id = hash.digest('hex').slice(0, 16);
  const base = join(SITE_DIR, 'chars', id);
  if (!existsSync(base)) {
    for (const [name, dir] of SOURCES) cpSync(dir, join(base, name), { recursive: true });
  }
  return { id, dir: join(base, 'chars'), charsUrl: `/chars/${id}/chars/`, emotesUrl: `/chars/${id}/emotes/` };
}

/** local/site の下のファイルを、R2 のキー（/ 区切り）と一緒に並べる。 */
export function siteFiles(subdir) {
  const dir = join(SITE_DIR, subdir);
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return [];
  return files(dir).map((file) => ({ file, key: relative(SITE_DIR, file).replaceAll('\\', '/') }));
}

export function ensureSiteDir() {
  mkdirSync(SITE_DIR, { recursive: true });
}
