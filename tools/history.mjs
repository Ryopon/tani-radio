// 過去回の記録と、重複を避ける仕組み（tasks/09、10、12）。
//
// 記録は local/history.json（リポジトリにも R2 にも入れない。生成用の PC にだけ置く）。
// 1回ごとに、日付、番号、タイトル、扱ったニュース（URL、記事名、媒体名）、雑学のテーマ、紹介したおたよりの受付番号を残す。
// 生成ツールは、台本チェックのあとにこの記録と照らし合わせ、同じニュース、同じ雑学のテーマ、同じおたより、同じ日の二重生成を止める。
// 同じ日に2つの生成が同時に走らないよう、local/locks/<日付>.lock で鍵をかける。
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { cleanUrl } from './script.mjs';

const ROOT = join(import.meta.dirname, '..');
export const HISTORY_FILE = join(ROOT, 'local', 'history.json');
const LOCKS = join(ROOT, 'local', 'locks');
/** これより古い鍵は、止まった生成の残りとみなして外す（ミリ秒）。 */
const STALE_LOCK = 3 * 60 * 60 * 1000;
/** 雑学のジャンルが、直近この回数続いていたら警告する。 */
const GENRE_RUN = 2;

export function readHistory(file = HISTORY_FILE) {
  if (!existsSync(file)) return { version: 1, episodes: [] };
  const data = JSON.parse(readFileSync(file, 'utf8'));
  if (data?.version !== 1 || !Array.isArray(data.episodes)) throw new Error(`${file} の形が違います（version 1 の { episodes: [] } を想定）`);
  return data;
}

/** 書きかけで止まっても壊れないよう、一時ファイルに書いてから置き換える。 */
function writeHistory(history, file) {
  mkdirSync(dirname(file), { recursive: true });
  const tmp = `${file}.tmp-${process.pid}`;
  writeFileSync(tmp, `${JSON.stringify(history, null, 1)}\n`);
  renameSync(tmp, file);
}

/** URL を比べやすい形にする（計測用の引数と # を落とし、ホストを小文字に、www. と末尾の / を外す）。 */
export function urlKey(url) {
  const clean = cleanUrl(url);
  if (!clean) return null;
  const u = new URL(clean);
  const host = u.hostname.toLowerCase().replace(/^www\./, '');
  return `${host}${u.pathname.replace(/\/+$/, '')}${u.search}`;
}

/** テーマや記事名を比べやすい形にする（全角・半角をそろえ、空白と記号を除き、小文字に）。 */
export function textKey(text) {
  return String(text ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]/gu, '');
}

/** 台本から、記録に残す1回分を作る。 */
export function entryOf(script, { number } = {}) {
  const corner = (id) => script.corners.find((c) => c.id === id);
  return {
    date: script.date,
    ...(number ? { number } : {}),
    title: script.title,
    news: (corner('news')?.topics ?? []).map((t) => ({ url: cleanUrl(t.source.url), title: t.source.title, name: t.source.name })),
    trivia: corner('trivia')?.theme ?? null,
    letters: (corner('otayori')?.topics ?? []).map((t) => t.letter.id),
    // built: 生成できた。公開の手順（tasks/09）が published にする。重複の照合は、どちらの状態の回も相手にする。
    status: 'built',
    generatedAt: new Date().toISOString(),
  };
}

/**
 * 記録と照らし合わせる。{ errors, warnings } を返す。errors があれば生成を止める。
 * force: 同じ日の記録があっても止めない（作り直し。公開済みの回には使わない）。
 */
