// 台本（docs/script-format.md）の読み込みと台本チェック。
// 生成ツール（tools/make-episode.mjs）が、音声を作る前に呼ぶ。問題は全部集めて、場所つきで返す。
// 台本は AI が書き、ニュース記事やおたよりの影響を受けうるので、ここで形を厳しく決めて、
// ファイル名、パス、URL として使う値は許す形だけを通す。
import { readFileSync } from 'node:fs';
import { MUI_SOUNDS } from './audio.mjs';
import { CUSTOM_NAME, isStageRect } from './custom-check.mjs';

export const CORNER_ORDER = ['op', 'intro', 'news', 'trivia', 'otayori', 'ed'];
export const CORNER_TITLES = { op: 'オープニング', intro: 'この番組について', news: 'ニュース', trivia: '知らないことを知ろう', otayori: 'おたより', ed: 'エンディング' };
export const FACES = {
  ryopon: ['neutral', 'smile', 'surprise', 'cry', 'void'],
  mui: ['neutral', 'smile', 'surprise', 'cry', 'void', 'jito'],
};
export const EMOTES = ['exclaim', 'question', 'sweat', 'sparkle', 'heart', 'gloom', 'idea', 'note'];
const SCENE = { kind: ['valley'], season: ['spring', 'summer', 'autumn', 'winter'], time: ['morning', 'noon', 'evening'], weather: ['clear', 'cloudy', 'rain', 'snow'] };

/** 字数の上限（コードポイントで数える）。 */
export const LIMITS = { title: 30, ryopon: 60, mui: 12, cardTitle: 40, cardBody: 120, nickname: 20, sourceTitle: 120, sourceName: 40 };
/** mui の心の声の回数と、ryopon が mui に触れる回数の上限（docs/characters.md）。 */
export const COUNTS = { muiMin: 10, muiMax: 36, mentionMax: 5, newsTonokotoMax: 2 };
/** 読み上げの速さの見積もり（字/秒）と、読む前に止める長さ（秒）。 */
export const CHARS_PER_SECOND = 7;
/** セリフとセリフの間（秒）。VOICEVOX の音声には、このほかに前後0.1秒ずつの無音がある。 */
export const LINE_GAP = 0.7;
/** 1つのセリフの中で、文と文の間に足す無音（秒）。 */
export const SENTENCE_GAP = 0.4;

/**
 * 読み上げる文を、文の終わりの「。」で分ける。文と文のあいだに SENTENCE_GAP の間を置くため。
 * 「わくてく たにらじお！の時間です」のように、文の途中に来る「！」「？」では分けない。
 */
export function splitSentences(text) {
  const parts = (text.match(/[^。]+。*/g) ?? []).map((s) => s.trim()).filter((s) => s.replace(/[。、\s]/g, '') !== '');
  return parts.length ? parts : [text];
}
const ESTIMATE_RANGE = [480, 720];
/** 特別回（special。β版の紹介の回など）の見積もりの幅。ニュースと雑学がなく短い。 */
const SPECIAL_ESTIMATE_RANGE = [90, 360];
/** 特別回の種類。intro は番組の紹介の回で、op、intro、ed のコーナーだけで作る。 */
export const SPECIALS = ['intro'];

const len = (s) => [...s].length;
/** 制御文字、文字の向きを変える制御文字、幅のない文字。字幕の見た目の偽装や、端末の表示崩れを防ぐ。 */
const BAD_CHARS = /[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff\u{e0000}-\u{e007f}]/u;

/** 回のフォルダの中の画像として許す名前。正規化に頼らず、形を決めて通す。 */
export const ASSET_IMAGE = /^img\/[a-z0-9][a-z0-9_-]*\.(png|jpg|jpeg|webp)$/;
/** 生成ツールが自分で書く背景の静止画だけは svg も許す（外から取った svg は、中のスクリプトが動くおそれがあるので使わない）。 */
export const BACKGROUND_IMAGE = /^img\/[a-z0-9][a-z0-9_-]*\.(png|jpg|jpeg|webp|svg)$/;

/** 小物の置き場所と範囲の名前（src/engine/props.ts の PROP_SPOTS と PROP_AREAS と合わせる。docs/props.md）。 */
export const PROP_SPOTS = ['windowsill', 'wall-left', 'wall-right'];
export const PROP_AREAS = ['window', 'sill'];

