import { playPoke } from './poke-sound';
import css from './style.css?inline';
import { FINISHED, positionKey } from './progress';
import { muiText, Stage } from './stage';
import type { Episode, SubtitleSeg } from './types';
import { BOUNCE, EASE, SHOW_NAME, dayLabel, externalLink, formatTime, h, icon, iconButton, makeSheet, safeUrl, still } from './ui';

/**
 * 番組の画面を置く側（サイトの殻）とのつなぎ。エンジンは回ごとに固定され、殻は古いエンジンも動かし続けるので、
 * PlayerHost と Player の形は、src/engine/index.ts の ENGINE_API ごとに変えない（docs/engine-design.md の「殻とエンジンのつなぎ」）。
 */
export interface PlayerHost {
  /** 再生に使う音声要素。押した操作の中で鳴らせる状態にしてから渡すと、そのまま再生を始められる。 */
  audio: HTMLAudioElement;
  /** 開いてすぐ再生を始めるか。ブラウザに止められたら（押す操作がないまま開いたときなど）、再生を促す面を出す。 */
  autoplay: boolean;
  openMenu(): void;
  /** アーカイブへ戻る。見出しの∨から呼ぶ。 */
  close(): void;
  /** おたよりのフォームを開く。受付を止めているあいだは渡さず、番組の画面からおたよりの入口を消す。 */
  openLetter?(episode: Episode): void;
  openLegal(episode: Episode): void;
  /** 番組の終わりの「次の回」。 */
  next(): void;
}

export interface Player {
  /** 番組の画面。中身は open の shadow root の中にあり、エンジンの CSS だけで描く。殻は枠に入れて置く（位置は枠いっぱい）。 */
  readonly el: HTMLElement;
  readonly episode: Episode;
  /** 選局の砂嵐を出す。 */
  tune(duration: number, strength: number): void;
  /** 殻のスワイプ（下に払ってアーカイブへ戻る）を、この操作の上では始めないか。path は event.composedPath()。 */
  blocksGesture(path: readonly EventTarget[]): boolean;
  /** 番組の画面の中で、面（番組表など）を開いているか。開いているあいだ、殻はスワイプを始めない。 */
  hasModal(): boolean;
  destroy(): void;
}

/** このエンジンの CSS。shadow root に付ける。CSP の style-src に関わらないよう、<style> ではなく構築した CSSStyleSheet にする。 */
let sheet: CSSStyleSheet | undefined;
function engineSheet(): CSSStyleSheet {
  if (!sheet) {
    sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
  }
  return sheet;
}

/** 対応する episode.json の形式の版。殻ではなくエンジンが確かめる（新しいエンジンが新しい形式を読めるように）。 */
const SUPPORTED_SCHEMA = 1;

/** 操作の起きた要素。shadow root の外で受けると shadow のホストに付け替わるので、composedPath の頭を見る。 */
const originOf = (event: Event): Element | null => {
  const first = event.composedPath()[0];
  return first instanceof Element ? first : null;
};

/**
 * 共有の音声要素を、いまどの回の画面が使っているか。前の回を片付けるときに、次の回の再生を止めないために見る。
 * 前の回と次の回は版の違うエンジン（別のモジュール）のことがあるので、モジュールの中の変数ではなく、
 * 音声要素とページ全体に Symbol.for のキーで書く（docs/engine-design.md の「殻とエンジンのつなぎ」。キーは変えない）。
 */
const AUDIO_OWNER = Symbol.for('tani-radio.audio-owner');
/** ロック画面の表示と操作をいま持っている回の印（ページ全体に置く）。 */
const SESSION_OWNER = Symbol.for('tani-radio.session-owner');
type Marked = Record<symbol, symbol | undefined>;
const audioOwner = (audio: HTMLAudioElement): symbol | undefined => (audio as unknown as Marked)[AUDIO_OWNER];
const sessionMarks = globalThis as unknown as Marked;

/** 番組表の行と、前後の話題への移動の単位。 */
interface Topic {
  chapter: number;
  /** コーナー内の話題の番号。コーナーの頭（最初の話題より前の部分、または話題のないコーナー）なら -1。 */
  item: number;
  start: number;
  title: string;
}

/** 話題の帯とバーに出すコーナーの短い名前。台本の short がなければ id で引き、なければ title。 */
const SHORT: Record<string, string> = { op: 'OP', intro: '紹介', news: 'ニュース', trivia: '雑学', otayori: 'おたより', ed: 'ED' };
const SPEAKER = { ryopon: 'りょぽん', mui: 'むい' } as const;
const RATES = [1, 1.5, 2];
/** 会話枠に1字ずつ出す間隔（秒、再生位置で数えるので、再生速度に合わせて速まる）。 */
const TYPE_STEP = 0.038;
/** 前の話題のボタンで、いまの話題の頭へ戻るか前の話題へ行くかの境目（秒）。 */
const RESTART_WINDOW = 1.5;
/** 番組表の下に出す、AI 生成の表示（文面は src/site/notices.ts の SHORT_NOTICE と同じ。エンジンは殻に依存しないので持つ）。 */
const AI_NOTICE = '番組の台本と声は、AIと合成音声で作っています。内容が正しいとは限りません。';
const VOLUME_KEY = 'tani-radio:volume';

