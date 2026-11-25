import { safeUrl } from './ui';
import { activeAt } from './timeline';
import type { CardSeg, PropSeg } from './types';

/** カードを出しておく時間（秒、カードの区間の頭から）。再生位置から決めるので、シークしても同じに出る。 */
const CARD_SHOW = 7;

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

/**
 * 静かな小物の置き場所。中心と既定の幅（舞台座標）。キャラクター、字幕、操作盤に重ならない所（docs/props.md）。
 * 名前は tools/script.mjs の PROP_SPOTS と合わせる。
 */
export const PROP_SPOTS: Record<string, { x: number; y: number; size: number }> = {
  windowsill: { x: 690, y: 640, size: 220 },
  'wall-left': { x: 96, y: 400, size: 170 },
  'wall-right': { x: 905, y: 480, size: 170 },
};

/**
 * 動く小物の範囲。中心、左右と上下の振れ幅、既定の幅（舞台座標）。名前は tools/script.mjs の PROP_AREAS と合わせる。
 * window は窓の前を飛ぶ。sill は窓辺の上を歩く（上下には動かない）。
 */
export const PROP_AREAS: Record<string, { x: number; y: number; rx: number; ry: number; size: number }> = {
  window: { x: 520, y: 430, rx: 230, ry: 100, size: 170 },
  sill: { x: 600, y: 660, rx: 180, ry: 0, size: 150 },
};

/** 2コマを入れ替える間隔（秒）。 */
const FRAME = 0.5;
/** 動く小物が範囲を1往復する時間（秒、左右と上下）。ゆっくり動かす。 */
const ROAM_X = 17;
const ROAM_Y = 11;

/** 名前から決まる 0〜1 の数（小物ごとに動きの位相をずらす）。 */
function phaseOf(id: string): number {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 1000;
  return h / 1000;
}

/**
 * 区間の頭から t 秒の、動く小物の位置（舞台座標）、傾き（度）、コマ、向き。再生位置だけから決める。
 * 絵は右向きで描く決まりで、左へ進むあいだは face が -1 になり、左右を返して進む向きを向かせる。
 */
export function roamAt(seg: PropSeg, t: number): { x: number; y: number; tilt: number; frame: number; face: 1 | -1 } {
  const area = PROP_AREAS[seg.area ?? ''] ?? PROP_AREAS.window;
  if (reducedMotion.matches) return { x: area.x, y: area.y, tilt: 0, frame: 0, face: 1 };
  const p = phaseOf(seg.id) * Math.PI * 2;
  const ax = (2 * Math.PI) / ROAM_X;
  const ay = (2 * Math.PI) / ROAM_Y;
  const frame = Math.floor(t / FRAME) % 2;
  const x = area.x + area.rx * Math.sin(t * ax + p);
  // コマ2では少し浮かせて、跳ねたり羽ばたいたりして見せる。
  const y = area.y + area.ry * Math.sin(t * ay + p * 1.3) - frame * 6;
  // 進む向きへ少し傾ける。
  const vx = area.rx * ax * Math.cos(t * ax + p);
  return { x, y, tilt: Math.max(-8, Math.min(8, vx * 0.12)), frame, face: vx < 0 ? -1 : 1 };
}

/** 小物をタップしたときに舞台へ知らせること。pos は小物の中心（舞台座標）。 */
export interface PropTap {
  kind: PropSeg['kind'];
  pos: readonly [number, number];
}

interface Shown {
  el: HTMLButtonElement;
  body: HTMLSpanElement;
  frames: HTMLImageElement[];
  size: number;
  pos: [number, number];
  state: number;
}

/**
 * 小物（tracks.prop、docs/props.md）。文字は出さず、形と動きで見せる。
 * - roam（動く小物）: 範囲の中をゆっくり動き回り、2枚の絵を 0.5 秒ごとに入れ替える。位置とコマは再生位置から決める。
 *   タップすると跳ねる。
 * - toggle（静かな小物）: 置き場所に置き、タップで2つの状態を切り替える。絵が1枚なら、flip で回すか左右を返す。
 * どちらもタップすると onTap で舞台に知らせ、舞台がキャラクターを反応させて反応音を出す。
 */
export class PropLayer {
  readonly el = document.createElement('div');
  private readonly shown = new Map<PropSeg, Shown>();
  private readonly urls = new Map<PropSeg, string[]>();
  /** 最後に描いた、動く小物の中心（舞台座標）。キャラクターの視線に使う。 */
  private roaming?: readonly [number, number];

