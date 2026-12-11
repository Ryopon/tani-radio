// 生成ツール。台本ファイル1つから、エンジンが再生できる1回分（episode.json と audio.mp3）を作る（tasks/17）。
// 台本チェック → 声・効果音・BGM のミックスと episode.json → 形式チェック → 尺のチェック、の順に進み、
// どこかで失敗したら、何が起きたかを出して終了コード1で止まる。前に作った出力は壊さない。
//
// 使い方: node tools/make-episode.mjs <台本.json> [オプション]
//   --out <フォルダ>       書き出し先。省くと episodes/<日付>/
//   --number <数>          回の番号（第N回）
//   --force                書き出し先がすでにあっても作り直す（公開済みの回には使わない）
//   --skip-length          尺のチェックをしない（短い試しの台本）
//   --allow-placeholder    VOICEVOX や BGM が無いとき、電子音や仮の曲で代用する（開発用。本番では使わない）
//   --sample               見本の台本（samples/）として作る。ニュースの許可リストと、おたよりの受付番号の検査を外す
//   --chars-url <URL>      episode.json に書くキャラクター素材のフォルダ。省くと /_sample/chars/（段階5で決める）
//   --chars-dir <フォルダ> 上の URL に当たるローカルのフォルダ。rig.json の表情名で台本を確かめる。省くと public/_sample/chars/
//   --emotes-url <URL>     記号演出の素材のフォルダ。省くと /_sample/emotes/
//   --engine-url <URL>     この回を再生するエンジン（/engine/<ハッシュ>/。tools/engine.mjs）。省くと書かない（見本の回）。
//                          公開する回は、毎朝の生成（tools/daily.mjs）が engines/release.json のエンジンを渡す。台本からは受け取らない
//   --stems <フォルダ>     声と BGM を別々の WAV でも書き出す（tasks/20 の聴き比べ用）
//   --no-history           過去回の記録（local/history.json）と照らし合わせず、記録にも残さない（試しの生成）
//   --letters <ファイル>   おたよりを選ぶ道具の結果（local/otayori/selected/<日付>.json）。台本の letter: { slot } に差し込む
//
// 番号を省くと、過去回の記録から次の番号を振る。カードの画像（card.image）は、台本と同じフォルダの img/ から写す。
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildEpisode } from './episode.mjs';
import { openStillRenderer } from './background-still.mjs';
import { checkCustomSource } from './custom-check.mjs';
import { HISTORY_FILE, checkHistory, entryOf, lockDate, nextNumber, readHistory, recordEpisode } from './history.mjs';
import { checkScript, cleanUrl, isDate, newsSourceOf, readScript } from './script.mjs';
import { checkLength, validateEpisode } from './validate-episode.mjs';

const ROOT = join(import.meta.dirname, '..');
/** おたよりを受け付けているか。β版では止めている（tasks/11）。止めているあいだ、見本でない台本のおたよりのコーナーは受け付けない。サイト側は src/site/notices.ts の LETTERS_OPEN。 */
const LETTERS_OPEN = false;

/** rig.json から表情とポーズの名前を読む。無ければ undefined（docs/characters.md の一覧で確かめる）。 */
export function rigNames(charsDir) {
  const faces = {};
  const poses = {};
  for (const who of ['ryopon', 'mui']) {
    const file = join(charsDir, who, 'rig.json');
    if (!existsSync(file)) return {};
    const rig = JSON.parse(readFileSync(file, 'utf8'));
    faces[who] = Object.keys(rig.faces ?? {}).filter((f) => f !== 'poke');
    poses[who] = Object.keys(rig.poses ?? {});
  }
  return { faces, poses };
}

/**
 * 台本から1回分を作って outDir に置く。失敗したら例外。make-sample.mjs からも呼ぶ。
 * 一時フォルダ（outDir と同じ親）に作り、形式チェックと尺のチェックが通ったときだけ置き換える。
 *
 * options.history: 過去回の記録（local/history.json）のパス。渡すと、その日の鍵をかけ、記録と照らし合わせて
 *   同じニュース・雑学のテーマ・おたより・同じ日の二重生成を止め、番号を記録から決め、できたら記録に足す（tools/history.mjs）。
 * options.assetsDir: 台本の card.image が指す画像を探すフォルダ（その下の img/）。
 * options.lengthWarnOnly: 尺が外れても止めずに警告にする（サンプル回）。
 * options.letters: おたよりを選ぶ道具の結果（[{ id, nickname, title, lines }]）。台本の letter: { slot } に、受付番号、ニックネーム、
 *   見出し、セリフを差し込む（docs/otayori.md の「流れ」）。台本を書く AI は、おたよりの本文を見ない。
 * options.stills: 背景の静止画を描く道具（tools/background-still.mjs の openStillRenderer）。渡すと img/bg.webp と img/thumb.jpg を書き、
 *   WebGL が使えないときの背景にする。回ごとの共有用の画像（img/og.jpg）も一緒に書く。
 */
