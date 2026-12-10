import { FINISHED, positionKey } from '../engine/progress';
import { dayLabel, formatTime, h, iconButton, logo } from '../engine/ui';
import { aired, thumbnailOf, type EpisodeEntry } from './episodes';

export interface ArchiveHost {
  openMenu(): void;
  /** カードを押した。card はその回のカード（サムネイルから広がる動きに使う）。 */
  open(entry: EpisodeEntry, card: HTMLElement): void;
}

export interface ArchiveView {
  readonly el: HTMLElement;
  setEntries(entries: EpisodeEntry[], listUrl: URL): void;
  setError(message: string): void;
  /** その回のカードのサムネイル。「すべて」の表示に戻し、見える位置までスクロールしてから返す。 */
  reveal(date: string): HTMLElement | undefined;
  /** 聞きかけの線を読み直す。 */
  refresh(): void;
}

/** その回をどこまで聞いたか（0〜1）。保存がなければ 0。 */
function progressOf(entry: EpisodeEntry): number {
  if (!entry.duration) return 0;
  try {
    return Number(localStorage.getItem(positionKey(entry.date))) / entry.duration || 0;
  } catch {
    return 0;
  }
}

const monthKey = (date: string): string => date.slice(0, 7);
const monthLabel = (key: string): string => `${Number(key.slice(0, 4))}年${Number(key.slice(5, 7))}月`;
const shortDate = (date: string): string => `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`;

/**
 * アーカイブ。写真アプリと同じく新しい回が下に並び、開いたときは一番下までスクロールした状態で出す。
 * 見出しはすりガラスで上に重ね、いま見えている回の日付の範囲を出す。
 */
