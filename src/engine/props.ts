import { STAGE_H, STAGE_W } from './stage-size';
import { safeUrl } from './ui';
import { activeAt } from './timeline';
import type { CardSeg, PropSeg } from './types';

/** 小物の既定の幅（舞台座標）。 */
const PROP_SIZE = 160;
/** 小物の説明（note）を出す時間（ミリ秒）。 */
const NOTE_SHOW = 2400;
/** カードを出しておく時間（秒、カードの区間の頭から）。再生位置から決めるので、シークしても同じに出る。 */
const CARD_SHOW = 7;

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

/**
 * 小物（tracks.prop）。舞台座標に置いた画像で、タップすると反応する（tasks/08 の「段階3の試作」）。
 * 反応は台本で選ぶ: wobble（揺れる）、note（説明が出る）、sound（音が鳴って揺れる）。省くと wobble。
 * 出すかどうかは再生位置から決める。反応の動きだけが、タップした時刻からの演出。
 */
export class PropLayer {
  readonly el = document.createElement('div');
  private readonly shown = new Map<PropSeg, HTMLElement>();
  private readonly images = new Map<PropSeg, string>();

  constructor(
    private readonly segs: readonly PropSeg[],
    base: URL,
    private readonly onSound: () => void,
  ) {
    this.el.className = 'prop-layer';
    for (const seg of segs) {
      const url = safeUrl(seg.image, base);
      if (url) this.images.set(seg, url);
    }
  }

  render(t: number): void {
    for (const seg of this.segs) {
      const active = t >= seg.start && t < seg.end;
      const el = this.shown.get(seg);
      if (active && !el) this.show(seg);
      else if (!active && el) {
        // フォーカスしたまま消えると、フォーカスがページの頭に飛ぶので、先に外す。
        if (el.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
        el.remove();
        this.shown.delete(seg);
      }
    }
  }

  private show(seg: PropSeg): void {
    const url = this.images.get(seg);
    if (!url) return;
    const size = seg.size ?? PROP_SIZE;
    const wrap = document.createElement('button');
    wrap.type = 'button';
    wrap.className = 'prop';
    wrap.setAttribute('aria-label', seg.note ? `小物: ${seg.note}` : '小物');
    Object.assign(wrap.style, { left: `${seg.x * STAGE_W - size / 2}px`, top: `${seg.y * STAGE_H - size / 2}px`, width: `${size}px` });
    const img = document.createElement('img');
    img.src = url;
    img.alt = '';
    img.draggable = false;
    const note = document.createElement('span');
    note.className = 'prop-note';
    note.textContent = seg.note ?? '';
    wrap.append(img, note);
    let hideNote = 0;
    wrap.addEventListener('click', () => {
      const reaction = seg.onTap ?? 'wobble';
      if (!reducedMotion.matches) {
        img.animate([{ rotate: '0deg' }, { rotate: '-9deg' }, { rotate: '7deg' }, { rotate: '-4deg' }, { rotate: '0deg' }], { duration: 520, easing: 'ease-out' });
      } else {
        // 動きを減らす設定では、揺らす代わりに少しのあいだ明るくする。
        img.animate([{ filter: 'brightness(1.25)' }, { filter: 'brightness(1)' }], { duration: 400 });
      }
      if (reaction === 'sound') this.onSound();
      if (reaction === 'note' && seg.note) {
        note.classList.add('show');
        clearTimeout(hideNote);
        hideNote = window.setTimeout(() => note.classList.remove('show'), NOTE_SHOW);
      }
    });
    this.el.append(wrap);
    this.shown.set(seg, wrap);
  }
}

/**
 * ニュースなどのカード（tracks.card）。試作（2026-11-17、tasks/08 の段階3）: 区間の頭から CARD_SHOW 秒だけ、
 * 舞台の上のほうに、見出し、本文、画像、出典の媒体名を出す。置き場所は docs/ui-design.md の「決めていないこと」。
 */
export class CardLayer {
  readonly el = document.createElement('div');
  private shown?: CardSeg;

  constructor(
    private readonly segs: readonly CardSeg[],
    private readonly base: URL,
  ) {
    this.el.className = 'stage-card';
    this.el.hidden = true;
    // 読み上げは字幕（会話枠）が受け持つので、カードは読み上げの対象にしない（同じ内容を二重に読まないため）。
    this.el.setAttribute('aria-hidden', 'true');
  }

  render(t: number): void {
    const seg = activeAt(this.segs, t);
    const visible = seg && t - seg.start < CARD_SHOW ? seg : undefined;
    if (visible === this.shown) return;
    this.shown = visible;
    this.el.hidden = !visible;
    if (!visible) return;
    const parts: HTMLElement[] = [];
    const image = visible.image ? safeUrl(visible.image, this.base) : null;
    if (image) {
      const img = document.createElement('img');
      img.className = 'stage-card-image';
      img.src = image;
      img.alt = '';
      parts.push(img);
    }
    const text = document.createElement('div');
    text.className = 'stage-card-text';
    const title = document.createElement('p');
    title.className = 'stage-card-title';
    title.textContent = visible.title;
    text.append(title);
    if (visible.body) {
      const body = document.createElement('p');
      body.className = 'stage-card-body';
      body.textContent = visible.body;
      text.append(body);
    }
    if (visible.source?.name) {
      const source = document.createElement('p');
      source.className = 'stage-card-source';
      source.textContent = `出典 ${visible.source.name}`;
      text.append(source);
    }
    parts.push(text);
    this.el.replaceChildren(...parts);
    if (!reducedMotion.matches) this.el.animate([{ opacity: 0, translate: '0 -12px' }, { opacity: 1, translate: '0 0' }], { duration: 300, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
  }
}
