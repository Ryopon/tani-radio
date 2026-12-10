import { externalLink, h, icon, makeSheet, type IconName } from '../engine/ui';

/** シェアするもの。回か、番組そのもの。 */
export interface ShareTarget {
  /** 面の見出し（「この回をシェア」など）。 */
  heading: string;
  /** 見本のカードの上の行（「第18回・12/10（木）」など）。 */
  label: string;
  /** 見本のカードのタイトル。 */
  title: string;
  /** 投稿の文（URL は含めない。X などが URL を別に付ける）。 */
  text: string;
  /** シェアする URL（絶対 URL）。 */
  url: string;
  /** 見本のカードの画像（共有したときに出る画像）。 */
  image?: string;
}

/** 押して数秒だけ「コピーしました」に変える時間（ミリ秒）。 */
const COPIED_FOR = 2000;

/**
 * シェアの面（tasks/18 の「シェア」）。リンクのコピー、X、LINE、端末の共有（navigator.share がある端末だけ）を並べる。
 * どれも押したときに外へ送るだけで、サイトは何も記録しない。
 */
export function createShareSheet(): { dialog: HTMLDialogElement; open: (target: ShareTarget) => void } {
  const sheet = makeSheet('');
  const preview = h('div', 'share-preview');
  const actions = h('div', 'menu-group share-actions');
  const status = h('p', 'sheet-note share-status', '', { role: 'status' });
  // コピーできたことは、ボタンのラベルが変わるだけで目には足りる。読み上げにはここで伝える。
  const announce = h('p', 'visually-hidden', '', { role: 'status' });
  sheet.body.append(preview, actions, status, announce);

  const row = (name: IconName, text: string): { el: HTMLButtonElement; label: HTMLSpanElement } => {
    const el = h('button', 'menu-item', '', { type: 'button' });
    const label = h('span', '', text);
    el.append(icon(name), label);
    return { el, label };
  };
  const linkRow = (name: IconName, text: string, url: string): HTMLAnchorElement => {
    const el = externalLink('', url, 'menu-item');
    el.append(icon(name), h('span', '', text));
    return el;
  };

  let copiedTimer = 0;
  async function copy(url: string, target: { el: HTMLButtonElement; label: HTMLSpanElement }): Promise<void> {
    let copied = false;
    try {
      await navigator.clipboard.writeText(url);
      copied = true;
    } catch {
      // クリップボードの API が使えない（古いブラウザ、許可されていない）。見本のカードの URL を選んで、古いやり方でコピーする。
      const urlText = preview.querySelector('.share-url');
      if (urlText) getSelection()?.selectAllChildren(urlText);
      copied = !!urlText && document.execCommand('copy');
    }
    if (!copied) {
      status.textContent = 'コピーできませんでした。上の URL を選んでコピーしてください。';
      return;
    }
    getSelection()?.removeAllRanges();
    clearTimeout(copiedTimer);
    target.el.replaceChildren(icon('check'), target.label);
    target.label.textContent = 'コピーしました';
    status.textContent = '';
    // 続けて押したときも読み上げるよう、いったん空にしてから入れる。
    announce.textContent = '';
    window.setTimeout(() => {
      announce.textContent = 'リンクをコピーしました。';
    }, 50);
    copiedTimer = window.setTimeout(() => {
      target.el.replaceChildren(icon('link'), target.label);
      target.label.textContent = 'リンクをコピー';
    }, COPIED_FOR);
  }

  function open(target: ShareTarget): void {
    sheet.heading.textContent = target.heading;
    status.textContent = '';
    announce.textContent = '';
    clearTimeout(copiedTimer);

    const card = h('div', 'share-card');
    if (target.image) {
      const img = h('img', 'share-image', '', { alt: '', decoding: 'async' });
      img.src = target.image;
      card.append(img);
    }
    const text = h('div', 'share-text');
    text.append(h('span', 'share-label', target.label), h('span', 'share-title', target.title), h('span', 'share-url', target.url));
    card.append(text);
    preview.replaceChildren(card);

    const copyRow = row('link', 'リンクをコピー');
    copyRow.el.addEventListener('click', () => void copy(target.url, copyRow));
    const query = (params: Record<string, string>): string => new URLSearchParams(params).toString();
    actions.replaceChildren(
      copyRow.el,
      linkRow('send', 'X でポスト', `https://x.com/intent/post?${query({ text: target.text, url: target.url })}`),
      linkRow('message', 'LINE で送る', `https://social-plugins.line.me/lineit/share?${query({ url: target.url })}`),
    );
    // 端末の共有（スマホの共有シートなど）。使える端末だけ出す。
    const data: ShareData = { title: target.title, text: target.text, url: target.url };
    if (typeof navigator.share === 'function' && (navigator.canShare?.(data) ?? true)) {
      const other = row('share', 'ほかのアプリ');
      other.el.addEventListener('click', () => {
        navigator.share(data).catch(() => {}); // 閉じた（AbortError）ときも何もしない
      });
      actions.append(other.el);
    }
    sheet.open();
  }

  return { dialog: sheet.dialog, open };
}