/**
 * 音量のボタンを出すか。PC（マウスで操作する画面）だけに出す。スマホとタブレットは本体のボタンで変える（2026-11-23 本人の指示）。
 * iPhone と iPad はページから音量を変えられない。新しい iOS は volume に書いた値を読み返せるのに音は変わらないので、
 * 値の読み返しだけでは見分けられない。Web Audio を通せば変えられるが、画面を消すと音が止まるので使わない。
 */
function volumeAdjustable(): boolean {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return false;
  // iPadOS の Safari は Mac と名乗るので、タッチの点の数で見分ける（マウスをつないだ iPad など）。
  if (/iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)) return false;
  try {
    const probe = new Audio();
    probe.volume = 0.5;
    return Math.abs(probe.volume - 0.5) < 0.01;
  } catch {
    return false;
  }
}

/** 前に選んだ音量（0〜1）。保存できない環境や、まだ選んでいなければ undefined。 */
function loadVolume(): number | undefined {
  try {
    const raw = localStorage.getItem(VOLUME_KEY);
    const value = raw === null ? NaN : Number(raw);
    return value >= 0 && value <= 1 ? value : undefined;
  } catch {
    return undefined;
  }
}

function saveVolume(value: number): void {
  try {
    localStorage.setItem(VOLUME_KEY, String(Math.round(value * 100) / 100));
  } catch {
    /* 保存できなくても音量は変わる */
  }
}

/** t の時点までに始まった最後の区間。台詞の合間でも、直前の台詞を出したままにするのに使う。 */
function lastStarted<T extends { start: number }>(segs: readonly T[] | undefined, t: number): T | undefined {
  if (!segs) return undefined;
  let found: T | undefined;
  for (const seg of segs) {
    if (seg.start > t) break;
    found = seg;
  }
  return found;
}

