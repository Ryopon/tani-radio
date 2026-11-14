import { muiText, Stage } from './stage';
import type { Episode, SubtitleSeg } from './types';

/** 番組の画面の外とのつなぎ。どれも省ける（殻ができるまでは、開発用のページで省いて使う）。 */
export interface ShellLinks {
  /** アーカイブのURL。あれば見出しの∨と下へのスライドで戻れる。 */
  archive?: string;
  /** 全回の一覧（/episodes.json）のURL。あればメニューの「最新の回」と、終わりの「次の回」に使う。 */
  episodes?: string;
}

/** /episodes.json の1回分。休止の日は title を持たない。 */
interface EpisodeEntry {
  date: string;
  number?: number;
  title?: string;
  duration?: number;
  thumbnail?: string;
  public?: boolean;
  /** 回のページ。省くと /ep/<日付>/。 */
  url?: string;
}

/** 番組表の行と、前後の話題への移動の単位。 */
interface Topic {
  chapter: number;
  /** コーナー内の話題の番号。コーナーの頭（最初の話題より前の部分、または話題のないコーナー）なら -1。 */
  item: number;
  start: number;
  title: string;
}

/** 話題の帯とバーに出すコーナーの短い名前。台本の short がなければ id で引き、なければ title。 */
const SHORT: Record<string, string> = { op: 'OP', news: 'ニュース', trivia: '雑学', otayori: 'おたより', ed: 'ED' };
const SPEAKER = { ryopon: 'りょぽん', mui: 'むい' } as const;
const RATES = [1, 1.5, 2];
/** 会話枠に1字ずつ出す間隔（秒、再生位置で数えるので、再生速度に合わせて速まる）。 */
const TYPE_STEP = 0.038;
/** 前の話題のボタンで、いまの話題の頭へ戻るか前の話題へ行くかの境目（秒）。 */
const RESTART_WINDOW = 1.5;
/** 聞き終えたとみなす割合。 */
const FINISHED = 0.97;
/** 画面の右端からメニューを開くスワイプ。始まりの帯の幅と、開くのに要る距離（px）。 */
const EDGE_WIDTH = 22;
const EDGE_OPEN = 60;
/** 番組の画面を下へスライドしてアーカイブへ戻る距離（px）と、払ったとみなす速さ（px/ミリ秒）。 */
const DISMISS_DISTANCE = 120;
const DISMISS_FLICK = 0.6;
/** スワイプの直後にタップを無視する時間（ミリ秒）。 */
const TAP_QUIET = 450;
const WEEKDAYS = '日月火水木金土';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const still = (): boolean => reducedMotion.matches;
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
const BOUNCE = 'cubic-bezier(0.34, 1.56, 0.64, 1)';

// アイコンは lucide（ISC License）の線画を、1つの大きさと線幅で使う。
const ICONS = {
  play: '<polygon points="6 3 20 12 6 21 6 3"/>',
  pause: '<rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/>',
  prev: '<polygon points="19 20 9 12 19 4 19 20"/><line x1="5" x2="5" y1="19" y2="5"/>',
  next: '<polygon points="5 4 15 12 5 20 5 4"/><line x1="19" x2="19" y1="5" y2="19"/>',
  list: '<path d="M3 12h.01"/><path d="M3 18h.01"/><path d="M3 6h.01"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M8 6h13"/>',
  menu: '<line x1="4" x2="20" y1="7" y2="7"/><line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="17" y2="17"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  close: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  archive: '<rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>',
  mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  note: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M16 13H8"/><path d="M16 17H8"/><path d="M10 9H8"/>',
} as const;
type IconName = keyof typeof ICONS;

/** ロゴのマーク。角丸の札に、電波の弧。 */
const LOGO =
  '<rect width="32" height="32" rx="9" fill="currentColor"/><g fill="none" stroke="var(--logo-ink)" stroke-width="2.2" stroke-linecap="round"><path d="M11 13.5a7 7 0 0 1 10 0"/><path d="M7.6 10.2a12 12 0 0 1 16.8 0"/></g><circle cx="16" cy="19" r="2.6" fill="var(--logo-ink)"/><path d="M16 21.6V25" stroke="var(--logo-ink)" stroke-width="2.2" stroke-linecap="round"/>';