/** 小物（台本の prop と episode.json の tracks.prop）の中身を確かめ、[項目, 直し方] の並びを返す。 */
export function propProblems(p) {
  const problems = [];
  if (typeof p.id !== 'string' || !/^[a-z][a-z0-9-]{0,31}$/.test(p.id)) problems.push(['.id', '英小文字の名前にしてください']);
  if (!['roam', 'toggle'].includes(p.kind)) problems.push(['.kind', 'roam（動く小物）か toggle（静かな小物）にしてください']);
  const max = 2;
  if (!Array.isArray(p.images) || p.images.length < 1 || p.images.length > max || !p.images.every((img) => ASSET_IMAGE.test(img ?? ''))) {
    problems.push(['.images', `img/ の下の画像の名前を1〜${max}つ並べてください（動く小物は2コマ、静かな小物は2つの状態）`]);
  }
  if (p.kind === 'roam') {
    if (!PROP_AREAS.includes(p.area)) problems.push(['.area', `動く範囲は ${PROP_AREAS.join('、')} のどれかにしてください`]);
    if (p.spot !== undefined || p.flip !== undefined) problems.push(['', '動く小物には spot と flip を書けません']);
  }
  if (p.kind === 'toggle') {
    if (!PROP_SPOTS.includes(p.spot)) problems.push(['.spot', `置き場所は ${PROP_SPOTS.join('、')} のどれかにしてください`]);
    if (p.area !== undefined) problems.push(['.area', '静かな小物には area を書けません（spot を使ってください）']);
    if (Array.isArray(p.images) && p.images.length === 1 && !['rotate', 'mirror'].includes(p.flip)) problems.push(['.flip', '絵が1枚のときは、2つ目の状態の作り方を rotate か mirror にしてください']);
    if (p.flip !== undefined && !['rotate', 'mirror'].includes(p.flip)) problems.push(['.flip', 'rotate か mirror にしてください']);
  }
  if (p.size !== undefined && !(typeof p.size === 'number' && p.size >= 60 && p.size <= 400)) problems.push(['.size', '60〜400 にしてください（舞台座標の幅）']);
  return problems;
}

/**
 * 回のフォルダの中を指す相対パスか。pattern の形に合い、ブラウザと同じ解き方をしても base の下に収まるものだけを通す。
 * episode.json の検査（tools/validate-episode.mjs）でも同じ関数を使う。
 */
export function isEpisodeAsset(path, pattern = ASSET_IMAGE) {
  if (typeof path !== 'string' || !pattern.test(path)) return false;
  const base = 'https://episode.invalid/ep/2000-01-01/';
  try {
    return new URL(path, base).href.startsWith(base);
  } catch {
    return false;
  }
}

/** 計測用の引数（utm_*、fbclid など）。出典の URL から取り除く。 */
const TRACKING = /^(utm_[a-z]+|fbclid|gclid|yclid|mc_cid|mc_eid|igshid|ref|ref_src|spm)$/i;

/** 出典の URL を確かめて整える。http(s) だけを通し（src/engine/ui.ts の safeUrl と同じ判定）、計測用の引数と # 以下を落とす。 */
export function cleanUrl(url) {
  if (typeof url !== 'string') return null;
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
  if (parsed.username || parsed.password) return null;
  for (const key of [...parsed.searchParams.keys()]) if (TRACKING.test(key)) parsed.searchParams.delete(key);
  parsed.hash = '';
  return parsed.href;
}

/** 出典の URL が、許可リストのどの媒体の記事か（ホストが一致し、許すパスの頭で始まり、除くパスで始まらない）。 */
export function newsSourceOf(url, sources) {
  const u = new URL(url);
  // https で、ポートを書かず、パスに // や %（エンコードした文字）がないものだけを見る（除くパスの書き換えで抜けないように）。
  if (u.protocol !== 'https:' || u.port !== '' || u.pathname.includes('//') || u.pathname.includes('%')) return undefined;
  const host = u.hostname.toLowerCase();
  const path = u.pathname;
  const lower = path.toLowerCase();
  const excluded = (p) => lower.startsWith(p.toLowerCase()) || lower === p.toLowerCase().replace(/\/$/, '');
  return sources.find((s) => s.domains.includes(host) && (s.paths ?? ['/']).some((p) => path.startsWith(p)) && !(s.exclude ?? []).some(excluded));
}

