// episode.json の形式チェックと尺のチェック。生成ツールが書き出しの前に、公開前チェック（tasks/09）が公開の前に使う。
// エンジンは audio、background、characters、emotes を safeUrl を通さずに読むので、ここが関門になる。
//
// 使い方: node tools/validate-episode.mjs <回のフォルダ> [--skip-length] [--chars-dir <素材のフォルダ>]
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { CUSTOM_MODULE as MODULE, checkCustomSource, isStageRect } from './custom-check.mjs';
import { ENGINE_URL, checkEngine as engineProblem } from './engine.mjs';
import { VOICE_CREDIT } from './audio.mjs';
import { ASSET_IMAGE as IMAGE, BACKGROUND_IMAGE, EMOTES, cleanUrl, isDate, isEpisodeAsset, propProblems } from './script.mjs';

const AUDIO = /^audio\.(mp3|wav)$/;
/** 区間が重なってはいけないトラック。emote は話者ごとに見る。 */
const SEG_TRACKS = ['subtitle', 'ryoponMouth', 'ryoponFace', 'ryoponPose', 'muiFace', 'muiPose', 'scene', 'card', 'prop', 'custom'];

/** コーナーの長さの目安と許す幅（秒、docs/script-format.md の「尺」）。 */
export const LENGTH = {
  total: { target: 600, min: 540, max: 660 },
  /** 特別回（intro のコーナーがある回。β版の紹介など）の全体の長さ。 */
  specialTotal: { target: 210, min: 90, max: 360 },
  op: { target: 30, min: 15, max: 50 },
  news: { target: 180, min: 120, max: 240 },
  newsNoLetters: { target: 240, min: 180, max: 300 },
  trivia: { target: 300, min: 240, max: 360 },
  otayori: { target: 90, min: 40, max: 150 },
  ed: { target: 30, min: 15, max: 50 },
};

/**
 * 形式チェック。errors を返す（空なら合格）。
 * - dir: 回のフォルダ。参照するファイルがその中に実在するかを見る
 * - assetPrefix: characters と emotes が指してよいURLの頭（省くと "/"）
 * - charsDir: characters と emotes の URL から assetPrefix を除いた残りを、このフォルダの下として rig.json と emotes.json を探す
 * - allowPlaceholder: 電子音や仮の曲を使った回を通す（サンプル回だけ）。既定では、仮の音を使った回は不合格
 * - checkEngine: engine が指すエンジン（engines/<ハッシュ>/engine.js）があり、中身がハッシュと合うかも見る
 * - requireEngine: engine を必須にする（公開する新しい回。エンジンを固定する前に公開した回は持たない）
 */