  constructor(
    private readonly segs: readonly PropSeg[],
    base: URL,
    private readonly onTap: (tap: PropTap) => void,
  ) {
    this.el.className = 'prop-layer';
    for (const seg of segs) {
      const urls = (seg.images ?? []).map((image) => safeUrl(image, base)).filter((u): u is string => !!u);
      if (urls.length) this.urls.set(seg, urls);
    }
  }

  /** 今出ている動く小物の中心（舞台座標）。なければ undefined。 */
  get roamingAt(): readonly [number, number] | undefined {
    return this.roaming;
  }

  render(t: number): void {
    this.roaming = undefined;
    for (const seg of this.segs) {
      const active = t >= seg.start && t < seg.end;
      let shown = this.shown.get(seg);
      if (active && !shown) shown = this.show(seg);
      else if (!active && shown) {
        // フォーカスしたまま消えると、フォーカスがページの頭に飛ぶので、先に外す。
        // 番組の画面は shadow root の中なので、document ではなくその根からフォーカスのある要素を見る。
        const root = shown.el.getRootNode() as Document | ShadowRoot;
        const focused = root.activeElement;
        if (focused instanceof HTMLElement && shown.el.contains(focused)) focused.blur();
        shown.el.remove();
        this.shown.delete(seg);
        continue;
      }
      if (!shown || seg.kind !== 'roam') continue;
      const r = roamAt(seg, t - seg.start);
      this.place(shown, r.x, r.y, r.tilt, r.face);
      const frame = shown.frames.length > 1 ? r.frame : 0;
      shown.frames.forEach((img, i) => (img.hidden = i !== frame));
      this.roaming ??= shown.pos;
    }
  }

  private place(shown: Shown, x: number, y: number, tilt = 0, face: 1 | -1 = 1): void {
    shown.pos = [x, y];
    shown.el.style.transform = `translate(${x - shown.size / 2}px, ${y - shown.size / 2}px) rotate(${tilt}deg) scale(${face}, 1)`;
  }

  private show(seg: PropSeg): Shown | undefined {
    const urls = this.urls.get(seg);
    if (!urls) return undefined;
    const spot = seg.kind === 'roam' ? (PROP_AREAS[seg.area ?? ''] ?? PROP_AREAS.window) : (PROP_SPOTS[seg.spot ?? ''] ?? PROP_SPOTS.windowsill);
    const size = seg.size ?? spot.size;
    const el = document.createElement('button');
    el.type = 'button';
    el.className = `prop prop-${seg.kind}`;
    el.setAttribute('aria-label', '小物');
    el.style.width = `${size}px`;
    el.style.height = `${size}px`;
    const body = document.createElement('span');
    body.className = 'prop-body';
    const frames = urls.map((url, i) => {
      const img = document.createElement('img');
      img.src = url;
      img.alt = '';
      img.draggable = false;
      img.hidden = i > 0;
      return img;
    });
    body.append(...frames);
    el.append(body);
    const shown: Shown = { el, body, frames, size, pos: [spot.x, spot.y], state: 0 };
    this.place(shown, spot.x, spot.y);
    el.addEventListener('click', () => this.tapped(seg, shown));
    this.el.append(el);
    this.shown.set(seg, shown);
    if (!reducedMotion.matches) body.animate([{ opacity: 0, scale: '0.6' }, { opacity: 1, scale: '1' }], { duration: 360, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' });
    return shown;
  }

  private tapped(seg: PropSeg, shown: Shown): void {
    const still = reducedMotion.matches;
    if (seg.kind === 'roam') {
      if (!still) {
        shown.body.animate(
          [
            { translate: '0 0', scale: '1 1' },
            { translate: '0 6px', scale: '1.12 0.86', offset: 0.15 },
            { translate: '0 -70px', scale: '0.92 1.1', offset: 0.5 },
            { translate: '0 0', scale: '1.08 0.92', offset: 0.85 },
            { translate: '0 0', scale: '1 1' },
          ],
          { duration: 620, easing: 'ease-out' },
        );
      }
    } else {
      shown.state ^= 1;
      if (shown.frames.length > 1) {
        shown.frames.forEach((img, i) => (img.hidden = i !== shown.state));
      } else {
        // 絵が1枚なら、回す（rotate）か左右を返す（mirror）ことで2つ目の状態にする。
        const turn = seg.flip === 'mirror' ? `scale(${shown.state ? -1 : 1}, 1)` : `rotate(${shown.state * 180}deg)`;
        shown.frames[0].style.transform = turn;
      }
      if (!still) {
        shown.body.animate(
          [{ scale: '1 1' }, { scale: '1.14 0.88', offset: 0.25 }, { scale: '0.94 1.08', offset: 0.6 }, { scale: '1 1' }],
          { duration: 420, easing: 'ease-out' },
        );
      }
    }
    this.onTap({ kind: seg.kind, pos: shown.pos });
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