/** 実在する日付か（YYYY-MM-DD）。 */
export function isDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function readScript(file) {
  let text;
  try {
    text = readFileSync(file, 'utf8');
  } catch (error) {
    throw new Error(`台本を読めません: ${file}（${error.code ?? error.message}）`);
  }
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`台本が JSON として読めません: ${file}（${error.message}）`);
  }
}

/** 共有用の画像の物の説明（share.art）に書かない語。文字や人の入った絵は使わない（docs/share-image.md の 4）。 */
const ART_BANNED = /\b(text|letters?|words?|writing|logos?|brand|labels?|signs?|signboard|caption|numbers?|person|people|man|men|woman|women|girl|boy|child|children|kid|human|face of a person|character)\b/i;

/**
 * 共有用の画像の項目（share）を確かめる（docs/share-image.md の 2 と 4）。
 * hook はつかみの言葉（1〜2 個、1 個 7 字まで、全体で 14 字まで）、art は真ん中に置く物の英語の説明。
 * 英数字の全角と !? の半角は描く道具が直すので、ここでは止めない。
 */
export function checkShare(share, err, warnings, keys) {
  if (share === undefined) {
    warnings.push('share（共有用の画像のつかみと物）がないので、画像は題名とりょぽんの顔で描きます');
    return;
  }
  if (share === null || typeof share !== 'object' || Array.isArray(share)) return err('share', '{ "hook": [...], "art": "..." } で書いてください');
  keys('share', share, ['hook', 'art']);
  const hook = share.hook;
  if (!Array.isArray(hook) || hook.length < 1 || hook.length > 2 || hook.some((h) => typeof h !== 'string' || !h.trim())) {
    err('share.hook', '1〜2 個の文字列の配列にしてください（例: ["チョコは", "何度でとける？"]）');
  } else {
    const n = (t) => Array.from(t).length;
    hook.forEach((h, i) => {
      if (n(h) > 7) err(`share.hook[${i}]`, `7 字までです（${n(h)}字）`);
      if (BAD_CHARS.test(h) || /\s/.test(h)) err(`share.hook[${i}]`, '空白や制御文字を入れないでください');
    });
    const all = hook.join('');
    if (n(all) > 14) err('share.hook', `全体で 14 字までです（${n(all)}字）`);
    if (/[。．]/.test(all)) err('share.hook', '句点を付けないでください');
    if (/[!！?？]{2,}/.test(all)) err('share.hook', '！や？を重ねないでください');
    if ((all.match(/[!！]/g) ?? []).length > 1) err('share.hook', '！は全体で 1 つまでです');
  }
  if (typeof share.art !== 'string' || !share.art.trim()) err('share.art', '物の英語の説明を書いてください（例: "a bright blue lobster with big claws"）');
  else {
    if (share.art.length > 200) err('share.art', `200 字までです（${share.art.length}字）`);
    if (!/^[\x20-\x7e]+$/.test(share.art)) err('share.art', '英語（半角の文字）で書いてください');
    const banned = ART_BANNED.exec(share.art);
    if (banned) err('share.art', `文字や人の入った絵は使いません（「${banned[1]}」）。物を 1 つだけ説明してください`);
  }
}

/**
 * 台本チェック。{ errors, warnings, stats } を返す。errors が1つでもあれば、生成を止める。
 * 表情と記号は docs/characters.md の一覧にあるかで確かめる。
 * options.faces / options.poses: 使う素材の表情・ポーズの名前（{ ryopon: string[], mui: string[] }）。素材にないものは警告にする。
 * options.skipLength: 長さの見積もりを確かめない（サンプル回の短い台本）。
 * options.newsSources: ニュースの出典として許す媒体（tools/news-sources.json の sources）。渡すと、ホストとパスが合わない出典で止める。
 */