export function validateEpisode(episode, { dir, assetPrefix = '/', charsDir, allowPlaceholder = false, checkEngine = false, requireEngine = false } = {}) {
  const errors = [];
  const err = (where, message) => errors.push(`${where}: ${message}`);
  const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const fileIn = (where, path, pattern, required = true) => {
    if (path === undefined || path === null) {
      if (required) err(where, '必須です');
      return;
    }
    if (!isEpisodeAsset(path, pattern)) return err(where, `回のフォルダの中のファイルを指す名前ではありません（${String(path).slice(0, 80)}）`);
    if (dir && !existsSync(join(dir, path))) err(where, `${path} がありません`);
  };
  const sharedDir = (where, url, marker) => {
    // 許す形を決めてから、ブラウザと同じ解き方でも同じオリジンの assetPrefix の下に収まるかを見る（//host/ などを通さない）。
    let resolved = null;
    try {
      if (typeof url === 'string') resolved = new URL(url, 'https://site.invalid/ep/2000-01-01/');
    } catch {
      resolved = null;
    }
    if (typeof url !== 'string' || !/^\/[A-Za-z0-9_\-/]+\/$/.test(url) || url.includes('//') || !url.startsWith(assetPrefix)
      || resolved?.origin !== 'https://site.invalid' || !resolved.pathname.startsWith(assetPrefix)) {
      return err(where, `${assetPrefix} で始まり / で終わる、同じサイトのフォルダのURLにしてください（${String(url).slice(0, 80)}）`);
    }
    if (charsDir && !existsSync(join(charsDir, url.slice(assetPrefix.length), marker))) err(where, `${url}${marker} がありません`);
  };

  if (!isObject(episode)) return ['episode.json: オブジェクトではありません'];
  if (episode.schema !== 1) err('schema', '1 にしてください');
  // エンジン（docs/engine-design.md の「エンジンの固定」）。殻はこの URL の engine.js をこのサイトの権限で動かすので、形を厳しく見る。
  if (episode.engine === undefined) {
    if (requireEngine) err('engine', '公開する回には、再生するエンジン（/engine/<ハッシュ>/）が要ります。tools/daily.mjs make で作ってください');
  } else if (typeof episode.engine !== 'string' || !ENGINE_URL.test(episode.engine)) {
    err('engine', `/engine/<16桁のハッシュ>/ にしてください（${String(episode.engine).slice(0, 60)}）`);
  } else if (checkEngine) {
    const problem = engineProblem(ENGINE_URL.exec(episode.engine)[1]);
    if (problem) err('engine', problem);
  }
  if (!isDate(episode.date)) err('date', '実在する日付を YYYY-MM-DD で書いてください');
  if (typeof episode.title !== 'string' || !episode.title.trim()) err('title', '必須です');
  if (episode.number !== undefined && !(Number.isInteger(episode.number) && episode.number > 0)) err('number', '1以上の整数にしてください');
  const duration = episode.duration;
  if (typeof duration !== 'number' || !(duration > 0)) err('duration', '正の秒数にしてください');
  fileIn('audio', episode.audio, AUDIO);
  if (dir && AUDIO.test(episode.audio ?? '') && existsSync(join(dir, episode.audio)) && statSync(join(dir, episode.audio)).size < 1000) err('audio', '音声ファイルが空に近いです');
  if (!isObject(episode.characters)) err('characters', '{ ryopon, mui } で書いてください');
  else for (const who of ['ryopon', 'mui']) sharedDir(`characters.${who}`, episode.characters[who], 'rig.json');
  if (episode.emotes !== undefined) sharedDir('emotes', episode.emotes, 'emotes.json');

  // コーナーと話題
  const chapters = Array.isArray(episode.chapters) ? episode.chapters : [];
  if (chapters.length === 0) err('chapters', 'コーナーがありません');
  if (chapters[0] && chapters[0].start !== 0) err('chapters[0].start', '最初のコーナーは0秒から始めてください');
  const ids = new Set();
  chapters.forEach((chapter, i) => {
    const at = `chapters[${i}]`;
    if (!isObject(chapter)) return err(at, 'オブジェクトではありません');
    if (typeof chapter.id !== 'string' || !/^[a-z][a-z0-9-]*$/.test(chapter.id) || ids.has(chapter.id)) err(`${at}.id`, '重ならない英小文字の名前にしてください');
    ids.add(chapter.id);
    if (typeof chapter.title !== 'string' || !chapter.title) err(`${at}.title`, '必須です');
    const end = chapters[i + 1]?.start ?? duration;
    if (typeof chapter.start !== 'number' || !(chapter.start < end)) err(`${at}.start`, '前のコーナーより後で、次のコーナーより前にしてください');
    let last = -Infinity;
    (chapter.items ?? []).forEach((item, n) => {
      if (typeof item?.title !== 'string' || !item.title) err(`${at}.items[${n}].title`, '必須です');
      if (!(item?.start >= chapter.start && item.start < end && item.start > last)) err(`${at}.items[${n}].start`, 'コーナーの範囲の中で、前の話題より後にしてください');
      last = item?.start;
    });
  });

  // トラック
  const tracks = isObject(episode.tracks) ? episode.tracks : {};
  if (!isObject(episode.tracks)) err('tracks', 'オブジェクトではありません');
  const checkSegs = (name, segs) => {
    let prev = null;
    segs.forEach((seg, i) => {
      const at = `tracks.${name}[${i}]`;
      if (!isObject(seg) || typeof seg.start !== 'number' || typeof seg.end !== 'number') return err(at, 'start と end の秒数が要ります');
      if (!(seg.start >= 0 && seg.start < seg.end && seg.end <= duration + 0.01)) err(at, `0〜${duration}秒の中で、start < end にしてください（${seg.start}〜${seg.end}）`);
      if (prev && seg.start < prev.start) err(at, '開始の早い順に並べてください');
      else if (prev && seg.start < prev.end - 1e-6) err(at, `前の区間（〜${prev.end}）と重なっています`);
      prev = seg;
    });
  };
  for (const [name, segs] of Object.entries(tracks)) {
    if (!Array.isArray(segs)) {
      err(`tracks.${name}`, '配列ではありません');
      continue;
    }
    if (name === 'emote') {
      for (const who of ['ryopon', 'mui']) checkSegs(`emote(${who})`, segs.filter((s) => s?.who === who));
      segs.forEach((s, i) => {
        if (s?.who !== 'ryopon' && s?.who !== 'mui') err(`tracks.emote[${i}].who`, 'ryopon か mui にしてください');
        if (!EMOTES.includes(s?.symbol)) err(`tracks.emote[${i}].symbol`, `${EMOTES.join('、')} のどれかにしてください`);
      });
    } else if (SEG_TRACKS.includes(name)) checkSegs(name, segs);
    else err(`tracks.${name}`, '知らないトラックです');
  }
  (tracks.subtitle ?? []).forEach((s, i) => {
    if (s?.who !== 'ryopon' && s?.who !== 'mui') err(`tracks.subtitle[${i}].who`, 'ryopon か mui にしてください');
    if (typeof s?.text !== 'string' || !s.text) err(`tracks.subtitle[${i}].text`, '必須です');
  });
  (tracks.scene ?? []).forEach((s, i) => fileIn(`tracks.scene[${i}].background`, s?.background, BACKGROUND_IMAGE, false));
  (tracks.card ?? []).forEach((s, i) => {
    fileIn(`tracks.card[${i}].image`, s?.image, IMAGE, false);
    if (s?.source !== undefined && !cleanUrl(s.source?.url)) err(`tracks.card[${i}].source.url`, 'http(s) の URL にしてください');
  });
  (tracks.prop ?? []).forEach((s, i) => {
    const at = `tracks.prop[${i}]`;
    for (const [where, message] of propProblems(s ?? {})) err(`${at}${where}`, message);
    if (Array.isArray(s?.images)) s.images.forEach((img, n) => fileIn(`${at}.images[${n}]`, img, IMAGE));
  });
  (tracks.custom ?? []).forEach((s, i) => {
    const at = `tracks.custom[${i}]`;
    fileIn(`${at}.module`, s?.module, MODULE);
    if (dir && MODULE.test(s?.module ?? '') && existsSync(join(dir, s.module))) {
      for (const problem of checkCustomSource(readFileSync(join(dir, s.module), 'utf8'))) err(`${at}.module`, problem);
    }
    if (s?.images !== undefined) {
      if (!Array.isArray(s.images) || s.images.length > 8) err(`${at}.images`, '画像の名前を8つまで並べてください');
      else s.images.forEach((img, n) => fileIn(`${at}.images[${n}]`, img, IMAGE));
    }
    const r = s?.rect;
    if (r !== undefined && !isStageRect(r)) {
      err(`${at}.rect`, '舞台の中の [x, y, 幅, 高さ] にしてください');
    }
    if (s?.interactive !== undefined && typeof s.interactive !== 'boolean') err(`${at}.interactive`, 'true か false にしてください');
  });

  (episode.sources ?? []).forEach((s, i) => {
    if (!cleanUrl(s?.url)) err(`sources[${i}].url`, 'http(s) の URL にしてください');
  });
  // 声のクレジットは、規約で必須（tasks/01）。
  const credits = Array.isArray(episode.credits) ? episode.credits : [];
  const placeholder = credits.some((c) => String(c).includes('仮の音'));
  if (placeholder && !allowPlaceholder) err('credits', '電子音や仮の曲で作った回です。公開には使えません');
  if ((tracks.subtitle ?? []).some((s) => s.who === 'ryopon') && !credits.some((c) => typeof c === 'string' && c.includes(VOICE_CREDIT)) && !placeholder) {
    err('credits', `声のクレジット「${VOICE_CREDIT}」がありません`);
  }
  return errors;
}

