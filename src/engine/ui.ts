/** 番組の画面とサイトの殻で共通に使う、DOM の部品と書式。 */

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
/** 「視差効果を減らす」設定か。 */
export const still = (): boolean => reducedMotion.matches;
/** 速く出て、ゆっくり止まる。UIの動きはこれ1種類。 */
export const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
/** 少し行き過ぎて戻る。弾むものだけに使う。 */
export const BOUNCE = 'cubic-bezier(0.34, 1.56, 0.64, 1)';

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
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4.3-4.3"/>',
  archive: '<rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>',
  mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  external: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  volume: '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/>',
  volumeLow: '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/>',
  volumeOff: '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/>',
  note: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M16 13H8"/><path d="M16 17H8"/><path d="M10 9H8"/>',
  share: '<path d="M12 2v13"/><path d="m16 6-4-4-4 4"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  send: '<path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"/><path d="m21.854 2.147-10.94 10.939"/>',
  message: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
} as const;
export type IconName = keyof typeof ICONS;

/** 番組の正式名称。 */
export const SHOW_NAME = 'わくてく たにらじお！';

/**
 * ロゴのマーク。V字の稜線（谷）と、選局の目盛り、赤い針。ブランドガイドの形をそのまま使う。
 * 線は文字の色（currentColor）、針は --needle（なければ赤）。小さな版（ファビコン）は public/favicon.svg。
 */
const LOGO =
  '<rect x="2" y="2" width="44" height="44" rx="11" fill="none" stroke="currentColor" stroke-width="3"/>' +
  '<path d="M10 14 L24 28 L38 14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' +
  '<path d="M10 35 H38" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>' +
  '<path d="M15 35 v-3 M20 35 v-3 M28 35 v-3 M33 35 v-3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
  '<path class="logo-needle" d="M24 22 V40" stroke="#d63a2c" stroke-width="3" stroke-linecap="round"/>';

export function h<K extends keyof HTMLElementTagNameMap>(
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

export const icon = (name: IconName): SVGSVGElement => svg(ICONS[name], '0 0 24 24', 'icon');
export const logo = (): SVGSVGElement => svg(LOGO, '0 0 48 48', 'logo');

export function iconButton(name: IconName, label: string, className = ''): HTMLButtonElement {
  const button = h('button', `btn ${className}`.trim(), '', { type: 'button', 'aria-label': label, title: label });
  button.append(icon(name));
  return button;
}

export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

const WEEKDAYS = '日月火水木金土';

/** YYYY-MM-DD → 「12/3（木）」 */
export function dayLabel(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${m}/${d}（${weekday}）`;
}

/** 台本データ由来のURLは http(s) だけを通す。 */
export function safeUrl(url: string, base?: URL): string | null {
  try {
    const parsed = new URL(url, base);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : null;
  } catch {
    return null;
  }
}

export function externalLink(text: string, url: string, className = ''): HTMLAnchorElement {
  return h('a', className, text, { href: url, target: '_blank', rel: 'noopener noreferrer' });
}

export interface Sheet {
  dialog: HTMLDialogElement;
  heading: HTMLHeadingElement;
  body: HTMLDivElement;
  open: () => void;
  close: () => void;
}

/** 下からせり上がる面。右上の×か、外側を押すと閉じる。中だけがスクロールする。 */
export function makeSheet(title: string, className = ''): Sheet {
  const dialog = h('dialog', `sheet ${className}`.trim());
  const head = h('div', 'sheet-head');
  const heading = h('h2', 'sheet-title', title);
  const closeButton = iconButton('close', '閉じる', 'btn-close');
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
    heading,
    body,
    open: () => {
      dialog.classList.remove('closing');
      if (!dialog.open) dialog.showModal();
      body.scrollTop = 0;
    },
    close,
  };
}

/** 閉じる動きを付けてから閉じる。 */
export function leaveDialog(dialog: HTMLDialogElement): void {
  if (!dialog.open || dialog.classList.contains('closing')) return;
  if (still()) {
    dialog.close();
    return;
  }
  dialog.classList.add('closing');
  const done = (): void => {
    if (!dialog.classList.contains('closing')) return;
    dialog.classList.remove('closing');
    dialog.style.translate = '';
    dialog.close();
  };
  dialog.addEventListener('animationend', done, { once: true });
  setTimeout(done, 500);
}