/** 1回分の番組の画面を作る。el を置く場所は呼ぶ側が決め、閉じるときは destroy を呼ぶ。 */
export async function mountPlayer(episode: Episode, base: URL, host: PlayerHost): Promise<Player> {
  if (episode.schema !== SUPPORTED_SCHEMA) throw new Error(`対応していない形式です（schema ${episode.schema}）`);
  const duration = episode.duration;
  const audio = host.audio;
  audio.pause();
  const owner = Symbol(episode.date);
  (audio as unknown as Marked)[AUDIO_OWNER] = owner;
  audio.src = new URL(episode.audio, base).href;
  audio.playbackRate = 1;
  const stage = await Stage.create(episode, base);
  const day = dayLabel(episode.date);
  const cleanups: (() => void)[] = [() => stage.destroy()];

  const chapters = episode.chapters;
  const shortName = (i: number): string => chapters[i].short ?? SHORT[chapters[i].id] ?? chapters[i].title;
  /** コーナー i の区間。最初のコーナーは0秒から数える。 */
  const span = (i: number): [number, number] => [i === 0 ? 0 : chapters[i].start, chapters[i + 1]?.start ?? duration];

  const topics: Topic[] = chapters.flatMap((chapter, c) => {
    const items = chapter.items ?? [];
    const list: Topic[] = [];
    if (items.length === 0 || items[0].start > chapter.start + 0.05) {
      list.push({ chapter: c, item: -1, start: chapter.start, title: chapter.title });
    }
    items.forEach((item, i) => list.push({ chapter: c, item: i, start: item.start, title: item.title }));
    return list;
  });
  const topicAt = (t: number): number => {
    let found = 0;
    topics.forEach((topic, i) => {
      if (topic.start <= t + 0.01) found = i;
    });
    return found;
  };

  // ---------- 続きから再生（保存できない環境では何もしない） ----------
  const loadPosition = (): number => {
    try {
      const saved = Number(localStorage.getItem(positionKey(episode.date)));
      return saved > 5 && saved < duration * FINISHED ? saved : 0;
    } catch {
      return 0;
    }
  };
  let lastSaved = 0;
  const savePosition = (t: number): void => {
    lastSaved = t;
    try {
      localStorage.setItem(positionKey(episode.date), String(Math.floor(t)));
    } catch {
      /* 保存できなくても再生は続ける */
    }
  };

  // ---------- 見出し ----------
  const head = h('header', 'head glass');
  const headText = h('div', 'head-text');
  headText.append(h('p', 'head-title', episode.title), h('p', 'head-meta', episode.number ? `第${episode.number}回・${day}` : day));
  const menuButton = iconButton('menu', 'メニュー', 'btn-glass');
  menuButton.addEventListener('click', () => host.openMenu());
  const down = iconButton('down', 'アーカイブへ戻る', 'btn-glass');
  down.addEventListener('click', () => host.close());
  const headKeys = h('div', 'head-keys');
  headKeys.append(menuButton, down);
  head.append(headText, headKeys);

  // ---------- 会話枠 ----------
  const say = h('div', 'say');
  const sayTag = h('span', 'say-tag');
  const sayText = h('p', 'say-text');
  const sayShown = h('span');
  const sayRest = h('span', 'say-rest');
  sayText.append(sayShown, sayRest);
  const sayNext = h('span', 'say-next', '▼', { 'aria-hidden': 'true' });
  const sayLive = h('p', 'visually-hidden', '', { 'aria-live': 'polite' });
  say.append(sayTag, sayText, sayNext, sayLive);

  // ---------- いまの話題の帯 ----------
  const topicBand = h('button', 'topic', '', { type: 'button', 'aria-label': '番組表を開く' });
  const topicTag = h('span', 'topic-tag');
  const topicTitle = h('span', 'topic-title');
  const topicText = h('span', 'topic-text');
  topicText.append(topicTag, topicTitle);
  topicBand.append(topicText, icon('list'));
  // ニュースの話題のあいだは、帯の右に出典の記事へのリンクを出す（いつでも開けるように）。
  const topicSource = h('a', 'topic-source', '', { target: '_blank', rel: 'noopener noreferrer' });
  topicSource.append(h('span', '', '出典'), icon('external'));
  topicSource.hidden = true;
  const topicRow = h('div', 'topic-row');
  topicRow.append(topicBand, topicSource);

  // ---------- 進み具合のバー ----------
  const bar = h('div', 'bar', '', { role: 'slider', tabindex: '0', 'aria-label': '再生位置', 'aria-valuemin': '0', 'aria-valuemax': String(Math.round(duration)) });
  const segs = h('div', 'bar-segs');
  const labels = h('div', 'bar-labels', '', { 'aria-hidden': 'true' });
  const segEls = chapters.map((chapter, i) => {
    const [from, to] = span(i);
    const seg = h('div', 'seg');
    seg.style.flexGrow = String(Math.max(to - from, 0.001));
    const fill = h('div', 'seg-fill');
    seg.append(fill);
    for (const item of chapter.items ?? []) {
      if (item.start <= from + 0.05) continue;
      const tick = h('i', 'seg-tick');
      tick.style.left = `${((item.start - from) / (to - from)) * 100}%`;
      seg.append(tick);
    }
    segs.append(seg);
    const label = h('span', 'bar-label', shortName(i));
    label.style.flexGrow = seg.style.flexGrow;
    labels.append(label);
    return { seg, fill, label };
  });
  const knob = h('div', 'bar-knob');
  const scrubTime = h('span', 'bar-time', '', { 'aria-hidden': 'true' });
  segs.append(knob, scrubTime);
  bar.append(segs);

  /** バーの区切りの位置（px）。描き直しのたびに測らないよう、大きさが変わったときだけ測る。 */
  let geometry: { left: number; width: number }[] = [];
  const measure = (): void => {
    geometry = segEls.map(({ seg }) => ({ left: seg.offsetLeft, width: seg.offsetWidth }));
  };
  const xOf = (t: number): number => {
    const i = chapters.findIndex((_, c) => t < span(c)[1]);
    const c = i < 0 ? chapters.length - 1 : i;
    const [from, to] = span(c);
    const g = geometry[c];
    if (!g) return 0;
    return g.left + Math.min(Math.max((t - from) / (to - from), 0), 1) * g.width;
  };
  const timeOf = (x: number): number => {
    for (let c = 0; c < chapters.length; c++) {
      const g = geometry[c];
      const [from, to] = span(c);
      if (x < g.left + g.width || c === chapters.length - 1) {
        // 端の2pxは端そのものとみなす（最後まで送れるように）。
        const p = (x - g.left) / g.width;
        return from + (p * g.width >= g.width - 2 ? 1 : Math.max(p, 0)) * (to - from);
      }
    }
    return 0;
  };

  // ---------- ボタンの段 ----------
  // 再生ボタンを真ん中に置き、左に音量（PC だけ）、右に速度。時間は常には出さず、バーをなぞるあいだだけつまみの上に出す。
  const keys = h('div', 'keys');
  const prev = iconButton('prev', '前の話題', 'btn-glass btn-step');
  const play = iconButton('play', '再生', 'btn-play');
  const next = iconButton('next', '次の話題', 'btn-glass btn-step');
  const center = h('div', 'keys-center');
  center.append(prev, play, next);
  const speed = h('button', 'btn btn-glass btn-speed', '1x', { type: 'button', 'aria-label': '再生速度 1倍', title: '再生速度' });
  const lead = h('div', 'keys-lead');
  const side = h('div', 'keys-side');
  // 音量。iPhone と iPad は音声の音量をページから変えられない（本体のボタンだけ）ので、変えられる環境でだけ出す。
  if (volumeAdjustable()) {
    const volumeButton = iconButton('volume', '音量', 'btn-glass btn-volume');
    volumeButton.setAttribute('aria-expanded', 'false');
    const pop = h('div', 'volume-pop glass', '', { role: 'group', 'aria-label': '音量' });
    pop.hidden = true;
    const mute = iconButton('volume', '消音', 'btn-volume-mute');
    const slider = h('input', 'volume-slider', '', { type: 'range', min: '0', max: '100', step: '1', 'aria-label': '音量' });
    pop.append(mute, slider);
    const show = (): void => {
      const level = audio.muted ? 0 : audio.volume;
      const name = level === 0 ? 'volumeOff' : level < 0.5 ? 'volumeLow' : 'volume';
      volumeButton.replaceChildren(icon(name));
      mute.replaceChildren(icon(level === 0 ? 'volumeOff' : 'volume'));
      mute.setAttribute('aria-label', audio.muted ? '消音を解除' : '消音');
      slider.value = String(Math.round(level * 100));
      slider.style.setProperty('--fill', `${Math.round(level * 100)}%`);
    };
    const saved = loadVolume();
    if (saved !== undefined) audio.volume = saved;
    show();
    slider.addEventListener('input', () => {
      audio.volume = Number(slider.value) / 100;
      audio.muted = false;
      saveVolume(audio.volume);
    });
    mute.addEventListener('click', () => {
      // 音量 0 のときの解除は、半分の音量に戻す。
      if (audio.muted || audio.volume === 0) {
        audio.muted = false;
        if (audio.volume === 0) audio.volume = 0.5;
        saveVolume(audio.volume);
      } else audio.muted = true;
    });
    audio.addEventListener('volumechange', show);
    cleanups.push(() => audio.removeEventListener('volumechange', show));
    const close = (): void => {
      pop.hidden = true;
      volumeButton.setAttribute('aria-expanded', 'false');
    };
    volumeButton.addEventListener('click', () => {
      pop.hidden = !pop.hidden;
      volumeButton.setAttribute('aria-expanded', String(!pop.hidden));
      if (!pop.hidden) slider.focus();
    });
    const outside = (event: PointerEvent): void => {
      const at = originOf(event);
      if (!pop.hidden && !(at && (pop.contains(at) || volumeButton.contains(at)))) close();
    };
    const escape = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' && !pop.hidden) {
        close();
        volumeButton.focus();
      }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    cleanups.push(() => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    });
    const wrap = h('div', 'volume');
    wrap.append(pop, volumeButton);
    lead.append(wrap);
  }
  side.append(speed);
  keys.append(lead, center, side);

  const track = h('div', 'track');
  track.append(bar, labels);
  const panel = h('section', 'panel', '', { 'aria-label': '操作盤' });
  panel.append(say, topicRow, track, keys);

  /** 話題ごとの出典（ニュースの話題だけ）。その話題の頭に始まるカードの出典を使う。 */
  const sourceOfTopic = topics.map((topic) => {
    if (topic.item < 0) return undefined;
    const card = (episode.tracks.card ?? []).find((seg) => Math.abs(seg.start - topic.start) < 0.05);
    const url = card?.source && safeUrl(card.source.url);
    return card?.source && url ? { name: card.source.name, url } : undefined;
  });

  // ---------- 番組の終わり ----------
  // 舞台全体をぼかし、その上に今日の話題の一覧を出す。行を押すと、その話題から聞き直せる。
  const ending = h('div', 'ending', '', { role: 'region', 'aria-label': '今日の放送のまとめ' });
  ending.hidden = true;
  const endingCard = h('div', 'ending-card glass');
  const endingList = h('div', 'ending-list');
  topics.forEach((topic, i) => {
    const id = chapters[topic.chapter].id;
    // OP と ED、話題のあるコーナーの前置きは載せない（中身のある話題だけ）。
    if (id === 'op' || id === 'ed' || (topic.item < 0 && (chapters[topic.chapter].items?.length ?? 0) > 0)) return;
    const row = h('div', 'ending-row');
    const button = h('button', 'ending-jump', '', { type: 'button' });
    button.append(h('span', 'ending-tag', shortName(topic.chapter)), h('span', 'ending-title', topic.title), h('span', 'ending-time', formatTime(topic.start)));
    button.addEventListener('click', () => {
      jump(topic.start, 0.12, 0.3);
      void audio.play().catch(() => {});
    });
    row.append(button);
    const source = sourceOfTopic[i];
    if (source) row.append(externalLink(`出典 ${source.name}`, source.url, 'ending-source'));
    endingList.append(row);
  });
  const endingNext = h('button', 'btn btn-pill btn-pill-dark', '次の回', { type: 'button' });
  endingNext.addEventListener('click', () => host.next());
  const endingKeys = h('div', 'ending-keys');
  const openLetter = host.openLetter;
  if (openLetter) {
    const endingLetter = h('button', 'btn btn-pill', 'おたより', { type: 'button' });
    endingLetter.addEventListener('click', () => openLetter(episode));
    endingKeys.append(endingLetter);
  }
  endingKeys.append(endingNext);
  endingCard.append(h('p', 'ending-heading', '今日の放送'), endingList, endingKeys);
  ending.append(endingCard);

  // ---------- 番組表 ----------
  const programSheet = makeSheet(`番組表・${day}`);
  const programRows: HTMLElement[] = [];
  /** 話題の番号 → 番組表の行。話題の行を省いたコーナーは、コーナーの行が受け持つ。 */
  const rowOfTopic: HTMLElement[] = [];
  const programList = h('div', 'prog');
  const jumpButton = (title: string, start: number, className: string): HTMLButtonElement => {
    const button = h('button', `prog-row ${className}`, '', { type: 'button' });
    button.append(h('span', 'prog-title', title), h('span', 'prog-time', formatTime(start)));
    button.addEventListener('click', () => {
      programSheet.close();
      jump(start, 0.12, 0.3);
      if (audio.paused) void audio.play().catch(() => {});
    });
    return button;
  };
  chapters.forEach((chapter, c) => {
    const items = chapter.items ?? [];
    const chapterRow = jumpButton(chapter.title, chapter.start, 'prog-chapter');
    programList.append(chapterRow);
    programRows.push(chapterRow);
    // コーナーに話題が1つしかなく、始まりが同じなら、話題の行は省く。
    const folded = items.length === 1 && Math.abs(items[0].start - chapter.start) < 0.05;
    topics.forEach((topic, i) => {
      if (topic.chapter === c && (topic.item === -1 || folded)) rowOfTopic[i] = chapterRow;
    });
    if (folded) return;
    items.forEach((item, n) => {
      const row = jumpButton(item.title, item.start, 'prog-item');
      const wrap = h('div', 'prog-item-wrap');
      wrap.append(row);
      // ニュースの出典は、その話題の行の下に添える。
      const card = (episode.tracks.card ?? []).find((seg) => Math.abs(seg.start - item.start) < 0.05);
      const url = card?.source && safeUrl(card.source.url);
      if (card?.source && url) wrap.append(externalLink(`出典 ${card.source.name}`, url, 'prog-source'));
      programList.append(wrap);
      programRows.push(row);
      const index = topics.findIndex((topic) => topic.chapter === c && topic.item === n);
      if (index >= 0) rowOfTopic[index] = row;
    });
  });
  const programNote = h('p', 'sheet-note', `${AI_NOTICE} `);
  const legalLink = h('button', 'link', '免責事項とクレジット', { type: 'button' });
  legalLink.addEventListener('click', () => {
    programSheet.close();
    host.openLegal(episode);
  });
  programNote.append(legalLink);
  programSheet.body.append(programList);
  if (openLetter) {
    const letterFromProgram = h('button', 'btn btn-wide', 'この回におたよりを送る', { type: 'button' });
    letterFromProgram.addEventListener('click', () => {
      programSheet.close();
      openLetter(episode);
    });
    programSheet.body.append(letterFromProgram);
  }
  programSheet.body.append(programNote);

  const root = h('div', 'player', '', { role: 'region', 'aria-label': '番組' });
  // ---------- 再生を促す面 ----------
  // 自動再生がブラウザに止められたときだけ出す（URL を直接開いたときのスマホなど）。番組の画面をぼかし、タイトルと再生のボタンを出す。
  const prompt = h('div', 'start-prompt', '', { role: 'dialog', 'aria-modal': 'true', 'aria-label': '再生をはじめる' });
  prompt.hidden = true;
  const promptCard = h('div', 'start-card glass');
  const promptPlay = h('button', 'start-play', '', { type: 'button' });
  promptPlay.append(icon('play'), h('span', '', '再生する'));
  promptCard.append(
    h('p', 'start-meta', episode.number ? `第${episode.number}回・${day}` : day),
    h('p', 'start-title', episode.title),
    promptPlay,
  );
  prompt.append(promptCard);
  const hidePrompt = (): void => {
    prompt.hidden = true;
  };
  const showPrompt = (): void => {
    prompt.hidden = false;
    // 表示が切り替わってから移す（同じ流れの中だと移らないことがある）。
    requestAnimationFrame(() => promptPlay.focus({ preventScroll: true }));
  };
  promptPlay.addEventListener('click', () => {
    hidePrompt();
    void audio.play().catch(() => {});
  });
  // ほかの操作（ロック画面、キーボードなど）で再生が始まったら閉じる。
  audio.addEventListener('play', hidePrompt);
  cleanups.push(() => audio.removeEventListener('play', hidePrompt));

  root.append(stage.el, head, ending, panel, programSheet.dialog, prompt);
  // 番組の画面は shadow root の中に作り、このエンジンの CSS だけで描く（殻や別の版のエンジンの CSS と混ざらないように）。
  const shell = h('div');
  const shadow = shell.attachShadow({ mode: 'open' });
  shadow.adoptedStyleSheets = [engineSheet()];
  shadow.append(root);

  // 舞台は操作盤の上端に合わせて置く。
  const relayout = (): void => {
    if (!root.isConnected) return;
    stage.layout(root.clientWidth, panel.offsetTop);
    root.style.setProperty('--panel-h', `${panel.offsetHeight}px`);
    measure();
  };
  const observer = new ResizeObserver(relayout);
  observer.observe(root);
  observer.observe(panel);
  cleanups.push(() => observer.disconnect());

  // ---------- 操作 ----------
  function seekTo(t: number): void {
    audio.currentTime = Math.min(Math.max(t, 0), duration - 0.05);
  }
  /** 話題を移る。選局の砂嵐を出し、バーのつまみを少し行き過ぎて止める。 */
  function jump(t: number, staticLength: number, staticStrength: number): void {
    const fromX = xOf(audio.currentTime);
    seekTo(t);
    stage.tune(staticLength, staticStrength);
    if (!still()) {
      const dx = fromX - xOf(t);
      knob.animate([{ translate: `${dx}px 0` }, { translate: '0 0' }], { duration: 220, easing: BOUNCE });
    }
  }
  const toggle = (): void => {
    if (audio.paused) void audio.play().catch(() => {});
    else audio.pause();
  };
  const stepTopic = (direction: 1 | -1): void => {
    const t = audio.currentTime;
    const i = topicAt(t);
    if (direction > 0) {
      if (i + 1 < topics.length) jump(topics[i + 1].start, 0.12, 0.3);
    } else if (t - topics[i].start >= RESTART_WINDOW) {
      jump(topics[i].start, 0.12, 0.3);
    } else {
      jump(i === 0 ? 0 : topics[i - 1].start, 0.12, 0.3);
    }
  };
  const chapterStep = (direction: 1 | -1): void => {
    const t = audio.currentTime;
    const starts = chapters.map((chapter) => chapter.start);
    const target = direction > 0 ? starts.find((s) => s > t + 0.5) : [...starts].reverse().find((s) => s < t - 2);
    seekTo(target ?? (direction > 0 ? duration : 0));
  };

  play.addEventListener('click', toggle);
  prev.addEventListener('click', () => stepTopic(-1));
  next.addEventListener('click', () => stepTopic(1));
  speed.addEventListener('click', () => {
    const rate = RATES[(RATES.indexOf(audio.playbackRate) + 1) % RATES.length] ?? 1;
    audio.playbackRate = rate;
    speed.textContent = `${rate}x`;
    speed.setAttribute('aria-label', `再生速度 ${rate}倍`);
  });
  topicBand.addEventListener('click', () => programSheet.open());

  // バーを押す、なぞる
  let scrubbing = false;
  const scrubTo = (event: PointerEvent): void => {
    const rect = segs.getBoundingClientRect();
    seekTo(timeOf(event.clientX - rect.left));
  };
  bar.addEventListener('pointerdown', (event) => {
    scrubbing = true;
    bar.classList.add('scrubbing');
    bar.setPointerCapture(event.pointerId);
    scrubTo(event);
  });
  bar.addEventListener('pointermove', (event) => {
    if (scrubbing) scrubTo(event);
  });
  const endScrub = (): void => {
    if (!scrubbing) return;
    scrubbing = false;
    bar.classList.remove('scrubbing');
    stage.tune(0.1, 0.22);
  };
  bar.addEventListener('pointerup', endScrub);
  bar.addEventListener('pointercancel', endScrub);
  bar.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      seekTo(audio.currentTime + (event.key === 'ArrowLeft' ? -5 : 5));
    }
  });

  const onKey = (event: KeyboardEvent): void => {
    if (originOf(event)?.closest('input, textarea, button, a, dialog, [role="slider"]')) return;
    if (document.querySelector('dialog[open]') || shadow.querySelector('dialog[open]')) return;
    if (event.key === ' ') {
      event.preventDefault();
      toggle();
    } else if (event.key === 'ArrowLeft') stepTopic(-1);
    else if (event.key === 'ArrowRight') stepTopic(1);
  };
  document.addEventListener('keydown', onKey);
  cleanups.push(() => document.removeEventListener('keydown', onKey));

  // ロック画面や通知からの操作
  if ('mediaSession' in navigator) {
    const session = navigator.mediaSession;
    // ロック画面の絵はサイトのアイコン（正方形で、どの回にもある）。
    const artwork = [192, 512].map((size) => ({ src: new URL(`/icon-${size}.png`, location.href).href, sizes: `${size}x${size}`, type: 'image/png' }));
    session.metadata = new MediaMetadata({ title: episode.title, artist: SHOW_NAME, album: episode.number ? `第${episode.number}回・${day}` : day, artwork });
    const handlers: [MediaSessionAction, MediaSessionActionHandler][] = [
      ['play', () => void audio.play().catch(() => {})],
      ['pause', () => audio.pause()],
      ['seekbackward', (details) => seekTo(audio.currentTime - (details.seekOffset ?? 10))],
      ['seekforward', (details) => seekTo(audio.currentTime + (details.seekOffset ?? 10))],
      ['seekto', (details) => seekTo(details.seekTime ?? audio.currentTime)],
      ['previoustrack', () => chapterStep(-1)],
      ['nexttrack', () => chapterStep(1)],
    ];
    const setHandlers = (on: boolean): void => {
      for (const [action, handler] of handlers) {
        try {
          session.setActionHandler(action, on ? handler : null);
        } catch {
          /* 対応していない操作は無視する */
        }
      }
    };
    setHandlers(true);
    // ロック画面の再生位置のバーと、再生中かどうか。
    const syncSession = (): void => {
      session.playbackState = audio.paused ? 'paused' : 'playing';
      try {
        session.setPositionState?.({ duration, playbackRate: audio.playbackRate, position: Math.min(Math.max(audio.currentTime, 0), duration) });
      } catch {
        /* 長さが読めていないあいだなどは出さない */
      }
    };
    const events = ['play', 'pause', 'seeked', 'ratechange', 'loadedmetadata'] as const;
    for (const type of events) audio.addEventListener(type, syncSession);
    const owner = Symbol(episode.date);
    sessionMarks[SESSION_OWNER] = owner;
    cleanups.push(() => {
      for (const type of events) audio.removeEventListener(type, syncSession);
      // 次の回を開いてから前の回を閉じることがあるので、ロック画面がまだこの回のときだけ片付ける。
      if (sessionMarks[SESSION_OWNER] !== owner) return;
      sessionMarks[SESSION_OWNER] = undefined;
      setHandlers(false);
      session.metadata = null;
      session.playbackState = 'none';
    });
  }

  // つつきの反応音。番組の音声とは別に鳴らす。
  let audioContext: AudioContext | undefined;
  const react = (sound: 'ryopon' | 'mui' | 'prop'): void => {
    try {
      audioContext ??= new AudioContext();
      playPoke(audioContext, sound, undefined, audio.muted ? 0 : audio.volume);
    } catch {
      /* 音が出せなくても反応の動きは出る */
    }
  };
  stage.onPropSound = () => react('prop');
  stage.onPoke = (who) => react(who);
  cleanups.push(() => void audioContext?.close().catch(() => {}));

  // ---------- 開いたとき ----------
  // URLの #コーナーID（または #コーナーID-番号）があればそこから、聞きかけならその続きから。
  // 壊れた % を含む # でも開けるように、読めなければ空として扱う。
  let hash = '';
  try {
    hash = decodeURIComponent(location.hash.slice(1));
  } catch {
    hash = '';
  }
  const hashTopic = topics.find((topic) => (topic.item < 0 ? chapters[topic.chapter].id : `${chapters[topic.chapter].id}-${topic.item + 1}`) === hash);
  const hashChapter = chapters.find((chapter) => chapter.id === hash);
  seekTo(hashTopic?.start ?? hashChapter?.start ?? loadPosition());
  if (host.autoplay) {
    void audio.play().catch((error: unknown) => {
      // 押す操作がないまま再生しようとして止められたときだけ促す（回の切り替えで読み込みが中断されたときなどは出さない）。
      if (error instanceof DOMException && error.name === 'NotAllowedError' && audioOwner(audio) === owner) showPrompt();
    });
  }

  // ---------- 描画ループ: 画面はすべて再生位置から求める ----------
  let shownLine: SubtitleSeg | undefined | null = null;
  let shownChars = -1;
  let shownTopic = -1;
  let shownChapter = -1;
  let shownSecond = -1;
  let shownPaused: boolean | undefined;
  let shownEnded: boolean | undefined;
  let shownKnob = -1;
  let frameId = 0;
  let laidOut = false;

  const lineText = (line: SubtitleSeg): string => (line.who === 'mui' ? muiText(line.text) : line.text);
  function renderLine(line: SubtitleSeg | undefined): void {
    say.className = line ? `say who-${line.who}` : 'say';
    sayTag.textContent = line ? SPEAKER[line.who] : '';
    sayTag.hidden = !line;
    sayLive.textContent = line ? `${SPEAKER[line.who]}「${lineText(line)}」` : '';
    if (line && !still()) {
      say.animate([{ scale: '0.97' }, { scale: '1.012', offset: 0.55 }, { scale: '1' }], { duration: 280, easing: BOUNCE });
    }
  }

  function frame(): void {
    frameId = requestAnimationFrame(frame);
    if (!root.isConnected) return;
    // 次の回が音声要素を持っていったあと（次の回を開いてから、この回を片付けるまで）は、描きも保存もしない。
    // 次の回の再生位置を、この回の位置として保存してしまわないように。
    if (audioOwner(audio) !== owner) return;
    if (!laidOut) {
      laidOut = true;
      relayout();
    }
    const t = audio.currentTime;
    const now = performance.now();
    stage.render(t, now, !audio.paused);

    // 会話枠。台詞の合間も直前の台詞を出したままにして、枠が点滅しないようにする。
    const line = lastStarted(episode.tracks.subtitle, t);
    if (line !== shownLine) {
      shownLine = line;
      shownChars = -1;
      renderLine(line);
    }
    const text = line ? lineText(line) : '';
    const chars = still() || !line ? text.length : Math.min(text.length, Math.floor((t - line.start) / TYPE_STEP) + 1);
    if (chars !== shownChars) {
      const fresh = shownChars < 0;
      shownChars = chars;
      sayShown.textContent = text.slice(0, chars);
      sayRest.textContent = text.slice(chars);
      say.classList.toggle('done', !!line && chars >= text.length);
      // 2行に収まらない台詞だけ、字を小さくして3行で出す。残りの字も見えないまま置いてあるので、最初に測れば足りる。
      if (fresh) {
        sayText.classList.remove('long');
        if (sayText.scrollHeight > sayText.clientHeight + 1) sayText.classList.add('long');
      }
    }

    const topicIndex = topicAt(t);
    if (topicIndex !== shownTopic) {
      const first = shownTopic < 0;
      shownTopic = topicIndex;
      const topic = topics[topicIndex];
      const items = chapters[topic.chapter].items ?? [];
      topicTag.textContent = items.length >= 2 && topic.item >= 0 ? `${shortName(topic.chapter)} ${topic.item + 1}/${items.length}` : shortName(topic.chapter);
      topicTitle.textContent = topic.title;
      if (!first && !still()) {
        topicText.animate([{ translate: '28px 0', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 200, easing: EASE });
      }
      const source = sourceOfTopic[topicIndex];
      topicSource.hidden = !source;
      if (source) {
        topicSource.href = source.url;
        topicSource.title = `出典 ${source.name}`;
        topicSource.setAttribute('aria-label', `出典 ${source.name} を新しいタブで開く`);
      }
      programRows.forEach((row) => row.removeAttribute('aria-current'));
      rowOfTopic[topicIndex]?.setAttribute('aria-current', 'true');
      next.disabled = topicIndex >= topics.length - 1;
    }

    const chapterIndex = topics[topicIndex].chapter;
    segEls.forEach(({ seg, fill, label }, c) => {
      if (c !== chapterIndex && shownChapter === chapterIndex) return; // 変わったときだけ全部を書き直す
      seg.className = c < chapterIndex ? 'seg done' : c === chapterIndex ? 'seg now' : 'seg';
      label.classList.toggle('now', c === chapterIndex);
      if (c === chapterIndex) {
        const [from, to] = span(c);
        fill.style.transform = `scaleX(${Math.min(Math.max((t - from) / (to - from), 0), 1).toFixed(4)})`;
      }
    });
    shownChapter = chapterIndex;
    const x = xOf(t);
    if (Math.abs(x - shownKnob) > 0.2) {
      shownKnob = x;
      knob.style.left = `${x.toFixed(1)}px`;
      // なぞるあいだの時間の札。バーの端ではみ出さないよう、札の幅の半分だけ内側に寄せる。
      const half = scrubTime.offsetWidth / 2;
      const width = segs.clientWidth;
      scrubTime.style.left = `${Math.min(Math.max(x, half), Math.max(width - half, half)).toFixed(1)}px`;
    }

    const second = Math.floor(t);
    if (second !== shownSecond) {
      shownSecond = second;
      scrubTime.textContent = `${formatTime(t)} / ${formatTime(duration)}`;
      bar.setAttribute('aria-valuenow', String(second));
      bar.setAttribute('aria-valuetext', `${formatTime(t)}、全体 ${formatTime(duration)}`);
    }
    if (audio.paused !== shownPaused) {
      shownPaused = audio.paused;
      play.replaceChildren(icon(audio.paused ? 'play' : 'pause'));
      const label = audio.paused ? '再生' : '一時停止';
      play.setAttribute('aria-label', label);
      play.title = label;
    }
    const ended = audio.ended || t >= duration - 0.25;
    if (ended !== shownEnded) {
      shownEnded = ended;
      ending.hidden = !ended;
    }
    if (Math.abs(t - lastSaved) >= 5 || (ended && lastSaved < duration - 1)) savePosition(ended ? duration : t);
  }
  frameId = requestAnimationFrame(frame);
  cleanups.push(() => cancelAnimationFrame(frameId));

  return {
    el: shell,
    episode,
    tune: (length, strength) => stage.tune(length, strength),
    // バーをなぞる、操作盤のボタンやリンク、終わりの面の一覧のスクロールは、スワイプにしない。
    blocksGesture: (path) => path.some((target) => target instanceof Element && target.matches('.bar, .panel button, .panel a, .ending-list')),
    hasModal: () => !!shadow.querySelector('dialog[open]'),
    destroy: () => {
      // 閉じる直前の位置を保存してから止める。音声要素は殻と共有なので、次の回がもう自分の音声を入れていたら触らない
      // （「次の回」やメニューの最新の回で切り替えたとき、次の回を止めたり、次の回の位置をこの回に保存したりしないように）。
      if (audioOwner(audio) === owner) {
        if (audio.currentTime > 0) savePosition(audio.currentTime >= duration - 0.25 ? duration : audio.currentTime);
        audio.pause();
      }
      for (const cleanup of cleanups) cleanup();
      if (programSheet.dialog.open) programSheet.dialog.close();
      shell.remove();
    },
  };
}