export async function makeEpisode(script, options) {
  const { outDir, force = false, skipLength = false, lengthWarnOnly = false, allowPlaceholder = false, sample = false, log = console.log } = options;
  const charsDir = options.charsDir ?? join(ROOT, 'public', '_sample', 'chars');
  const charsUrl = options.charsUrl ?? '/_sample/chars/';
  const emotesUrl = options.emotesUrl ?? '/_sample/emotes/';

  // おたよりの枠（letter: { slot }）に、選ぶ道具の結果を差し込む。AI が受付番号を書いた台本は、見本（sample）でなければ受け付けない。
  const otayori = script.corners?.find?.((c) => c?.id === 'otayori');
  if (!sample && !LETTERS_OPEN && otayori) {
    throw new Error('おたよりは受付を止めています（tasks/11）。おたよりのコーナーを省いて、ニュースを増やしてください');
  }
  const letterTopics = (otayori?.topics ?? []).filter((t) => t?.letter);
  if (!sample && letterTopics.some((t) => t.letter.id !== undefined)) {
    throw new Error('台本のおたよりに受付番号が書かれています。letter: { "slot": 1 } の形にして、生成ツールに差し込ませてください');
  }
  if (letterTopics.some((t) => t.letter.slot !== undefined)) {
    const slots = letterTopics.map((t) => t.letter.slot);
    if (!slots.every((s) => s === 1 || s === 2) || new Set(slots).size !== slots.length) throw new Error(`おたよりの枠は slot 1 と 2 を1つずつ（数で）置いてください（今は ${JSON.stringify(slots)}）`);
    script = structuredClone(script);
    const corner = script.corners.find((c) => c.id === 'otayori');
    corner.topics = corner.topics.flatMap((topic) => {
      const letter = options.letters?.[topic.letter.slot - 1];
      if (!letter) {
        // 選ばれたおたよりが足りない日は、その枠を外す（おたよりのコーナーは無くてもよい）。
        log(`  警告 おたよりの ${topic.letter.slot} 通目がないので、その枠を外します`);
        return [];
      }
      return [{ ...topic, letter: { id: letter.id, nickname: letter.nickname }, title: letter.title ?? `${letter.nickname}さんから`, lines: letter.lines }];
    });
    if (!corner.topics.length) script.corners = script.corners.filter((c) => c !== corner);
  }

  const { faces, poses } = rigNames(charsDir);
  // ニュースの出典は、規約を確かめた媒体だけ（docs/news-sources.md）。見本の回（出典が架空）では確かめない。
  const newsSources = sample ? undefined : JSON.parse(readFileSync(join(ROOT, 'tools', 'news-sources.json'), 'utf8')).sources;
  const checked = checkScript(script, { faces, poses, skipLength: skipLength || lengthWarnOnly, newsSources });
  for (const w of checked.warnings) log(`  警告 ${w}`);
  if (checked.errors.length) throw new Error(`台本チェックに失敗しました（${checked.errors.length}件）\n${checked.errors.map((e) => `  ${e}`).join('\n')}`);
  // 出典の媒体名は、AI が書いた名前ではなく、許可リストの名前にする。
  if (newsSources) {
    script = structuredClone(script);
    for (const topic of script.corners.find((c) => c.id === 'news')?.topics ?? []) topic.source.name = newsSourceOf(cleanUrl(topic.source.url), newsSources).name;
  }
  if (!skipLength) log(`  台本チェック: 合格（字数から見積もった長さ 約${Math.round(checked.stats.estimate)}秒、mui ${checked.stats.mui}回）`);

  // カードの画像は、音声を作る前にあるかを確かめる。
  // カードの画像と、その回だけの仕掛け（とその画像）は、音声を作る前にあるかを確かめる。
  const topics = script.corners.flatMap((c) => c.topics ?? []);
  const customs = topics.map((t) => t.custom).filter(Boolean);
  const images = [...new Set([...topics.map((t) => t.card?.image), ...topics.flatMap((t) => t.prop?.images ?? []), ...customs.flatMap((c) => c.images ?? [])].filter(Boolean))];
  const modules = [...new Set(customs.map((c) => `custom/${c.module}`))];
  const missingFiles = [...images, ...modules].filter((name) => !options.assetsDir || !existsSync(join(options.assetsDir, name)));
  if (missingFiles.length) throw new Error(`台本が使うファイルがありません: ${missingFiles.join('、')}（${options.assetsDir ?? 'フォルダが指定されていません'}）`);
  // 静的チェックに落ちた仕掛けは外して、仕掛けなしで作る（壊れても番組本体は止まらない）。
  const dropped = new Set();
  for (const name of modules) {
    const problems = checkCustomSource(readFileSync(join(options.assetsDir, name), 'utf8'));
    if (!problems.length) continue;
    dropped.add(name);
    log(`  警告 その回だけの仕掛け ${name} を外します（${problems.join('、')}）`);
  }
  if (dropped.size) {
    script = structuredClone(script);
    for (const topic of script.corners.flatMap((c) => c.topics ?? [])) if (topic.custom && dropped.has(`custom/${topic.custom.module}`)) delete topic.custom;
    modules.splice(0, modules.length, ...modules.filter((name) => !dropped.has(name)));
  }

  const unlock = options.history ? lockDate(script.date) : () => {};
  const tmp = join(dirname(outDir), `.tmp-${script.date}-${process.pid}`);
  try {
    let number = options.number;
    if (options.history) {
      const history = readHistory(options.history);
      const found = checkHistory(script, history, { force });
      for (const w of found.warnings) log(`  警告 記録: ${w}`);
      if (found.errors.length) throw new Error(`過去回の記録と重なります（${found.errors.length}件）\n${found.errors.map((e) => `  ${e}`).join('\n')}`);
      number ??= nextNumber(history, script.date);
    }
    if (existsSync(outDir) && !force) throw new Error(`${outDir} はすでにあります。作り直すときは --force を付けてください（公開済みの回は作り直さない）`);
    // 前に強制終了した生成の一時フォルダが残っていれば消す（同じ日の生成は鍵で1つに限っている）。
    if (existsSync(dirname(outDir))) {
      for (const name of readdirSync(dirname(outDir))) if (name.startsWith(`.tmp-${script.date}-`)) rmSync(join(dirname(outDir), name), { recursive: true, force: true });
    }

    const built = await buildEpisode(script, {
      outDir: tmp,
      characters: { ryopon: `${charsUrl}ryopon/`, mui: `${charsUrl}mui/` },
      emotes: emotesUrl,
      engine: options.engineUrl,
      number,
      background: options.stills ? 'img/bg.webp' : options.background,
      allowPlaceholder,
      stems: options.stems,
      log: options.verbose ? log : undefined,
    });
    for (const note of built.notes) log(`  ${note}`);
    if (options.stills) {
      const info = { title: built.episode.title, number: built.episode.number, share: script.share };
      const stills = await options.stills.render(script.scene ?? { kind: 'valley' }, script.date, tmp, info, log);
      // 共有用の画像のつかみ、物の説明、代替テキスト（docs/share-image.md の 8）を回に持たせる。公開の道具が一覧に写す。
      if (stills.share) {
        built.episode.share = stills.share;
        writeFileSync(join(tmp, 'episode.json'), JSON.stringify(built.episode, null, 1));
      }
    }
    // 回のフォルダに添えるファイル（背景の静止画、カードの画像）。名前は呼ぶ側と台本チェックが決めたものだけ。
    const extra = { ...options.extraFiles, ...Object.fromEntries([...images, ...modules].map((name) => [name, join(options.assetsDir, name)])) };
    for (const [name, from] of Object.entries(extra)) {
      mkdirSync(dirname(join(tmp, name)), { recursive: true });
      copyFileSync(from, join(tmp, name));
    }

    const errors = validateEpisode(built.episode, { dir: tmp, assetPrefix: commonPrefix(charsUrl, emotesUrl), charsDir: dirname(charsDir), allowPlaceholder, checkEngine: !!options.engineUrl });
    if (errors.length) throw new Error(`形式チェックに失敗しました（${errors.length}件）\n${errors.map((e) => `  ${e}`).join('\n')}`);
    if (!skipLength) {
      const length = checkLength(built.episode);
      log(length.table.map((l) => `  ${l}`).join('\n'));
      for (const w of length.warnings) log(`  警告 尺: ${w}`);
      if (length.errors.length) {
        const message = `尺のチェックに失敗しました。全体を9〜11分にしてください。コーナーごとの長さは上の表のとおりです\n  ${length.errors.join('\n  ')}`;
        if (!lengthWarnOnly) throw new Error(message);
        log(`  警告 ${message}`);
      }
    }

    // 古いフォルダを退避してから新しいものを置き、最後に退避を消す（Windows ではフォルダの上に名前を変えられないため）。
    // 置けなかったときは、退避したものを元に戻してから止める。
    const old = `${tmp}-old`;
    const hadOld = existsSync(outDir);
    if (hadOld) renameWithRetry(outDir, old);
    try {
      renameWithRetry(tmp, outDir);
    } catch (error) {
      if (hadOld) renameSync(old, outDir);
      throw new Error(`${outDir} に置けませんでした（${error.code ?? error.message}）。ほかのプログラムがフォルダを開いていないか確かめてください`, { cause: error });
    }
    rmSync(old, { recursive: true, force: true });
    if (options.history) recordEpisode(entryOf(script, { number }), options.history);
    return built.episode;
  } finally {
    rmSync(tmp, { recursive: true, force: true });
    unlock();
  }
}

