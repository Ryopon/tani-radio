import { mountPlayer, type Player } from '../engine/player';
import type { Episode } from '../engine/types';
import { EASE, SHOW_NAME, dayLabel, externalLink, h, icon, leaveDialog, logo, makeSheet, safeUrl, still, type IconName } from '../engine/ui';
import { createArchive } from './archive';
import { aired, loadEpisodes, thumbnailOf, type EpisodeEntry } from './episodes';
import { CONTACT, LEGAL_SECTIONS, LETTER_DATA, LETTER_NOTES, LETTER_SECTIONS, LETTERS_OPEN, OPERATOR, RIGHTS_TEXT, SHORT_NOTICE } from './notices';

const SUPPORTED_SCHEMA = 1;
/**
 * クレジット（tasks/13）。声と BGM は回ごとの事実なので、番組の画面から開いたときはその回の credits を出す。
 * アーカイブから開いたときは、いまの番組の声と BGM（CURRENT_CREDITS）を出す。声の表記は規約で決まっている（tasks/01）。
 * 声や BGM を替えたら、CURRENT_CREDITS と tools/audio.mjs の VOICE_CREDIT、tools/episode.mjs をそろえる。
 * ModuRadio は、使うと決まってから足す（tasks/20）。
 */
const CURRENT_CREDITS = ['声: VOICEVOX もち子さん(cv明日葉よもぎ)', 'BGM: YuE2 で生成'];
const SITE_CREDITS = ['アイコン: Lucide（ISC License）', '書体: M PLUS Rounded 1c、IBM Plex（SIL Open Font License）'];
const SITE_TITLE = SHOW_NAME;
/** 画面の右端からメニューを開くスワイプ。始まりの帯の幅と、開くのに要る距離（px）。 */
const EDGE_WIDTH = 22;
const EDGE_OPEN = 60;
/** 番組の画面を下へスライドしてアーカイブへ戻る距離（px）と、払ったとみなす速さ（px/ミリ秒）。 */
const DISMISS_DISTANCE = 120;
const DISMISS_FLICK = 0.6;
/** スワイプの直後にタップを無視する時間（ミリ秒）。 */
const TAP_QUIET = 450;
/** アーカイブを暗くする濃さ。 */
const DIM = 0.35;

export interface SiteConfig {
  /** 全回の一覧（/episodes.json）のURL。 */
  episodes: string;
  /** 各回のデータのフォルダの親。その下の <日付>/episode.json を読む。本番は /ep/。 */
  episodeBase: string;
}

/** ページのURL。アーカイブは /、各回は /ep/<日付>/。 */
const ARCHIVE_PATH = '/';
const episodePath = (date: string): string => `/ep/${date}/`;
function routeOf(path: string): { date?: string } {
  const match = /^\/ep\/(\d{4}-\d{2}-\d{2})\/?$/.exec(path);
  return match ? { date: match[1] } : {};
}

/** 押した操作の中で一度鳴らして、あとから再生を始められるようにするための無音。 */
function silentWav(): string {
  const bytes = new Uint8Array(44 + 2);
  const view = new DataView(bytes.buffer);
  const text = (at: number, s: string): void => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, 38, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 8000, true);
  view.setUint32(28, 16000, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, 2, true);
  return URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' }));
}

const rectInset = (el: Element, radius: number): string => {
  const r = el.getBoundingClientRect();
  return `inset(${r.top}px ${innerWidth - r.right}px ${innerHeight - r.bottom}px ${r.left}px round ${radius}px)`;
};

/**
 * ステータスバーやツールバーの色（<meta name="theme-color">）。番組の画面のあいだは、ページの地と同じ舞台の色
 * （style.css の --page-player）にそろえ、閉じたら元の色（ライトとダークそれぞれ）に戻す。
 */