function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  text = '',
  attrs: Record<string, string> = {},
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  return el;
}

function svg(inner: string, viewBox: string, className: string): SVGSVGElement {
  const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  el.setAttribute('viewBox', viewBox);
  el.setAttribute('class', className);
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = inner; // 上の定数だけを入れる。台本データは入れない。
  return el;
}

const icon = (name: IconName): SVGSVGElement => svg(ICONS[name], '0 0 24 24', 'icon');
const logo = (): SVGSVGElement => svg(LOGO, '0 0 32 32', 'logo');

function iconButton(name: IconName, label: string, className = ''): HTMLButtonElement {
  const button = h('button', `btn ${className}`.trim(), '', { type: 'button', 'aria-label': label, title: label });
  button.append(icon(name));
  return button;
}

function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** YYYY-MM-DD → 「12/3（木）」 */
function dayLabel(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${m}/${d}（${weekday}）`;
}

/** 台本データ由来のURLは http(s) だけを通す。 */
function safeUrl(url: string, base?: URL): string | null {
  try {
    const parsed = new URL(url, base);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : null;
  } catch {
    return null;
  }
}

function externalLink(text: string, url: string, className = ''): HTMLAnchorElement {
  return h('a', className, text, { href: url, target: '_blank', rel: 'noopener noreferrer' });
}

interface Sheet {
  dialog: HTMLDialogElement;
  body: HTMLDivElement;
  open: () => void;
  close: () => void;
}

/** 下からせり上がる面。右上の×か、外側を押すと閉じる。中だけがスクロールする。 */
function makeSheet(title: string, className = ''): Sheet {
  const dialog = h('dialog', `sheet ${className}`.trim());
  const head = h('div', 'sheet-head');
  const heading = h('h2', 'sheet-title', title);
  const closeButton = iconButton('close', '閉じる', 'btn-glass btn-close');
  head.append(heading, closeButton);
  const body = h('div', 'sheet-body');
  dialog.append(head, body);
  const close = (): void => leaveDialog(dialog);
  closeButton.addEventListener('click', close);
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) close(); // 外側（::backdrop）を押した
  });
  return {
    dialog,
    body,
    open: () => {
      dialog.classList.remove('closing');
      if (!dialog.open) dialog.showModal();
    },
    close,
  };
}

/** 閉じる動きを付けてから閉じる。 */
function leaveDialog(dialog: HTMLDialogElement): void {
  if (!dialog.open || dialog.classList.contains('closing')) return;
  if (still()) {
    dialog.close();
    return;
  }
  dialog.classList.add('closing');
  const done = (): void => {
    dialog.classList.remove('closing');
    dialog.style.translate = '';
    dialog.close();
  };
  dialog.addEventListener('animationend', done, { once: true });
  setTimeout(() => dialog.open && dialog.classList.contains('closing') && done(), 500);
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

export async function startApp(root: HTMLElement, episode: Episode, base: URL, links: ShellLinks = {}): Promise<void> {
  const duration = episode.duration;
  const audio = new Audio(new URL(episode.audio, base).href);
  audio.preload = 'auto';
  const stage = await Stage.create(episode, base);
  const day = dayLabel(episode.date);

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
  const chapterAt = (t: number): number => topics[topicAt(t)].chapter;

  // ---------- 続きから再生（保存できない環境では何もしない） ----------
  const positionKey = `tani-radio:position:${episode.date}`;
  const loadPosition = (): number => {
    try {
      const saved = Number(localStorage.getItem(positionKey));
      return saved > 5 && saved < duration * FINISHED ? saved : 0;
    } catch {
      return 0;
    }
  };
  let lastSaved = 0;
  const savePosition = (t: number): void => {
    lastSaved = t;
    try {
      localStorage.setItem(positionKey, String(Math.floor(t)));
    } catch {
      /* 保存できなくても再生は続ける */
    }
  };

  // ---------- 見出し ----------
  const head = h('header', 'head glass');
  const headText = h('div', 'head-text');
  headText.append(
    h('p', 'head-title', episode.title),
    h('p', 'head-meta', episode.number ? `第${episode.number}回・${day}` : day),
  );
  const menuButton = iconButton('menu', 'メニュー', 'btn-glass');
  const headKeys = h('div', 'head-keys');
  headKeys.append(menuButton);
  if (links.archive) {
    const down = iconButton('down', 'アーカイブへ戻る', 'btn-glass');
    down.addEventListener('click', () => leave());
    headKeys.append(down);
  }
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
  segs.append(knob);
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
  const keys = h('div', 'keys');
  const clock = h('div', 'clock');
  const clockNow = h('span', 'clock-now', '0:00');
  clock.append(clockNow, h('span', 'clock-total', formatTime(duration)));
  const prev = iconButton('prev', '前の話題', 'btn-glass btn-step');
  const play = iconButton('play', '再生', 'btn-play');
  const next = iconButton('next', '次の話題', 'btn-glass btn-step');
  const center = h('div', 'keys-center');
  center.append(prev, play, next);
  const speed = h('button', 'btn btn-glass btn-speed', '1x', { type: 'button', 'aria-label': '再生速度 1倍', title: '再生速度' });
  keys.append(clock, center, speed);

  const panel = h('section', 'panel', '', { 'aria-label': '操作盤' });
  const track = h('div', 'track');
  track.append(bar, labels);
  panel.append(say, topicBand, track, keys);

  // ---------- 番組の終わり ----------
  const ending = h('div', 'ending glass');
  ending.hidden = true;
  const endingLetter = h('button', 'btn btn-pill', 'おたより', { type: 'button' });
  const endingNext = h('button', 'btn btn-pill btn-pill-dark', '次の回', { type: 'button' });
  const endingKeys = h('div', 'ending-keys');
  endingKeys.append(endingLetter, endingNext);
  ending.append(h('p', 'ending-text', 'おしまい。また明日'), endingKeys);

  // ---------- 下から出る面 ----------
  const programSheet = makeSheet(`番組表・${day}`);
  const letterSheet = makeSheet('おたより');
  const aboutSheet = makeSheet('この番組について');
  const legalSheet = makeSheet('免責事項とクレジット');
  const noNextSheet = makeSheet('次の回');
  noNextSheet.body.append(h('p', 'sheet-text', '新しい回はまだありません。毎朝8時ごろに届きます。'));

  // 番組表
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
  const letterFromProgram = h('button', 'btn btn-wide', 'この回におたよりを送る', { type: 'button' });
  letterFromProgram.addEventListener('click', () => {
    programSheet.close();
    letterSheet.open();
  });
  const programNote = h('p', 'sheet-note', '番組の内容はAIが生成しています。');
  const legalLink = h('button', 'link', '免責事項とクレジット', { type: 'button' });
  legalLink.addEventListener('click', () => {
    programSheet.close();
    legalSheet.open();
  });
  programNote.append(legalLink);
  programSheet.body.append(programList, letterFromProgram, programNote);

  // おたより。送信先は tasks/11-otayori.md で決める。それまでは送らずに、準備中と伝える。
  const form = h('form', 'letter', '', { novalidate: '' });
  form.append(h('p', 'letter-about', `${day}の回について`));
  const field = (label: string, control: HTMLInputElement | HTMLTextAreaElement, max: number): HTMLLabelElement => {
    const wrap = h('label', 'field');
    const count = h('span', 'field-count', `0/${max}`);
    const top = h('span', 'field-label');
    top.append(h('span', '', label), count);
    control.maxLength = max;
    control.required = true;
    control.addEventListener('input', () => {
      count.textContent = `${control.value.length}/${max}`;
    });
    wrap.append(top, control);
    return wrap;
  };
  const nickname = h('input', 'field-input', '', { type: 'text', name: 'nickname', autocomplete: 'nickname' });
  const message = h('textarea', 'field-input field-area', '', { name: 'message', rows: '5' });
  const sendButton = h('button', 'btn btn-wide btn-wide-dark', '送る', { type: 'submit' });
  const formStatus = h('p', 'letter-status', '', { role: 'status' });
  const notes = h('ul', 'letter-notes');
  for (const text of [
    '毎朝の番組づくりが始まるまでに届いたものから、1日2通まで紹介します。',
    'サイトに載るのは、番組で紹介したおたよりだけです。',
    '紹介しなかったおたよりは残しません。',
  ]) {
    notes.append(h('li', '', text));
  }
  form.append(field('ニックネーム', nickname, 20), field('本文', message, 400), sendButton, formStatus, notes);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!nickname.value.trim() || !message.value.trim()) {
      formStatus.textContent = 'ニックネームと本文を書いてください。';
      return;
    }
    formStatus.textContent = 'おたよりの受付は準備中です。まだ送れません。';
  });
  letterSheet.body.append(form);

  // この番組について
  aboutSheet.body.append(
    h('p', 'sheet-text', '毎朝8時ごろに届く、約10分のラジオ番組です。人間のりょぽんと、しゃべらないうさぎのむいちゃんがお届けします。二人はつつくと反応します。'),
  );
  const corners = h('dl', 'corners');
  for (const [name, text] of [
    ['OP', '日替わりの挨拶と、今日がどういう日か'],
    ['ニュース', '明るくわくわくするテクノロジーのニュース'],
    ['雑学', '知らないことを知ろうのコーナー'],
    ['おたより', '届いたおたよりを1日2通まで紹介'],
    ['ED', '締めの挨拶'],
  ]) {
    corners.append(h('dt', '', name), h('dd', '', text));
  }
  aboutSheet.body.append(corners);

  // 免責事項とクレジット。文面は tasks/13-legal-notices.md で決める。
  legalSheet.body.append(
    h('h3', 'sheet-heading', 'AIが作っている番組です'),
    h('p', 'sheet-text', '台本、ニュースの要約、声はAIで生成しています。内容の正確さは保証できず、番組の情報によって生じたことに責任を負いません。'),
    h('h3', 'sheet-heading', 'クレジット'),
  );
  const credits = h('ul', 'plain-list');
  for (const credit of [...(episode.credits ?? []), 'アイコン: Lucide（ISC License）', '書体: M PLUS Rounded 1c、IBM Plex（SIL Open Font License）']) {
    credits.append(h('li', '', credit));
  }
  legalSheet.body.append(credits);
  if (episode.sources?.length) {
    legalSheet.body.append(h('h3', 'sheet-heading', 'この回の出典'));
    const list = h('ul', 'plain-list');
    for (const source of episode.sources) {
      const item = h('li');
      const url = safeUrl(source.url);
      const text = `${source.title}（${source.name}）`;
      if (url) item.append(externalLink(text, url));
      else item.textContent = text;
      list.append(item);
    }
    legalSheet.body.append(list);
  }
  legalSheet.body.append(
    h('h3', 'sheet-heading', 'キャラクター'),
    h('p', 'sheet-text', 'りょぽんとむいちゃんの絵の権利は作者が持っています。番組のコードとは別の扱いです。'),
  );

  // ---------- サイドメニュー ----------
  const menu = h('dialog', 'menu');
  const menuInner = h('div', 'menu-inner');
  const brand = h('div', 'brand');
  const brandText = h('div');
  brandText.append(h('p', 'brand-name', '谷ラジオ'), h('p', 'brand-sub', '毎朝8時ごろ・約10分'));
  brand.append(logo(), brandText);
  const latestSlot = h('div', 'menu-latest');
  latestSlot.hidden = true;
  const menuItem = (name: IconName, text: string, onClick: () => void): HTMLButtonElement => {
    const button = h('button', 'menu-item', '', { type: 'button' });
    button.append(icon(name), h('span', '', text));
    button.addEventListener('click', onClick);
    return button;
  };
  const closeMenu = (): void => leaveDialog(menu);
  const fromMenu = (sheet: Sheet) => (): void => {
    menu.close();
    sheet.open();
  };
  const group1 = h('div', 'menu-group');
  if (links.archive) group1.append(menuItem('archive', 'アーカイブ', () => leave()));
  group1.append(menuItem('mail', 'おたよりを送る', fromMenu(letterSheet)));
  const group2 = h('div', 'menu-group');
  group2.append(menuItem('info', 'この番組について', fromMenu(aboutSheet)), menuItem('note', '免責事項とクレジット', fromMenu(legalSheet)));
  menuInner.append(brand, latestSlot, group1, group2, h('p', 'menu-foot', '番組の内容はAIが生成しています。内容の正確さは保証できません。'));
  menu.append(menuInner);
  menu.addEventListener('click', (event) => {
    if (event.target === menu) closeMenu();
  });
  const openMenu = (): void => {
    if (menu.open) return;
    menu.classList.remove('closing');
    menu.showModal();
  };
  menuButton.addEventListener('click', openMenu);

  // 全回の一覧。読めなければ、最新の回と次の回は出さない。
  let nextEntry: EpisodeEntry | undefined;
  const entryUrl = (entry: EpisodeEntry, listUrl: URL): string | null => safeUrl(entry.url ?? `/ep/${entry.date}/`, listUrl);
  if (links.episodes) {
    const listUrl = new URL(links.episodes, location.href);
    void fetch(listUrl)
      .then((response) => (response.ok ? (response.json() as Promise<EpisodeEntry[]>) : []))
      .then((entries) => {
        const aired = entries.filter((entry) => entry.public !== false && entry.title).sort((a, b) => a.date.localeCompare(b.date));
        nextEntry = aired.find((entry) => entry.date > episode.date);
        const latest = aired.at(-1);
        if (!latest) return;
        const card = h('button', 'latest', '', { type: 'button' });
        const thumb = h('div', 'latest-thumb');
        const thumbUrl = latest.thumbnail && safeUrl(latest.thumbnail, listUrl);
        if (thumbUrl) {
          const img = h('img', '', '', { alt: '' });
          img.src = thumbUrl;
          thumb.append(img);
        }
        const text = h('div', 'latest-text');
        const date = h('p', 'latest-date', latest.date.replaceAll('-', '/'));
        date.append(h('span', 'badge-new', '最新'));
        text.append(date, h('p', 'latest-title', latest.title ?? ''));
        card.append(thumb, text);
        card.addEventListener('click', () => {
          const url = entryUrl(latest, listUrl);
          if (latest.date === episode.date || !url) closeMenu();
          else location.href = url;
        });
        latestSlot.replaceChildren(h('p', 'menu-label', '最新の回'), card);
        latestSlot.hidden = false;
      })
      .catch(() => {});
    endingNext.addEventListener('click', () => {
      const url = nextEntry && entryUrl(nextEntry, listUrl);
      if (url) location.href = url;
      else noNextSheet.open();
    });
  } else {
    endingNext.addEventListener('click', () => noNextSheet.open());
  }
  endingLetter.addEventListener('click', () => letterSheet.open());

  root.className = 'app';
  root.replaceChildren(
    stage.el,
    head,
    ending,
    panel,
    programSheet.dialog,
    letterSheet.dialog,
    aboutSheet.dialog,
    legalSheet.dialog,
    noNextSheet.dialog,
    menu,
  );

  // 舞台は操作盤の上端に合わせて置く。
  const relayout = (): void => {
    stage.layout(root.clientWidth, panel.offsetTop);
    root.style.setProperty('--panel-h', `${panel.offsetHeight}px`);
    measure();
  };
  new ResizeObserver(relayout).observe(root);
  new ResizeObserver(relayout).observe(panel);
  relayout();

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
    } else if (t - topics[i].start >= RESTART_WINDOW || i === 0) {
      jump(i === 0 && t - topics[i].start < RESTART_WINDOW ? 0 : topics[i].start, 0.12, 0.3);
    } else {
      jump(topics[i - 1].start, 0.12, 0.3);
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
    bar.setPointerCapture(event.pointerId);
    scrubTo(event);
  });
  bar.addEventListener('pointermove', (event) => {
    if (scrubbing) scrubTo(event);
  });
  const endScrub = (): void => {
    if (!scrubbing) return;
    scrubbing = false;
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

  document.addEventListener('keydown', (event) => {
    if ((event.target as HTMLElement).closest('input, textarea, button, a, dialog, [role="slider"]')) return;
    if (event.key === ' ') {
      event.preventDefault();
      toggle();
    } else if (event.key === 'ArrowLeft') stepTopic(-1);
    else if (event.key === 'ArrowRight') stepTopic(1);
  });

  // ロック画面や通知からの操作
  if ('mediaSession' in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({ title: episode.title, artist: '谷ラジオ', album: episode.date });
    const handlers: [MediaSessionAction, () => void][] = [
      ['play', () => void audio.play().catch(() => {})],
      ['pause', () => audio.pause()],
      ['seekbackward', () => seekTo(audio.currentTime - 10)],
      ['seekforward', () => seekTo(audio.currentTime + 10)],
      ['previoustrack', () => chapterStep(-1)],
      ['nexttrack', () => chapterStep(1)],
    ];
    for (const [action, handler] of handlers) {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {
        /* 対応していない操作は無視する */
      }
    }
  }

  // ---------- 指の操作 ----------
  // スワイプはタッチイベントで扱い、向きが決まったらスクロールを止める（iOSでボタンの上から始めた指を取られないように）。
  let quietUntil = 0;
  document.addEventListener(
    'click',
    (event) => {
      if (performance.now() < quietUntil) {
        event.preventDefault();
        event.stopPropagation();
      }
    },
    true,
  );
  type Gesture = { kind: 'edge' | 'dismiss' | 'menu'; x: number; y: number; at: number; dx: number; dy: number; locked: boolean };
  let gesture: Gesture | undefined;
  const anyDialogOpen = (): boolean => !!root.querySelector('dialog[open]');
  document.addEventListener(
    'touchstart',
    (event) => {
      gesture = undefined;
      if (event.touches.length !== 1) return;
      const touch = event.touches[0];
      const target = event.target as Element;
      const base = { x: touch.clientX, y: touch.clientY, at: performance.now(), dx: 0, dy: 0, locked: false };
      if (menu.open) {
        if (menu.contains(target)) gesture = { kind: 'menu', ...base };
      } else if (anyDialogOpen()) {
        return;
      } else if (touch.clientX >= innerWidth - EDGE_WIDTH) {
        gesture = { kind: 'edge', ...base };
      } else if (links.archive && !target.closest('.bar, .panel button, .sheet')) {
        gesture = { kind: 'dismiss', ...base };
      }
    },
    { passive: true },
  );
  document.addEventListener(
    'touchmove',
    (event) => {
      if (!gesture) return;
      const touch = event.touches[0];
      gesture.dx = touch.clientX - gesture.x;
      gesture.dy = touch.clientY - gesture.y;
      const { dx, dy } = gesture;
      if (!gesture.locked) {
        if (Math.hypot(dx, dy) < 8) return;
        const ok = gesture.kind === 'edge' ? -dx > Math.abs(dy) : gesture.kind === 'menu' ? dx > Math.abs(dy) : dy > Math.abs(dx);
        if (!ok) {
          gesture = undefined;
          return;
        }
        gesture.locked = true;
      }
      event.preventDefault();
      if (gesture.kind === 'menu') menu.style.translate = `${Math.max(0, dx)}px 0`;
      if (gesture.kind === 'dismiss') {
        const d = Math.max(0, dy);
        root.style.transform = `translateY(${d}px) scale(${1 - Math.min(d / 2400, 0.12)})`;
        root.style.borderRadius = `${Math.min(d / 4, 32)}px`;
      }
    },
    { passive: false },
  );
  document.addEventListener('touchend', () => {
    const g = gesture;
    gesture = undefined;
    if (!g?.locked) return;
    quietUntil = performance.now() + TAP_QUIET;
    const speedY = g.dy / Math.max(performance.now() - g.at, 1);
    if (g.kind === 'edge' && -g.dx >= EDGE_OPEN) openMenu();
    if (g.kind === 'menu') {
      if (g.dx >= EDGE_OPEN) closeMenu();
      else {
        menu.animate([{ translate: menu.style.translate }, { translate: '0 0' }], { duration: 200, easing: EASE });
        menu.style.translate = '';
      }
    }
    if (g.kind === 'dismiss') {
      if (g.dy >= DISMISS_DISTANCE || speedY > DISMISS_FLICK) leave();
      else {
        root.animate([{ transform: root.style.transform, borderRadius: root.style.borderRadius }, { transform: 'none', borderRadius: '0' }], {
          duration: 260,
          easing: EASE,
        });
        root.style.transform = '';
        root.style.borderRadius = '';
      }
    }
  });

  /** アーカイブへ戻る。縮みながら消えてから移る。 */
  function leave(): void {
    if (!links.archive) return;
    const url = links.archive;
    if (still()) {
      location.href = url;
      return;
    }
    root.animate([{ transform: root.style.transform || 'none', opacity: 1 }, { transform: 'translateY(40%) scale(0.6)', opacity: 0 }], {
      duration: 400,
      easing: EASE,
      fill: 'forwards',
    }).onfinish = () => {
      location.href = url;
    };
  }

  // つつきの反応音。番組の音声とは別に鳴らす。
  let audioContext: AudioContext | undefined;
  stage.onPoke = (who) => {
    try {
      audioContext ??= new AudioContext();
      const ctx = audioContext;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const from = who === 'mui' ? 760 : 420;
      osc.frequency.setValueAtTime(from, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(from * 1.6, ctx.currentTime + 0.1);
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.2);
    } catch {
      /* 音が出せなくても反応の動きは出る */
    }
  };

  // ---------- 開いたとき ----------
  // URLの #コーナーID（または #コーナーID-番号）があればそこから、聞きかけならその続きから。
  // 押す操作なしには音を出せないので、止めた状態で出し、再生ボタンで始める。
  const hash = decodeURIComponent(location.hash.slice(1));
  const hashTopic = topics.find((topic) => (topic.item < 0 ? chapters[topic.chapter].id : `${chapters[topic.chapter].id}-${topic.item + 1}`) === hash);
  const hashChapter = chapters.find((chapter) => chapter.id === hash);
  seekTo(hashTopic?.start ?? hashChapter?.start ?? loadPosition());
  requestAnimationFrame(() => stage.tune(0.14, 0.4));

  // ---------- 描画ループ: 画面はすべて再生位置から求める ----------
  let shownLine: SubtitleSeg | undefined | null = null;
  let shownChars = -1;
  let shownTopic = -1;
  let shownChapter = -1;
  let shownSecond = -1;
  let shownPaused: boolean | undefined;
  let shownEnded: boolean | undefined;
  let shownKnob = -1;

  function renderLine(line: SubtitleSeg | undefined): void {
    say.className = line ? `say who-${line.who}` : 'say';
    sayTag.textContent = line ? SPEAKER[line.who] : '';
    sayTag.hidden = !line;
    sayLive.textContent = line ? `${SPEAKER[line.who]}「${lineText(line)}」` : '';
    if (line && !still()) {
      say.animate([{ scale: '0.97' }, { scale: '1.012', offset: 0.55 }, { scale: '1' }], { duration: 280, easing: BOUNCE });
    }
  }
  const lineText = (line: SubtitleSeg): string => (line.who === 'mui' ? muiText(line.text) : line.text);

  function frame(): void {
    const t = audio.currentTime;
    const now = performance.now();
    stage.render(t, now);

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
      programRows.forEach((row) => row.removeAttribute('aria-current'));
      rowOfTopic[topicIndex]?.setAttribute('aria-current', 'true');
      next.disabled = topicIndex >= topics.length - 1;
    }

    const chapterIndex = chapterAt(t);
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
    }

    const second = Math.floor(t);
    if (second !== shownSecond) {
      shownSecond = second;
      clockNow.textContent = formatTime(t);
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

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