/**
 * フォルダの名前を変える。Windows では、ウイルス対策や開発サーバーの監視が中のファイルを一瞬つかんでいて
 * EPERM・EBUSY になることがあるので、少し待って数回やり直す。
 */
function renameWithRetry(from, to) {
  for (let attempt = 0; ; attempt++) {
    try {
      renameSync(from, to);
      return;
    } catch (error) {
      if (!['EPERM', 'EBUSY', 'EACCES'].includes(error.code)) throw error;
      if (attempt >= 8) {
        // それでも変えられないときは、写してから元を消す（移し先がまだ無いときだけ。途中で止まると半端なフォルダが残りうる）。
        if (existsSync(to)) throw error;
        cpSync(from, to, { recursive: true });
        rmSync(from, { recursive: true, force: true });
        return;
      }
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 250);
    }
  }
}

/** 2つのURLの共通の頭（"/_sample/" など）。素材のURLが指してよい範囲として形式チェックに渡す。 */
function commonPrefix(a, b) {
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return a.slice(0, a.lastIndexOf('/', i - 1) + 1) || '/';
}

// ---------- コマンドとして使うとき ----------
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2);
  const value = (name) => {
    const at = args.indexOf(name);
    return at >= 0 ? args[at + 1] : undefined;
  };
  const withValue = new Set(['--out', '--number', '--chars-url', '--chars-dir', '--emotes-url', '--engine-url', '--stems', '--letters']);
  const file = args.find((a, i) => !a.startsWith('--') && !withValue.has(args[i - 1]));
  if (!file) {
    console.error('使い方: node tools/make-episode.mjs <台本.json> [--out <フォルダ>] [--number <数>] [--force] [--skip-length] [--allow-placeholder]');
    process.exit(2);
  }
  try {
    const script = readScript(file);
    const date = isDate(script.date) ? script.date : null;
    if (!date && !value('--out')) throw new Error('台本の date が YYYY-MM-DD ではないので、書き出し先を決められません');
    const number = value('--number') === undefined ? undefined : Number(value('--number'));
    if (number !== undefined && !(Number.isInteger(number) && number > 0)) throw new Error('--number は1以上の整数にしてください');
    const outDir = resolve(value('--out') ?? join(ROOT, 'episodes', date));
    console.log(`${file} から ${outDir} を作ります`);
    // 背景の静止画は Chrome で描く。描けなければ止まる（--allow-placeholder のときは静止画なしで続ける）。
    const charsDir = value('--chars-dir') ? resolve(value('--chars-dir')) : join(ROOT, 'public', '_sample', 'chars');
    let stills;
    try {
      stills = await openStillRenderer(charsDir, value('--engine-url'));
    } catch (error) {
      if (!args.includes('--allow-placeholder')) throw error;
      console.warn(`  警告 ${error.message}。静止画の背景なしで作ります`);
    }
    const episode = await makeEpisode(script, {
      stills,
      outDir,
      number,
      force: args.includes('--force'),
      skipLength: args.includes('--skip-length'),
      allowPlaceholder: args.includes('--allow-placeholder'),
      sample: args.includes('--sample'),
      charsUrl: value('--chars-url'),
      charsDir,
      emotesUrl: value('--emotes-url'),
      engineUrl: value('--engine-url'),
      letters: value('--letters') && JSON.parse(readFileSync(resolve(value('--letters')), 'utf8')),
      stems: value('--stems') && resolve(value('--stems')),
      assetsDir: dirname(resolve(file)),
      history: args.includes('--no-history') ? undefined : HISTORY_FILE,
      verbose: true,
    });
    await stills?.close();
    console.log(`できました: ${outDir}（${episode.duration}秒）`);
  } catch (error) {
    console.error(`生成を止めました: ${error.message}`);
    process.exit(1);
  }
}