export function checkHistory(script, history, { force = false } = {}) {
  const errors = [];
  const warnings = [];
  const past = history.episodes.filter((e) => e.date !== script.date || !force);
  if (!force && history.episodes.some((e) => e.date === script.date)) {
    errors.push(`${script.date} の回はもう作ってあります（local/history.json）。同じ日に二度は作りません。作り直すときは --force`);
  }
  const usedUrls = new Map();
  const usedTitles = new Map();
  for (const e of past) {
    for (const n of e.news ?? []) {
      const key = urlKey(n.url);
      if (key) usedUrls.set(key, e.date);
      if (n.title) usedTitles.set(textKey(n.title), e.date);
    }
  }
  const news = script.corners.find((c) => c.id === 'news')?.topics ?? [];
  news.forEach((topic, i) => {
    const key = urlKey(topic.source?.url);
    if (key && usedUrls.has(key)) errors.push(`ニュース${i + 1}本目「${topic.title}」は ${usedUrls.get(key)} の回で扱った記事です（${topic.source.url}）`);
    else if (usedTitles.has(textKey(topic.source?.title))) errors.push(`ニュース${i + 1}本目「${topic.title}」は ${usedTitles.get(textKey(topic.source.title))} の回と同じ記事名です（別のURLの同じ記事かもしれません）`);
  });
  const seen = new Set();
  news.forEach((topic, i) => {
    const key = urlKey(topic.source?.url);
    if (key && seen.has(key)) errors.push(`ニュース${i + 1}本目は、この回のほかのニュースと同じ記事です`);
    seen.add(key);
  });

  const theme = script.corners.find((c) => c.id === 'trivia')?.theme;
  if (theme) {
    const name = textKey(theme.name);
    for (const e of past) {
      const other = textKey(e.trivia?.name);
      if (!other) continue;
      if (other === name) errors.push(`雑学のテーマ「${theme.name}」は ${e.date} の回で扱いました`);
      else if (name.length >= 2 && other.length >= 2 && (other.includes(name) || name.includes(other))) {
        warnings.push(`雑学のテーマ「${theme.name}」は、${e.date} の回の「${e.trivia.name}」と近いかもしれません`);
      }
    }
    const recent = [...past].sort((a, b) => b.date.localeCompare(a.date)).filter((e) => e.date < script.date).slice(0, GENRE_RUN);
    if (recent.length === GENRE_RUN && recent.every((e) => textKey(e.trivia?.genre) === textKey(theme.genre))) {
      warnings.push(`雑学のジャンル「${theme.genre}」が ${GENRE_RUN + 1} 回続きます`);
    }
  }

  const usedLetters = new Map(past.flatMap((e) => (e.letters ?? []).map((id) => [id, e.date])));
  for (const topic of script.corners.find((c) => c.id === 'otayori')?.topics ?? []) {
    if (usedLetters.has(topic.letter.id)) errors.push(`おたより「${topic.letter.id}」は ${usedLetters.get(topic.letter.id)} の回で紹介しました`);
  }
  return { errors, warnings };
}

/** 次の回の番号。休止の日は記録に残らないので数えない。 */
export function nextNumber(history, date) {
  const before = history.episodes.filter((e) => e.date < date && Number.isInteger(e.number));
  return before.reduce((max, e) => Math.max(max, e.number), 0) + 1;
}

/** 1回分を記録に足す（同じ日のものは置き換える）。 */
export function recordEpisode(entry, file = HISTORY_FILE) {
  const history = readHistory(file);
  history.episodes = history.episodes.filter((e) => e.date !== entry.date);
  history.episodes.push(entry);
  history.episodes.sort((a, b) => a.date.localeCompare(b.date));
  writeHistory(history, file);
}

/**
 * その日の生成の鍵をかける。すでにかかっていれば例外。返り値の関数で外す。
 * 3時間より古い鍵は、止まった生成の残りとして外してからかけ直す。
 */
export function lockDate(date) {
  mkdirSync(LOCKS, { recursive: true });
  const file = join(LOCKS, `${date}.lock`);
  if (existsSync(file) && Date.now() - statSync(file).mtimeMs > STALE_LOCK) rmSync(file, { force: true });
  try {
    writeFileSync(file, JSON.stringify({ pid: process.pid, at: new Date().toISOString() }), { flag: 'wx' });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    throw new Error(`${date} の回は、ほかの生成が作っている途中です（${file}）。3時間たっても残っていれば、止まった生成の残りとして自動で外します`);
  }
  // 外すのは自分がかけた鍵だけ（古い鍵として外され、別の生成がかけ直したものを消さないように）。
  return () => {
    try {
      if (JSON.parse(readFileSync(file, 'utf8')).pid === process.pid) rmSync(file, { force: true });
    } catch {
      /* もう無ければ何もしない */
    }
  };
}

/** 記録の status を変える（公開したら published、非公開にしたら unpublished）。記録にない日は何もしない。 */
export function setStatus(date, status, file = HISTORY_FILE) {
  const history = readHistory(file);
  const entry = history.episodes.find((e) => e.date === date);
  if (!entry) return false;
  entry.status = status;
  writeHistory(history, file);
  return true;
}