function setChrome(playerOpen: boolean): void {
  const color = getComputedStyle(document.documentElement).getPropertyValue('--page-player').trim();
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    meta.dataset.base ??= meta.content;
    meta.content = playerOpen && color ? color : meta.dataset.base;
  }
}

/**
 * サイトの殻。アーカイブ、サイドメニュー、下から出る面を持ち、番組の画面をその上に開く。
 * URL は / がアーカイブ、/ep/<日付>/ がその回。どちらを直接開いても、もう一方へ行き来できる。
 */
export function startSite(root: HTMLElement, config: SiteConfig): void {
  const listUrl = new URL(config.episodes, location.href);
  const episodeBase = new URL(config.episodeBase, location.href);
  const audio = new Audio();
  audio.preload = 'auto';
  const silence = silentWav();

  let entries: EpisodeEntry[] = [];
  let listReady: Promise<void>;
  let player: Player | undefined;
  let openToken = 0;

  // ---------- アーカイブ ----------
  const archive = createArchive({
    openMenu: () => openMenu(),
    open: (entry, card) => {
      unlockAudio();
      void openEpisode(entry.date, { from: card.querySelector('.thumb') ?? card, autoplay: true, history: 'push' });
    },
  });
  const dim = h('div', 'archive-dim', '', { 'aria-hidden': 'true' });

  // ---------- 下から出る面 ----------
  const letterSheet = makeSheet('おたより');
  const aboutSheet = makeSheet('この番組について');
  const legalSheet = makeSheet('免責事項とクレジット');
  const noticeSheet = makeSheet('');
  const notice = (title: string, text: string): void => {
    noticeSheet.heading.textContent = title;
    noticeSheet.body.replaceChildren(h('p', 'sheet-text', text));
    noticeSheet.open();
  };

  // おたより。送信先は tasks/11-otayori.md で決める。それまでは送らずに、準備中と伝える。
  const form = h('form', 'letter', '', { novalidate: '' });
  const letterAbout = h('p', 'letter-about');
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
  const formStatus = h('p', 'letter-status', '', { role: 'status' });
  const notes = h('ul', 'letter-notes');
  for (const text of LETTER_NOTES) {
    notes.append(h('li', '', text));
  }
  form.append(
    letterAbout,
    field('ニックネーム', nickname, 20),
    field('本文', message, 400),
    h('button', 'btn btn-wide btn-wide-dark', '送る', { type: 'submit' }),
    formStatus,
    notes,
  );
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    formStatus.textContent = !nickname.value.trim() || !message.value.trim() ? 'ニックネームと本文を書いてください。' : 'おたよりの受付は準備中です。まだ送れません。';
  });
  letterSheet.body.append(form);
  /** 番組の画面から開いたときは、上に「12/3（木）の回について」の札を付ける。 */
  const openLetter = (episode?: Episode): void => {
    letterAbout.textContent = episode ? `${dayLabel(episode.date)}の回について` : '';
    letterAbout.hidden = !episode;
    formStatus.textContent = '';
    letterSheet.open();
  };

  // この番組について
  aboutSheet.body.append(
    h('p', 'sheet-text', `「${SHOW_NAME}」は、毎朝8時ごろに届く約10分のラジオ番組です。人間のりょぽんと、しゃべらないうさぎのむいちゃんが、わくわくするテクノロジーの話題をお届けします。二人はつつくと反応します。`),
  );
  const corners = h('dl', 'corners');
  for (const [name, text] of [
    ['OP', '日替わりの挨拶と、今日がどういう日か'],
    ['ニュース', '明るくわくわくするテクノロジーのニュース'],
    ['雑学', '「知らないことを知ろう」。季節や身近な「なぜ」を1つ取り上げる'],
    ...(LETTERS_OPEN ? [['おたより', '届いたおたよりを1日2通まで紹介']] : []),
    ['ED', '締めの挨拶'],
  ]) {
    corners.append(h('dt', '', name), h('dd', '', text));
  }
  aboutSheet.body.append(corners);

  // 免責事項とクレジット。文面は tasks/13-legal-notices.md で決める。番組の画面から開いたときは、その回の分も載せる。
  const openLegal = (episode?: Episode): void => {
    const body = legalSheet.body;
    body.replaceChildren(
    );
    for (const section of LETTERS_OPEN ? [...LEGAL_SECTIONS, ...LETTER_SECTIONS, LETTER_DATA] : LEGAL_SECTIONS) {
      body.append(h('h3', 'sheet-heading', section.heading));
      for (const text of section.paragraphs ?? []) body.append(h('p', 'sheet-text', text));
      if (section.items) {
        const list = h('ul', 'plain-list');
        for (const text of section.items) list.append(h('li', '', text));
        body.append(list);
      }
    }
    body.append(h('h3', 'sheet-heading', 'クレジット'));
    // その回の分（episode.json の credits。その回を作ったときの声と BGM）か、いまの番組の分と、サイト共通の分を並べる。
    const credits = h('ul', 'plain-list');
    for (const credit of new Set([...(episode ? (episode.credits ?? []) : CURRENT_CREDITS), ...SITE_CREDITS])) credits.append(h('li', '', credit));
    const licenses = h('li');
    licenses.append(externalLink('同梱しているもののライセンスの全文', '/third-party-licenses.txt'));
    credits.append(licenses);
    body.append(credits);
    if (episode?.sources?.length) {
      body.append(h('h3', 'sheet-heading', 'この回の出典'));
      const list = h('ul', 'plain-list');
      for (const source of episode.sources) {
        const item = h('li');
        const url = safeUrl(source.url);
        const text = `${source.title}（${source.name}）`;
        if (url) item.append(externalLink(text, url));
        else item.textContent = text;
        list.append(item);
      }
      body.append(list);
    }
    body.append(
      h('h3', 'sheet-heading', '権利と連絡先'),
      h('p', 'sheet-text', RIGHTS_TEXT),
      h('p', 'sheet-text', OPERATOR),
    );
    const contact = h('p', 'sheet-text', LETTERS_OPEN ? '権利者の方、おたよりの削除のご連絡は: ' : '権利者の方のご連絡は: ');
    if (CONTACT) contact.append(externalLink(CONTACT.label, CONTACT.url));
    else contact.append('連絡先は準備中です。');
    body.append(contact);
    legalSheet.open();
  };

  // ---------- サイドメニュー ----------
  const menu = h('dialog', 'menu');
  const menuInner = h('div', 'menu-inner');
  const brand = h('div', 'brand');
  const brandText = h('div');
  brandText.append(h('p', 'brand-name', SHOW_NAME), h('p', 'brand-sub', '毎朝8時ごろ・約10分'));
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
  const thenSheet = (open: () => void) => (): void => {
    menu.close();
    open();
  };
  const archiveItem = menuItem('archive', 'アーカイブ', () => {
    if (player) {
      menu.close();
      closeEpisode();
    } else closeMenu();
  });
  const group1 = h('div', 'menu-group');
  group1.append(archiveItem);
  if (LETTERS_OPEN) group1.append(menuItem('mail', 'おたよりを送る', thenSheet(() => openLetter(player?.episode))));
  const group2 = h('div', 'menu-group');
  group2.append(
    menuItem('info', 'この番組について', thenSheet(() => aboutSheet.open())),
    menuItem('note', '免責事項とクレジット', thenSheet(() => openLegal(player?.episode))),
  );
  menuInner.append(brand, latestSlot, group1, group2, h('p', 'menu-foot', SHORT_NOTICE));
  menu.append(menuInner);
  menu.addEventListener('click', (event) => {
    if (event.target === menu) closeMenu();
  });
  /** メニューを開く。番組を聞いている途中でも番組は止めない。 */
  function openMenu(): void {
    if (menu.open) return;
    if (player) archiveItem.removeAttribute('aria-current');
    else archiveItem.setAttribute('aria-current', 'page');
    menu.classList.remove('closing');
    menu.showModal();
  }

  function renderLatest(): void {
    const latest = entries.filter(aired).at(-1);
    if (!latest) {
      latestSlot.hidden = true;
      return;
    }
    const card = h('button', 'latest', '', { type: 'button' });
    const thumb = h('span', 'latest-thumb');
    const url = thumbnailOf(latest, listUrl);
    if (url) {
      const img = h('img', '', '', { alt: '' });
      img.src = url;
      thumb.append(img);
    }
    const text = h('span', 'latest-text');
    text.append(h('span', 'latest-date', dayLabel(latest.date)), h('span', 'latest-title', latest.title));
    card.append(thumb, text);
    // 番組の画面で押したときは、画面を閉じずにその回へ切り替える。
    card.addEventListener('click', () => {
      unlockAudio();
      menu.close();
      if (player?.episode.date === latest.date) return;
      if (player) void openEpisode(latest.date, { autoplay: true, history: 'replace' });
      else {
        const from = archive.reveal(latest.date);
        void openEpisode(latest.date, { from, autoplay: true, history: 'push' });
      }
    });
    latestSlot.replaceChildren(h('p', 'menu-label', '最新の回'), card);
    latestSlot.hidden = false;
  }

  // PC など横に広い画面では、番組をスマホの縦横比の列に収め、左右には今の回の背景をぼかして敷く（site.css の「広い画面」）。
  const backdrop = h('div', 'site-backdrop', '', { 'aria-hidden': 'true' });
  let backdropUrl: string | undefined;
  const setBackdrop = (url: string | undefined): void => {
    if (!url || url === backdropUrl) return;
    backdropUrl = url;
    const img = h('img', '', '', { alt: '', decoding: 'async' });
    img.addEventListener('load', () => {
      if (backdropUrl !== url) return;
      img.classList.add('ready');
      const old = [...backdrop.children].filter((el) => el !== img);
      window.setTimeout(() => old.forEach((el) => el.remove()), 700);
    });
    img.src = url;
    backdrop.append(img);
  };
  /** アーカイブを見ているあいだは、最新の回のサムネイル。 */
  const backdropOfLatest = (): void => {
    const latest = entries.filter(aired).at(-1);
    if (latest) setBackdrop(thumbnailOf(latest, listUrl));
  };
  root.parentElement?.insertBefore(backdrop, root);

  root.className = 'site';
  root.replaceChildren(archive.el, dim, letterSheet.dialog, aboutSheet.dialog, legalSheet.dialog, noticeSheet.dialog, menu);

  // ---------- 番組の画面を開く、閉じる ----------
  /** 押した操作の中で一度鳴らしておく。読み込みを待ってからでも再生を始められるようになる（iOS の自動再生の制限）。 */
  function unlockAudio(): void {
    if (!audio.paused) return;
    audio.src = silence;
    void audio.play().catch(() => {});
  }

  function setDim(to: number, duration: number): void {
    const from = Number(getComputedStyle(dim).opacity);
    dim.getAnimations().forEach((a) => a.cancel());
    dim.style.opacity = String(to);
    if (!still()) dim.animate([{ opacity: from }, { opacity: to }], { duration, easing: EASE });
  }

  interface OpenOptions {
    /** 広がり始める要素（カードのサムネイル）。なければ広がる動きを付けない。 */
    from?: Element;
    autoplay: boolean;
    /** 履歴の扱い。push は戻るでアーカイブへ戻れる。 */
    history: 'push' | 'replace' | 'none';
  }

  async function fetchEpisode(date: string): Promise<{ episode: Episode; base: URL }> {
    const base = new URL(`${date}/`, episodeBase);
    const response = await fetch(new URL('episode.json', base));
    if (!response.ok) throw new Error(`episode.json を読めませんでした（${response.status}）`);
    const episode = (await response.json()) as Episode;
    if (episode.schema !== SUPPORTED_SCHEMA) throw new Error(`対応していない形式です（schema ${episode.schema}）`);
    return { episode, base };
  }

  async function openEpisode(date: string, options: OpenOptions): Promise<void> {
    const token = ++openToken;
    await listReady;
    const entry = entries.find((e) => e.date === date);
    let loaded: { episode: Episode; base: URL };
    try {
      // 一覧にない回（非公開を含む）は開かない。一覧が読めなかったときだけ、そのまま読みにいく。
      if (entries.length > 0 && !(entry && aired(entry))) throw new Error('not listed');
      loaded = await fetchEpisode(date);
    } catch (error) {
      console.warn(error);
      if (token !== openToken) return;
      if (!player) {
        history.replaceState(null, '', ARCHIVE_PATH);
        document.title = `アーカイブ | ${SITE_TITLE}`;
      }
      audio.pause();
      if (entry && !aired(entry)) notice('お休みの日', `${dayLabel(date)}はお休みでした。`);
      // 通信できなかった（fetch は TypeError で失敗する）。ホーム画面から開くと、殻だけはつながらなくても出る（tasks/23）。
      else if (error instanceof TypeError || !navigator.onLine) notice('つながっていません', 'インターネットにつながると、番組を聞けます。');
      else notice('この回は見つかりませんでした', `${dayLabel(date)}の回は、まだないか、公開をやめました。`);
      return;
    }
    if (token !== openToken) return;

    const previous = player;
    const next = await mountPlayer(loaded.episode, loaded.base, {
      audio,
      autoplay: options.autoplay,
      openMenu,
      close: () => closeEpisode(),
      openLetter: LETTERS_OPEN ? openLetter : undefined,
      openLegal,
      next: () => {
        const following = entries.filter(aired).find((e) => e.date > date);
        if (!following) notice('次の回', '新しい回はまだありません。毎朝8時ごろに届きます。');
        else void openEpisode(following.date, { autoplay: true, history: 'replace' });
      },
    });
    if (token !== openToken) {
      next.destroy();
      return;
    }
    player = next;
    setChrome(true);
    // 背景の静止画（img/bg.webp）があればそれを、なければ一覧のサムネイルを敷く。
    const stillImage = loaded.episode.tracks.scene?.find((seg) => seg.background)?.background;
    setBackdrop((stillImage && safeUrl(stillImage, loaded.base)) || (entry ? thumbnailOf(entry, listUrl) : undefined));
    root.insertBefore(next.el, letterSheet.dialog);
    previous?.destroy();
    document.title = `${loaded.episode.title} | ${SITE_TITLE}`;

    if (options.history === 'push') history.pushState({ pushed: true }, '', episodePath(date));
    else if (options.history === 'replace') history.replaceState(history.state, '', episodePath(date));
    else if (location.pathname !== episodePath(date)) history.replaceState(history.state, '', episodePath(date) + location.hash);

    // カードのサムネイルの位置から画面いっぱいに広がる。後ろのアーカイブは暗くする。
    if (options.from && !previous && !still()) {
      next.el.animate([{ clipPath: rectInset(options.from, 10) }, { clipPath: 'inset(0px 0px 0px 0px round 0px)' }], { duration: 460, easing: EASE });
    }
    if (!previous) setDim(DIM, 460);
    next.tune(0.14, 0.4);
  }

  /** アーカイブへ戻る。縮みながら元のカードに戻る。 */
  function closeEpisode(fromHistory = false): void {
    const closing = player;
    if (!closing) return;
    if (!fromHistory && (history.state as { pushed?: boolean } | null)?.pushed) {
      history.back(); // popstate でここへ戻ってくる
      return;
    }
    player = undefined;
    setChrome(false);
    openToken++;
    if (!fromHistory) history.replaceState(null, '', ARCHIVE_PATH);
    document.title = `アーカイブ | ${SITE_TITLE}`;
    closing.el.classList.add('leaving');
    archive.refresh();
    backdropOfLatest();
    const target = archive.reveal(closing.episode.date);
    setDim(0, 400);
    let finished = false;
    const finish = (): void => {
      if (finished) return;
      finished = true;
      closing.destroy();
    };
    if (still() || !target) {
      finish();
      return;
    }
    const from = closing.el.style.transform || 'none';
    const animation = closing.el.animate(
      [
        { transform: from, clipPath: 'inset(0px 0px 0px 0px round 40px)' },
        { transform: 'none', clipPath: rectInset(target, 10) },
      ],
      { duration: 400, easing: EASE, fill: 'forwards' },
    );
    animation.onfinish = finish;
    // 画面が裏に回ると終了の知らせが来ないことがあるので、時間でも閉じる。
    setTimeout(finish, 480);
  }

  addEventListener('popstate', () => {
    const { date } = routeOf(location.pathname);
    if (!date) closeEpisode(true);
    else if (player?.episode.date !== date) void openEpisode(date, { autoplay: false, history: 'none' });
  });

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
      } else if (document.querySelector('dialog[open]')) {
        return;
      } else if (touch.clientX >= innerWidth - EDGE_WIDTH) {
        // 右端の帯から始めた指。動かさずに離せば、帯の下にあるものを押したことになる。
        gesture = { kind: 'edge', ...base };
      } else if (player && player.el.contains(target) && !target.closest('.bar, .panel button, .panel a, .ending-list')) {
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
      if (gesture.kind === 'dismiss' && player) {
        const d = Math.max(0, dy);
        player.el.style.transform = `translateY(${d}px) scale(${1 - Math.min(d / 2400, 0.12)})`;
        player.el.style.borderRadius = `${Math.min(d / 4, 40)}px`;
        dim.style.opacity = String(DIM * Math.max(0, 1 - d / 420));
      }
    },
    { passive: false },
  );
  document.addEventListener('touchend', () => {
    const g = gesture;
    gesture = undefined;
    if (!g?.locked) return;
    quietUntil = performance.now() + TAP_QUIET;
    if (g.kind === 'edge' && -g.dx >= EDGE_OPEN) openMenu();
    if (g.kind === 'menu') {
      if (g.dx >= EDGE_OPEN) closeMenu();
      else {
        menu.animate([{ translate: menu.style.translate }, { translate: '0 0' }], { duration: 200, easing: EASE });
        menu.style.translate = '';
      }
    }
    if (g.kind === 'dismiss' && player) {
      const speed = g.dy / Math.max(performance.now() - g.at, 1);
      if (g.dy >= DISMISS_DISTANCE || speed > DISMISS_FLICK) closeEpisode();
      else {
        const el = player.el;
        el.animate([{ transform: el.style.transform, borderRadius: el.style.borderRadius }, { transform: 'none', borderRadius: '0' }], { duration: 260, easing: EASE });
        el.style.transform = '';
        el.style.borderRadius = '';
        setDim(DIM, 260);
      }
    }
  });

  // ---------- 開いたとき ----------
  listReady = loadEpisodes(listUrl)
    .then((list) => {
      entries = list;
      archive.setEntries(list, listUrl);
      renderLatest();
      if (!player) backdropOfLatest();
    })
    .catch((error: unknown) => {
      console.error(error);
      archive.setError('番組の一覧を読み込めませんでした。ページを再読み込みしてください。');
    });

  // URL を直接開いたときも再生を試みる。ブラウザに止められたら（押す操作がないため）、番組の画面が再生を促す面を出す。
  const { date } = routeOf(location.pathname);
  if (date) void openEpisode(date, { autoplay: true, history: 'none' });
  else {
    if (location.pathname !== ARCHIVE_PATH) history.replaceState(null, '', ARCHIVE_PATH);
    document.title = `アーカイブ | ${SITE_TITLE}`;
  }
}