export function checkScript(script, options = {}) {
  const errors = [];
  const warnings = [];
  const err = (where, message) => errors.push(`${where}: ${message}`);
  const warn = (where, message) => warnings.push(`${where}: ${message}`);
  const faces = options.faces ?? FACES;
  const poses = options.poses;
  /** 素材にない表情やポーズ。名前ごとにまとめて1つの警告にする。 */
  const absent = new Map();
  const missing = (name, effect) => absent.set(name, { effect, count: (absent.get(name)?.count ?? 0) + 1 });

  const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const keys = (where, obj, allowed) => {
    for (const key of Object.keys(obj)) if (!allowed.includes(key)) err(where, `知らない項目「${key}」があります（書ける項目: ${allowed.join('、')}）`);
  };
  /** 文字列の項目を確かめる。required なら必須、max は字数の上限。 */
  const text = (where, value, { required = true, max } = {}) => {
    if (value === undefined || value === null) {
      if (required) err(where, '必須です');
      return false;
    }
    if (typeof value !== 'string') return err(where, '文字列で書いてください'), false;
    if (required && !value.trim()) return err(where, '空です'), false;
    if (BAD_CHARS.test(value)) err(where, '制御文字や幅のない文字が入っています');
    if (max && len(value) > max) err(where, `${max}字までです（${len(value)}字）`);
    return true;
  };
  const source = (where, value) => {
    if (!isObject(value)) return err(where, '{ title, name, url } で書いてください');
    keys(where, value, ['title', 'name', 'url']);
    text(`${where}.title`, value.title, { max: LIMITS.sourceTitle });
    text(`${where}.name`, value.name, { max: LIMITS.sourceName });
    if (!cleanUrl(value.url)) err(`${where}.url`, 'http:// か https:// で始まる URL にしてください');
  };

  if (!isObject(script)) return { errors: ['台本: JSON のオブジェクトではありません'], warnings, stats: {} };
  keys('台本', script, ['format', 'version', 'special', 'date', 'title', 'scene', 'share', 'corners', 'note']);
  const special = script.special;
  if (special !== undefined && !SPECIALS.includes(special)) err('special', `${SPECIALS.join('、')} のどれかにしてください`);
  if (script.format !== 'tani-radio-script') err('format', '"tani-radio-script" にしてください');
  if (script.version !== 1) err('version', 'この生成ツールが読めるのは 1 だけです');
  if (!isDate(script.date)) err('date', '実在する日付を YYYY-MM-DD で書いてください');
  text('title', script.title, { max: LIMITS.title });
  checkShare(script.share, err, warnings, keys);
  if (script.scene !== undefined) {
    if (!isObject(script.scene)) err('scene', 'オブジェクトで書いてください');
    else {
      keys('scene', script.scene, Object.keys(SCENE));
      for (const [key, values] of Object.entries(SCENE)) {
        const v = script.scene[key];
        if (v !== undefined && !values.includes(v)) err(`scene.${key}`, `${values.join('、')} のどれかにしてください`);
      }
      if (script.scene.kind === undefined) err('scene.kind', '必須です');
    }
  }

  const stats = { mui: 0, mentions: 0, newsTonokoto: 0, ryoponChars: 0, muiLines: 0, pauses: 0, sentenceBreaks: 0, corners: {} };
  const corners = Array.isArray(script.corners) ? script.corners : [];
  if (!Array.isArray(script.corners)) err('corners', '配列で書いてください');
  const ids = corners.map((c) => c?.id);
  const expected = CORNER_ORDER.filter((id) => ids.includes(id));
  if (ids.join() !== expected.join() || ids.length !== new Set(ids).size) {
    err('corners', `コーナーは ${CORNER_ORDER.join('、')} の順に1つずつ並べてください（今は ${ids.join('、') || 'なし'}）`);
  }
  // 通常の回は op、news、trivia、ed が必ず要る。特別回（special: intro）は op、intro、ed だけで作る。
  const required = special ? ['op', 'intro', 'ed'] : ['op', 'news', 'trivia', 'ed'];
  for (const id of required) if (!ids.includes(id)) err('corners', `「${id}」がありません`);
  for (const id of ids) if (!required.includes(id) && (special || id === 'intro') && id !== 'otayori') err('corners', special ? `特別回に「${id}」は置けません（op、intro、ed だけ）` : '「intro」は特別回（special）にだけ置けます');
  if (special && ids.includes('otayori')) err('corners', '特別回におたよりは置けません');
  const hasLetters = ids.includes('otayori');

  let previousWho = null;
  const lines = (where, list, corner) => {
    if (!Array.isArray(list)) return err(where, '配列で書いてください');
    list.forEach((line, i) => {
      const at = `${where}[${i}]`;
      if (!isObject(line)) return err(at, 'オブジェクトで書いてください');
      if ('pause' in line) {
        keys(at, line, ['pause']);
        if (typeof line.pause !== 'number' || line.pause < 0.3 || line.pause > 3) err(`${at}.pause`, '0.3〜3 の秒数にしてください');
        stats.pauses += Number(line.pause) || 0;
        return;
      }
      keys(at, line, ['who', 'text', 'read', 'face', 'pose', 'emote', 'sound']);
      if (line.who !== 'ryopon' && line.who !== 'mui') return err(`${at}.who`, '"ryopon" か "mui" にしてください');
      const who = line.who;
      if (text(`${at}.text`, line.text, { max: LIMITS[who] })) {
        if (who === 'ryopon') {
          stats.ryoponChars += len(line.read ?? line.text);
          stats.sentenceBreaks += splitSentences(line.read ?? line.text).length - 1;
          if (line.text.includes('むい')) stats.mentions++;
          // ニュースで「とのことです」が続くと、記事を読んでいるだけに聞こえる（docs/characters.md の「話し方」）。
          if (corner === 'news') stats.newsTonokoto += line.text.match(/とのこと/g)?.length ?? 0;
          // 「〇〇によると」で始めない。出典は画面のカードと番組表に出す（docs/characters.md の「ニュース」）。
          if (`${line.text}${line.read ?? ''}`.includes('によると')) err(`${at}.text`, '「〇〇によると」は使わないでください。出典は画面のカードと番組表に出ます。伝聞は「〜だそうです」「〜と発表しました」で言ってください');
        } else {
          stats.mui++;
          stats.muiLines++;
          if (!/^（[^（）]+）$/.test(line.text.trim())) err(`${at}.text`, 'mui の心の声は全角の（ ）で囲んでください');
        }
      }
      if (who === 'mui' && previousWho === 'mui') err(at, 'mui の心の声が2つ続いています。間に ryopon のセリフを挟んでください');
      previousWho = who;
      if (line.read !== undefined) {
        if (who === 'mui') err(`${at}.read`, 'mui はしゃべらないので、read は書けません');
        else text(`${at}.read`, line.read, { max: LIMITS.ryopon * 2 });
      }
      if (line.face !== undefined) {
        if (line.face === 'poke') err(`${at}.face`, 'poke はつつき専用の表情なので、台本では使えません');
        else if (!FACES[who].includes(line.face)) err(`${at}.face`, `${who} の表情は ${FACES[who].join('、')} のどれかです`);
        else if (!faces[who].includes(line.face)) missing(`${who} の表情「${line.face}」`, '無表情で出ます');
      }
      if (line.pose !== undefined) {
        if (typeof line.pose !== 'string' || !/^[A-Za-z][A-Za-z0-9]*$/.test(line.pose)) err(`${at}.pose`, '英数字の名前にしてください');
        else if (poses && !poses[who].includes(line.pose)) missing(`${who} のポーズ「${line.pose}」`, '無視されます');
      }
      if (line.emote !== undefined && !EMOTES.includes(line.emote)) err(`${at}.emote`, `記号は ${EMOTES.join('、')} のどれかです`);
      if (line.sound !== undefined) {
        if (who !== 'mui') err(`${at}.sound`, '効果音は mui のセリフにだけ書けます');
        else if (!Object.hasOwn(MUI_SOUNDS, line.sound)) err(`${at}.sound`, `効果音は ${Object.keys(MUI_SOUNDS).join('、')} のどれかです`);
      }
      if (who === 'mui' && line.face === undefined && line.emote === undefined) warn(at, 'mui の心の声には、表情か記号を付けてください');
      stats.corners[corner].chars += who === 'ryopon' ? len(line.read ?? line.text ?? '') : 0;
      stats.corners[corner][who]++;
    });
  };

  corners.forEach((corner, c) => {
    const at = `corners[${c}]`;
    if (!isObject(corner)) return err(at, 'オブジェクトで書いてください');
    const id = corner.id;
    stats.corners[id] = { chars: 0, ryopon: 0, mui: 0, topics: 0 };
    const allowed = ['id', 'title', 'lines', 'topics', 'note', ...(id === 'trivia' ? ['theme', 'references'] : [])];
    keys(at, corner, allowed);
    if (corner.title !== undefined) text(`${at}.title`, corner.title, { max: LIMITS.title });
    if (corner.lines !== undefined) lines(`${at}.lines`, corner.lines, id);
    const topics = corner.topics ?? [];
    if (corner.topics !== undefined && !Array.isArray(corner.topics)) err(`${at}.topics`, '配列で書いてください');
    if ((id === 'op' || id === 'ed') && corner.topics !== undefined) err(`${at}.topics`, `${id} は lines だけに書いてください`);
    if ((id === 'op' || id === 'ed') && !(corner.lines?.length > 0)) err(`${at}.lines`, 'セリフがありません');
    stats.corners[id].topics = Array.isArray(topics) ? topics.length : 0;

    if (id === 'news') {
      const [min, max] = hasLetters ? [2, 3] : [2, 4];
      if (topics.length < min || topics.length > max) err(`${at}.topics`, `ニュースは ${min}〜${max} 本です（今は ${topics.length} 本）`);
    }
    if (id === 'otayori' && (topics.length < 1 || topics.length > 2)) err(`${at}.topics`, 'おたよりは1〜2通です。0通の日はコーナーごと省いてください');
    if (id === 'trivia') {
      if (topics.length < 1) err(`${at}.topics`, '話題がありません');
      if (!isObject(corner.theme)) err(`${at}.theme`, '{ name, genre } で書いてください');
      else {
        keys(`${at}.theme`, corner.theme, ['name', 'genre']);
        text(`${at}.theme.name`, corner.theme.name, { max: 30 });
        text(`${at}.theme.genre`, corner.theme.genre, { max: 20 });
      }
      if (!Array.isArray(corner.references) || corner.references.length < 2) err(`${at}.references`, '裏取りに使ったソースを2つ以上書いてください');
      else {
        corner.references.forEach((ref, r) => source(`${at}.references[${r}]`, ref));
        const hosts = new Set(corner.references.map((ref) => cleanUrl(ref?.url) && new URL(cleanUrl(ref.url)).hostname.replace(/^www[.]/, '')));
        if (hosts.size < 2) warn(`${at}.references`, '参考ソースが1つのサイトだけです。別のサイト（公的機関、学会、博物館など）でも裏取りしてください');
      }
    }

    if (!Array.isArray(topics)) return;
    topics.forEach((topic, t) => {
      const tat = `${at}.topics[${t}]`;
      if (!isObject(topic)) return err(tat, 'オブジェクトで書いてください');
      keys(tat, topic, ['title', 'lines', 'source', 'card', 'letter', 'custom', 'prop', 'note']);
      text(`${tat}.title`, topic.title, { max: LIMITS.title });
      if (!(topic.lines?.length > 0)) err(`${tat}.lines`, 'セリフがありません');
      else lines(`${tat}.lines`, topic.lines, id);
      if (id === 'news') {
        source(`${tat}.source`, topic.source);
        const url = cleanUrl(topic.source?.url);
        if (url && options.newsSources && !newsSourceOf(url, options.newsSources)) {
          err(`${tat}.source.url`, `許可リスト（tools/news-sources.json）の媒体の記事ではありません（${new URL(url).hostname}${new URL(url).pathname.slice(0, 40)}）`);
        }
      }
      else if (topic.source !== undefined) source(`${tat}.source`, topic.source);
      if (topic.card !== undefined) {
        if (!isObject(topic.card)) err(`${tat}.card`, 'オブジェクトで書いてください');
        else {
          keys(`${tat}.card`, topic.card, ['title', 'body', 'image']);
          text(`${tat}.card.title`, topic.card.title, { required: false, max: LIMITS.cardTitle });
          text(`${tat}.card.body`, topic.card.body, { required: false, max: LIMITS.cardBody });
          if (topic.card.image !== undefined && topic.card.image !== null && !isEpisodeAsset(topic.card.image)) {
            err(`${tat}.card.image`, 'img/ の下の画像の名前（img/英小文字と数字.png など）にしてください');
          }
        }
      }
      if (topic.prop !== undefined) {
        const pat = `${tat}.prop`;
        const p = topic.prop;
        if (!isObject(p)) err(pat, '{ id, kind, images, area か spot } で書いてください');
        else {
          keys(pat, p, ['id', 'kind', 'images', 'area', 'spot', 'flip', 'size']);
          for (const problem of propProblems(p)) err(`${pat}${problem[0]}`, problem[1]);
        }
      }
      if (topic.custom !== undefined) {
        const cat = `${tat}.custom`;
        if (!isObject(topic.custom)) err(cat, '{ module, images, interactive, rect } で書いてください');
        else {
          keys(cat, topic.custom, ['module', 'images', 'interactive', 'rect']);
          if (typeof topic.custom.module !== 'string' || !CUSTOM_NAME.test(topic.custom.module)) err(`${cat}.module`, '英小文字と数字の名前.js にしてください（台本と同じフォルダの custom/ に置く）');
          if (topic.custom.images !== undefined && (!Array.isArray(topic.custom.images) || topic.custom.images.length > 8 || !topic.custom.images.every((img) => isEpisodeAsset(img)))) {
            err(`${cat}.images`, 'img/ の下の画像の名前を8つまで並べてください');
          }
          if (topic.custom.interactive !== undefined && typeof topic.custom.interactive !== 'boolean') err(`${cat}.interactive`, 'true か false にしてください');
          const r = topic.custom.rect;
          if (r !== undefined && !isStageRect(r)) {
            err(`${cat}.rect`, '舞台（横1000、縦1234）の中の [x, y, 幅, 高さ] にしてください');
          }
        }
      }
      if (id === 'otayori') {
        // おたよりの話題には、出典のリンク、仕掛け、画像を付けない（おたより由来のリンクやコードを公開物に載せないため。docs/otayori.md）。
        for (const key of ['source', 'custom', 'prop']) if (topic[key] !== undefined) err(`${tat}.${key}`, 'おたよりの話題には書けません');
        if (topic.card?.image) err(`${tat}.card.image`, 'おたよりの話題には画像を付けられません');
        if (!isObject(topic.letter)) err(`${tat}.letter`, '{ slot } で書いてください');
        else if (topic.letter.slot !== undefined) {
          keys(`${tat}.letter`, topic.letter, ['slot']);
          if (topic.letter.slot !== 1 && topic.letter.slot !== 2) err(`${tat}.letter.slot`, '1 か 2 にしてください');
        } else {
          // 受付番号とニックネームは、生成ツールがおたよりを選ぶ道具の結果から入れる（AI には書かせない）。
          keys(`${tat}.letter`, topic.letter, ['id', 'nickname']);
          text(`${tat}.letter.nickname`, topic.letter.nickname, { max: LIMITS.nickname });
          if (typeof topic.letter.id !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(topic.letter.id)) err(`${tat}.letter.id`, '英数字の受付番号にしてください');
        }
      } else if (topic.letter !== undefined) err(`${tat}.letter`, 'おたより以外には書けません');
    });
  });

  if (stats.mui < COUNTS.muiMin || stats.mui > COUNTS.muiMax) {
    (options.skipLength || special ? warn : err)('台本', `mui の心の声は ${COUNTS.muiMin}〜${COUNTS.muiMax} 回にしてください（今は ${stats.mui} 回）`);
  }
  if (stats.mentions > COUNTS.mentionMax) err('台本', `ryopon が mui に触れるのは ${COUNTS.mentionMax} 回までです（今は ${stats.mentions} 回。「むい」を含むセリフの数）`);
  if (stats.newsTonokoto > COUNTS.newsTonokotoMax) {
    (options.skipLength ? warn : err)('ニュース', `「とのことです」が ${stats.newsTonokoto} 回あります（${COUNTS.newsTonokotoMax} 回まで）。別の伝聞の言い方に変えるか、事実の間に番組の受け止め（見解、発展性、疑問）を挟んでください`);
  }

  for (const [name, { effect, count }] of absent) warn('素材', `${name}がありません。${count}か所で${effect}`);

  // 読み上げる前の長さの見積もり。大きく外れていれば、音声を作る前に止める。
  const lineCount = Object.values(stats.corners).reduce((n, c) => n + c.ryopon + c.mui, 0);
  stats.estimate = Math.round(stats.ryoponChars / CHARS_PER_SECOND + stats.muiLines * 1.1 + lineCount * LINE_GAP + stats.sentenceBreaks * SENTENCE_GAP + stats.pauses + 4.5 + 7 + 2 * (corners.length - 1));
  const range = special ? SPECIAL_ESTIMATE_RANGE : ESTIMATE_RANGE;
  if (!options.skipLength && (stats.estimate < range[0] || stats.estimate > range[1])) {
    err('台本', `字数から見積もった長さが約 ${Math.round(stats.estimate / 60 * 10) / 10} 分です。${special ? '特別回は1.5〜6分' : '9〜11分'}になるよう、セリフを増減してください（ryopon の字数 ${stats.ryoponChars} 字）`);
  }
  return { errors, warnings, stats };
}