/**
 * 尺のチェック。全体が目安の幅を外れたら errors に入れる。コーナーごとの外れは warnings。
 * table はコーナーごとの「長さ、目安、差」で、外れたときにどこを直せばよいかを示す。
 */
export function checkLength(episode) {
  const chapters = episode.chapters ?? [];
  const hasLetters = chapters.some((c) => c.id === 'otayori');
  const rows = chapters.map((chapter, i) => {
    const length = (chapters[i + 1]?.start ?? episode.duration) - chapter.start;
    const rule = chapter.id === 'news' && !hasLetters ? LENGTH.newsNoLetters : LENGTH[chapter.id];
    return { id: chapter.id, length, rule };
  });
  const special = chapters.some((c) => c.id === 'intro');
  rows.push({ id: '全体', length: episode.duration, rule: special ? LENGTH.specialTotal : LENGTH.total });
  const errors = [];
  const warnings = [];
  const fmt = (s) => `${Math.floor(s / 60)}分${String(Math.round(s % 60)).padStart(2, '0')}秒`;
  const table = rows.map(({ id, length, rule }) => {
    if (!rule) return `${id.padEnd(8)} ${fmt(length)}`;
    const diff = length - rule.target;
    const out = length < rule.min || length > rule.max;
    const line = `${id.padEnd(8)} ${fmt(length)}（目安 ${fmt(rule.target)}、${diff >= 0 ? '+' : '-'}${Math.round(Math.abs(diff))}秒${out ? `、許す幅 ${fmt(rule.min)}〜${fmt(rule.max)} の外` : ''}）`;
    if (out) (id === '全体' ? errors : warnings).push(line.trim());
    return line;
  });
  return { errors, warnings, table };
}

// ---------- コマンドとして使うとき ----------
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2);
  const dir = args.find((a) => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--chars-dir');
  const charsDirAt = args.indexOf('--chars-dir');
  if (!dir) {
    console.error('使い方: node tools/validate-episode.mjs <回のフォルダ> [--skip-length] [--chars-dir <素材のフォルダ>]');
    process.exit(2);
  }
  let episode;
  try {
    episode = JSON.parse(readFileSync(join(dir, 'episode.json'), 'utf8'));
  } catch (error) {
    console.error(`episode.json を読めません: ${error.message}`);
    process.exit(1);
  }
  const errors = validateEpisode(episode, { dir, charsDir: charsDirAt >= 0 ? args[charsDirAt + 1] : undefined });
  if (!args.includes('--skip-length')) {
    const length = checkLength(episode);
    console.log(length.table.join('\n'));
    errors.push(...length.errors.map((e) => `尺: ${e}`));
    for (const w of length.warnings) console.warn(`警告 尺: ${w}`);
  }
  if (errors.length) {
    console.error(`形式チェックに失敗しました（${errors.length}件）`);
    for (const e of errors) console.error(`  ${e}`);
    process.exit(1);
  }
  console.log('形式チェックに合格しました');
}