export function createArchive(host: ArchiveHost): ArchiveView {
  const el = h('section', 'archive', '', { 'aria-label': 'アーカイブ' });
  const scroller = h('div', 'archive-scroll');
  const listAll = h('div', 'archive-all');
  const listMonths = h('div', 'archive-months');
  listMonths.hidden = true;
  scroller.append(listAll, listMonths);

  const head = h('header', 'archive-head');
  const headText = h('div', 'archive-head-text');
  const range = h('p', 'archive-range');
  headText.append(h('h1', 'archive-title', 'アーカイブ'), range);
  const menuButton = iconButton('menu', 'メニュー', 'btn-glass');
  menuButton.addEventListener('click', () => host.openMenu());
  head.append(logo(), headText, menuButton);

  // 下に浮くガラスの部品。「月別｜すべて」と虫めがね。虫めがねを押すと同じ場所が入力欄に変わる。
  const tools = h('div', 'archive-tools');
  const segmented = h('div', 'segmented glass', '', { role: 'tablist', 'aria-label': '表示の切り替え' });
  const tabMonth = h('button', '', '月別', { type: 'button', role: 'tab' });
  const tabAll = h('button', '', 'すべて', { type: 'button', role: 'tab' });
  segmented.append(h('span', 'segmented-thumb'), tabMonth, tabAll);
  const searchButton = iconButton('search', 'タイトルで探す', 'btn-glass btn-round');
  tools.append(segmented, searchButton);
  const search = h('form', 'archive-search glass', '', { role: 'search' });
  search.hidden = true;
  const input = h('input', '', '', { type: 'search', placeholder: 'タイトルで探す', 'aria-label': 'タイトルで探す', autocomplete: 'off', enterkeyhint: 'search' });
  const searchClose = iconButton('close', '探すのをやめる', 'btn-round');
  search.append(input, searchClose);

  el.append(scroller, head, tools, search);

  let entries: EpisodeEntry[] = [];
  let listUrl = new URL(location.href);
  let query = '';
  let view: 'all' | 'month' = 'all';
  const thumbs = new Map<string, HTMLElement>();

  // サムネイルは見える近くに来てから描く（回が増えても最初の表示を待たせない）。
  const lazy = new IntersectionObserver(
    (records) => {
      for (const record of records) {
        if (!record.isIntersecting) continue;
        const target = record.target as HTMLElement;
        lazy.unobserve(target);
        const entry = entries.find((e) => e.date === target.dataset.date);
        const url = entry && thumbnailOf(entry, listUrl);
        if (url) {
          const img = h('img', '', '', { alt: '', draggable: 'false' });
          img.src = url;
          target.replaceChildren(img);
        }
      }
    },
    { root: scroller, rootMargin: '600px 0px' },
  );
  const thumbFor = (entry: EpisodeEntry, className = 'thumb'): HTMLElement => {
    const thumb = h('span', className, '', { 'data-date': entry.date });
    lazy.observe(thumb);
    return thumb;
  };

  /**
   * まだ配信前の時間帯の行。今日（日本時間）の回が一覧になく、正午より前なら「朝8時ごろに届きます」と出す。
   * 正午を過ぎても届かなければ休止の日で、一覧に休止の行が入るまでは何も出さない（docs/daily-generation.md の「時刻」）。
   */
  function upcomingRow(): HTMLElement[] {
    const now = new Date(Date.now() + 9 * 3600 * 1000);
    const today = now.toISOString().slice(0, 10);
    if (query || now.getUTCHours() >= 12 || entries.some((e) => e.date >= today)) return [];
    const nodes: HTMLElement[] = [];
    const last = entries.at(-1);
    if (!last || monthKey(last.date) !== monthKey(today)) nodes.push(h('h2', 'month-heading', monthLabel(monthKey(today)), { id: `month-${monthKey(today)}` }));
    nodes.push(h('p', 'rest upcoming', `${dayLabel(today)}の回は、朝8時ごろに届きます`));
    return nodes;
  }

  // 開いたまま正午を過ぎたときなど、予告の行が変わるなら、画面に戻ったときに一覧を作り直す。
  let shownUpcoming = 0;
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && entries.length && upcomingRow().length !== shownUpcoming) renderAll();
  });

  function renderAll(): void {
    lazy.disconnect();
    thumbs.clear();
    const latest = entries.filter(aired).at(-1);
    const shown = query ? entries.filter((e) => aired(e) && e.title.includes(query)) : entries;
    const nodes: HTMLElement[] = [];
    let month = '';
    for (const entry of shown) {
      if (monthKey(entry.date) !== month) {
        month = monthKey(entry.date);
        nodes.push(h('h2', 'month-heading', monthLabel(month), { id: `month-${month}` }));
      }
      if (!aired(entry)) {
        nodes.push(h('p', 'rest', `${dayLabel(entry.date)}はお休みでした`));
        continue;
      }
      const card = h('button', 'card', '', { type: 'button', 'data-date': entry.date });
      const thumb = thumbFor(entry);
      thumbs.set(entry.date, thumb);
      const text = h('span', 'card-text');
      const date = h('span', 'card-date', dayLabel(entry.date));
      if (entry === latest) date.append(h('span', 'card-new', '最新'));
      text.append(date, h('span', 'card-title', entry.title));
      card.append(thumb, text);
      if (entry.duration) card.append(h('span', 'card-duration', formatTime(entry.duration)));
      // 聞きかけの回は下端に赤い線。97%以上聞いた回は聞き終えたものとして出さない。
      const p = progressOf(entry);
      if (p > 0 && p < FINISHED) {
        const line = h('span', 'card-progress', '', { 'aria-hidden': 'true' });
        line.style.width = `${(p * 100).toFixed(1)}%`;
        // 線は目で見るだけなので、読み上げには文字で伝える（docs/design-rules.md の「読み上げ」）。
        text.append(h('span', 'visually-hidden', '途中まで聞きました'));
        card.append(line);
      }
      card.addEventListener('click', () => host.open(entry, card));
      nodes.push(card);
    }
    const upcoming = upcomingRow();
    shownUpcoming = upcoming.length;
    if (!shown.some(aired)) nodes.push(...upcoming, h('p', 'archive-empty', query ? '見つかりませんでした' : 'まだ放送がありません'));
    else nodes.push(...upcoming);
    listAll.replaceChildren(...nodes);
  }

  function renderMonths(): void {
    const groups = new Map<string, EpisodeEntry[]>();
    for (const entry of entries.filter(aired)) {
      const list = groups.get(monthKey(entry.date)) ?? [];
      list.push(entry);
      groups.set(monthKey(entry.date), list);
    }
    listMonths.replaceChildren(
      ...[...groups].map(([key, list]) => {
        const card = h('button', 'month-card', '', { type: 'button' });
        const collage = h('span', 'collage');
        for (const entry of list.slice(-3).reverse()) collage.append(thumbFor(entry, 'collage-cell'));
        const label = h('span', 'month-label');
        label.append(h('b', '', monthLabel(key)), h('span', '', `${list.length}回`));
        card.append(collage, label);
        // 押すと「すべて」に戻って、その月の位置へ移る。
        card.addEventListener('click', () => {
          setView('all');
          const heading = listAll.querySelector<HTMLElement>(`#month-${key}`);
          if (heading) scroller.scrollTop = heading.offsetTop - head.offsetHeight - 8;
          updateRange();
        });
        return card;
      }),
    );
  }

  /** 見出しの日付の範囲。いま見えているカードの最初と最後。 */
  function updateRange(): void {
    if (view === 'month') {
      range.textContent = '';
      return;
    }
    const box = scroller.getBoundingClientRect();
    const top = box.top + head.offsetHeight;
    const visible = [...listAll.querySelectorAll<HTMLElement>('.card')].filter((card) => {
      const r = card.getBoundingClientRect();
      return r.bottom > top && r.top < box.bottom - 80;
    });
    if (visible.length === 0) {
      range.textContent = '';
      return;
    }
    const first = visible[0].dataset.date!;
    const last = visible[visible.length - 1].dataset.date!;
    range.textContent = first === last ? `${first.slice(0, 4)}/${shortDate(first)}` : `${first.slice(0, 4)}/${shortDate(first)}〜${shortDate(last)}`;
  }
  scroller.addEventListener('scroll', updateRange, { passive: true });

  function setView(next: 'all' | 'month'): void {
    view = next;
    segmented.dataset.view = next;
    tabAll.setAttribute('aria-selected', String(next === 'all'));
    tabMonth.setAttribute('aria-selected', String(next === 'month'));
    listAll.hidden = next !== 'all';
    listMonths.hidden = next !== 'month';
    scroller.scrollTop = next === 'all' ? scroller.scrollHeight : 0;
    updateRange();
  }
  tabAll.addEventListener('click', () => setView('all'));
  tabMonth.addEventListener('click', () => setView('month'));

  const closeSearch = (): void => {
    query = '';
    input.value = '';
    search.hidden = true;
    tools.hidden = false;
    renderAll();
    setView('all');
  };
  searchButton.addEventListener('click', () => {
    tools.hidden = true;
    search.hidden = false;
    input.focus();
  });
  searchClose.addEventListener('click', closeSearch);
  search.addEventListener('submit', (event) => {
    event.preventDefault();
    input.blur();
  });
  input.addEventListener('input', () => {
    query = input.value.trim();
    renderAll();
    setView('all');
  });

  setView('all');

  return {
    el,
    setEntries(list, url) {
      entries = list;
      listUrl = url;
      renderAll();
      renderMonths();
      requestAnimationFrame(() => setView(view));
    },
    setError(message) {
      listAll.replaceChildren(h('p', 'archive-empty', message));
    },
    reveal(date) {
      if (query || view !== 'all') {
        if (query) closeSearch();
        else setView('all');
      }
      const thumb = thumbs.get(date);
      const card = thumb?.parentElement;
      if (!thumb || !card) return undefined;
      const box = scroller.getBoundingClientRect();
      const r = card.getBoundingClientRect();
      if (r.top < box.top + head.offsetHeight + 8 || r.bottom > box.bottom - 90) {
        scroller.scrollTop += r.top - box.top - box.height / 2 + r.height / 2;
      }
      updateRange();
      return thumb;
    },
    refresh() {
      const top = scroller.scrollTop;
      renderAll();
      scroller.scrollTop = top;
    },
  };
}
