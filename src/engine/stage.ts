import { ProceduralBackground, type Shadow } from './background';
import { Character, fitBox, preload, type Box } from './character';
import { CustomLayer } from './custom';
import { CardLayer, PropLayer } from './props';
import { activeAt, type Seg } from './timeline';
import type { Episode, Who } from './types';

import { STAGE_H, STAGE_W } from './stage-size';

export { STAGE_H, STAGE_W };
/** 設計の px（390 幅）を 1000/390 倍した値で置く。 */
const DESIGN = STAGE_W / 390;
const box = (x0: number, y0: number, x1: number, y1: number): Box => ({
  left: x0 * DESIGN,
  top: y0 * DESIGN,
  width: (x1 - x0) * DESIGN,
  height: (y1 - y0) * DESIGN,
});
/** 立ち絵の枠。ryopon は左、mui は右に置いて向き合わせる。 */
const SLOTS: Record<Who, Box> = {
  ryopon: box(12, 207, 214, 467),
  mui: box(235, 327, 360, 467),
};
const WHOS: Who[] = ['ryopon', 'mui'];

/** 足元の影（舞台座標の x, y, 横半径）。b は立ち絵の位置。 */
const shadowOf = (b: Box): Shadow => [b.left + b.width / 2, b.top + b.height - 4, b.width * 0.36] as const;

/** リグの大きさ（rig.json の width、height）から、二人の足元の影を求める。背景の静止画の書き出しで使う。 */
export function shadowsFor(sizes: Record<Who, { width: number; height: number }>): Shadow[] {
  return WHOS.map((who) => shadowOf(fitBox(SLOTS[who], sizes[who].width, sizes[who].height)));
}

/** ポインタが止まってから、そちらを見続ける時間（ミリ秒）。 */
const POINTER_HOLD = 4000;
/** つついたときの反応を出す時間（ミリ秒）。 */
const POKE_SHOW = 1400;
/** 小物をタップしたあと、二人がそちらを見ている時間と、表情を変えておく時間（ミリ秒）。 */
const PROP_LOOK = 1600;
const PROP_FACE = 1200;
/** 動く小物を目で追う強さ（相手の顔から小物までのうち、どこまで寄せるか）。やんわり追う。 */
const PROP_FOLLOW = 0.75;
/** 話している方が、ときどき動く小物に目をやる間隔と長さ（秒、再生位置から決める）。 */
const GLANCE_EVERY = 9;
const GLANCE_FOR = 1.6;
const POKE_SYMBOLS = ['！', '？', '♪'];
const POKE_THOUGHTS = ['（くすぐったい）', '（なあに？）', '（えへへ）', '（もう〜）'];
/** 砂嵐の絵柄を差し替える間隔（ミリ秒）。 */
const STATIC_FRAME = 30;

type EmoteSeg = Seg & { who: Who; symbol: string };

/** 記号の画像がないときに出す文字。一覧にない記号名は、そのまま文字で出す。 */
const EMOTE_GLYPHS: Record<string, string> = {
  exclaim: '！',
  question: '？',
  sweat: '💦',
  sparkle: '✨',
  heart: '♥',
  gloom: '〰',
  idea: '💡',
  note: '♪',
};

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

/** 記号名 → 画像の URL。素材がなければ空。 */
async function loadEmotes(episode: Episode, base: URL): Promise<Map<string, string>> {
  const images = new Map<string, string>();
  if (!episode.emotes) return images;
  const dir = new URL(episode.emotes, base);
  try {
    const list = (await (await fetch(new URL('emotes.json', dir))).json()) as Record<string, string>;
    for (const [name, image] of Object.entries(list)) images.set(name, new URL(image, dir).href);
  } catch {
    return images; // 素材が読めなくても、文字で出せば番組は続けられる。
  }
  await Promise.all([...images.values()].map(preload));
  return images;
}

const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

/**
 * 舞台。放送スタジオの室内に二人が向き合って立つ。舞台座標（STAGE_W×STAGE_H）で組み、
 * 幅に合わせて拡縮して上端をそろえる。操作盤に足元が隠れる画面では、高さに合わせて縮めて中央に寄せる。
 */
export class Stage {
  readonly el = document.createElement('div');
  onPoke?: (who: Who) => void;
  /** 小物の反応音を鳴らす（音を出せるのは操作への反応だけ）。 */
  onPropSound?: () => void;
  /** タップされた小物の位置（舞台座標）と、二人がそちらを見ている期限。 */
  private propAttention?: { pos: readonly [number, number]; until: number };

  private readonly inner = document.createElement('div');
  /** 最後にポインタが動いた位置（画面座標）と時刻。 */
  private pointer?: { x: number; y: number; at: number };
  private readonly background = document.createElement('img');
  /** WebGL で描く背景。使えない環境では undefined で、静止画の背景だけを使う。 */
  private readonly procedural = ProceduralBackground.create();
  /** キャラクターの足元の影（舞台座標）。 */
  private readonly shadows: Shadow[];
  private readonly emoteEls = {} as Record<Who, HTMLDivElement>;
  private readonly emoteTracks = {} as Record<Who, EmoteSeg[]>;
  private readonly shownEmote: Partial<Record<Who, EmoteSeg>> = {};
  /** つついたときの記号（ryopon）。 */
  private readonly pokeMark = document.createElement('div');
  /** muiの頭の上の吹き出し。つついたときの心の声だけに使う（台詞は会話枠にだけ出し、記号演出と重ねない）。 */
  private readonly bubble = document.createElement('div');
  private shownBubble = '';
  private muiPokeUntil = 0;
  private muiPokeText = '';
  private readonly noise = document.createElement('canvas');
  private readonly noiseWrap = document.createElement('div');
  private tuning?: number;
  /** その回だけの仕掛けを置く枠の入れ物と、その制御。仕掛けのない回では undefined。 */
  private readonly customEl = document.createElement('div');
  private readonly custom?: CustomLayer;
  private readonly props?: PropLayer;
  private readonly cards?: CardLayer;
  /** 仕掛けからの、期限つきの表情の指示。台本の状態は変えず、期限が来たら台本の表情に戻る。 */
  private readonly overrides: Partial<Record<Who, { face: string; until: number }>> = {};

  static async create(episode: Episode, base: URL): Promise<Stage> {
    const [[ryopon, mui], emotes] = await Promise.all([
      Promise.all(WHOS.map((who) => Character.load(new URL(episode.characters[who], base), SLOTS[who]))),
      loadEmotes(episode, base),
    ]);
    return new Stage(episode, base, { ryopon, mui }, emotes);
  }

  private constructor(
    private readonly episode: Episode,
    private readonly base: URL,
    private readonly chars: Record<Who, Character>,
    private readonly emoteImages: Map<string, string>,
  ) {
    this.el.className = 'stage';
    const inner = this.inner;
    inner.className = 'stage-inner';
    this.background.className = 'stage-bg';
    this.background.alt = '';
    this.background.draggable = false;
    inner.append(this.background);
    if (this.procedural) this.el.append(this.procedural.el);
    this.shadows = WHOS.map((who) => shadowOf(chars[who].box));

    for (const who of WHOS) {
      const char = chars[who];
      char.el.setAttribute('role', 'button');
      char.el.setAttribute('aria-label', who === 'ryopon' ? 'りょぽんをつつく' : 'むいちゃんをつつく');
      char.onPoke = () => this.poked(who);
      inner.append(char.el);

      const emote = document.createElement('div');
      emote.className = 'emote';
      emote.style.left = `${char.emoteAt[0]}px`;
      emote.style.top = `${char.emoteAt[1]}px`;
      this.emoteEls[who] = emote;
      this.emoteTracks[who] = (episode.tracks.emote ?? []).filter((seg) => seg.who === who);
      inner.append(emote);
    }

    // つついたときの記号は、ryoponの頭の横（記号演出と同じ位置から少し外側）に出す。
    const ryopon = chars.ryopon;
    this.pokeMark.className = 'poke-mark';
    this.pokeMark.style.left = `${ryopon.emoteAt[0] + 40}px`;
    this.pokeMark.style.top = `${ryopon.emoteAt[1] + 60}px`;
    this.pokeMark.setAttribute('aria-hidden', 'true');

    // 吹き出しはmuiの頭の上。右端を舞台の内側にそろえる。
    const mui = chars.mui.box;
    this.bubble.className = 'bubble';
    this.bubble.style.right = `${STAGE_W - Math.min(STAGE_W - 24, mui.left + mui.width + 30)}px`;
    this.bubble.style.bottom = `${STAGE_H - mui.top + 16}px`;
    this.bubble.setAttribute('aria-hidden', 'true');
    // 仕掛けの枠はキャラクターの上、記号と吹き出しの下。会話枠と操作盤は舞台の外にあるので、枠に覆われない。
    this.customEl.className = 'custom-layer';
    // 小物はキャラクターの上、仕掛けの枠の下。カードは舞台の上のほう。
    if (episode.tracks.prop?.length) {
      this.props = new PropLayer(episode.tracks.prop, base, (tap) => {
        // 二人がそちらを見て、muiは驚き、ryoponは笑う（その表情がリグにあるときだけ）。
        const now = performance.now();
        this.propAttention = { pos: tap.pos, until: now + PROP_LOOK };
        const react: Record<Who, string> = { ryopon: 'smile', mui: 'surprise' };
        for (const who of WHOS) if (chars[who].faceNames.includes(react[who])) this.overrides[who] = { face: react[who], until: now + PROP_FACE };
        this.onPropSound?.();
      });
      inner.append(this.props.el);
    }
    inner.append(this.customEl, this.pokeMark, this.bubble);
    if (episode.tracks.card?.length) {
      this.cards = new CardLayer(episode.tracks.card, base);
      inner.append(this.cards.el);
    }
    if (episode.tracks.custom?.length) {
      this.custom = new CustomLayer(episode.tracks.custom, {
        layer: this.customEl,
        base,
        faces: { ryopon: chars.ryopon.faceNames, mui: chars.mui.faceNames },
        face: (who, face, until) => {
          this.overrides[who] = { face, until };
        },
        sound: (who) => this.onPoke?.(who),
        clearFaces: () => {
          delete this.overrides.ryopon;
          delete this.overrides.mui;
        },
      });
    }
    this.el.append(inner);

    // 選局の砂嵐。舞台にだけ重ね、操作盤には重ねない。
    this.noiseWrap.className = 'static';
    this.noiseWrap.setAttribute('aria-hidden', 'true');
    this.noiseWrap.append(this.noise);
    this.el.append(this.noiseWrap);

    document.addEventListener('pointermove', this.track, { passive: true });
    document.addEventListener('pointerdown', this.track, { passive: true });
  }

  private readonly track = (event: PointerEvent): void => {
    this.pointer = { x: event.clientX, y: event.clientY, at: performance.now() };
  };

  /** 片付ける。WebGL の描画も手放す（同時に持てる数に限りがあるため）。 */
  destroy(): void {
    document.removeEventListener('pointermove', this.track);
    document.removeEventListener('pointerdown', this.track);
    if (this.tuning) cancelAnimationFrame(this.tuning);
    this.custom?.destroy();
    this.procedural?.destroy();
    this.el.remove();
  }

  /** 画面の幅と、操作盤の上端（どちらも CSS ピクセル）に合わせて舞台を置く。 */
  layout(width: number, panelTop: number): void {
    const scale = Math.min(width / STAGE_W, panelTop / STAGE_H);
    const left = (width - STAGE_W * scale) / 2;
    this.inner.style.transform = `translate(${left}px, 0) scale(${scale})`;
    this.noiseWrap.style.height = `${panelTop}px`;
  }

  /** 画面座標を舞台座標に直す。 */
  private toStage(x: number, y: number): [number, number] | undefined {
    const rect = this.inner.getBoundingClientRect();
    if (rect.width === 0) return undefined;
    return [((x - rect.left) / rect.width) * STAGE_W, ((y - rect.top) / rect.height) * STAGE_H];
  }

  private poked(who: Who): void {
    if (who === 'ryopon') {
      const mark = this.pokeMark;
      mark.textContent = pick(POKE_SYMBOLS);
      mark.classList.remove('show');
      void mark.offsetWidth; // アニメーションを最初からやり直す
      mark.classList.add('show');
    } else {
      this.muiPokeText = pick(POKE_THOUGHTS);
      this.muiPokeUntil = performance.now() + POKE_SHOW;
    }
    this.onPoke?.(who);
  }

  /**
   * 選局の演出。チャンネルを替えたときのような砂嵐を duration 秒だけ重ね、色を一瞬抜いて左右に1往復揺らす。
   * strength は砂嵐の濃さ（0〜1）。景色とキャラクターは下に透けて見えたまま。
   */
  tune(duration: number, strength: number): void {
    if (reducedMotion.matches) return;
    const ms = duration * 1000;
    const wrap = this.noiseWrap;
    const canvas = this.noise;
    const w = Math.max(1, Math.round(wrap.clientWidth / 2));
    const h = Math.max(1, Math.round(wrap.clientHeight / 2));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const image = ctx.createImageData(w, h);
    const data = new Uint32Array(image.data.buffer);
    const draw = (): void => {
      for (let i = 0; i < data.length; i++) {
        const v = (Math.random() * 255) | 0;
        data[i] = 0xff000000 | (v << 16) | (v << 8) | v;
      }
      ctx.putImageData(image, 0, 0);
    };
    const startAt = performance.now();
    let lastDraw = -Infinity;
    if (this.tuning) cancelAnimationFrame(this.tuning);
    const step = (now: number): void => {
      const p = (now - startAt) / ms;
      if (p >= 1) {
        wrap.style.opacity = '0';
        this.tuning = undefined;
        return;
      }
      if (now - lastDraw >= STATIC_FRAME) {
        lastDraw = now;
        draw();
      }
      // 一気に出て、70%の時点から消える。
      wrap.style.opacity = String(strength * (p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3));
      this.tuning = requestAnimationFrame(step);
    };
    draw();
    wrap.style.opacity = String(strength);
    this.tuning = requestAnimationFrame(step);
    const shake = 6 * strength + 2;
    this.inner.animate(
      [
        { filter: 'saturate(0.1)', translate: '0 0' },
        { filter: 'saturate(0.4)', translate: `${-shake}px 0`, offset: 0.3 },
        { filter: 'saturate(0.8)', translate: `${shake}px 0`, offset: 0.65 },
        { filter: 'saturate(1)', translate: '0 0' },
      ],
      { duration: Math.max(ms * 1.6, 160), easing: 'linear' },
    );
  }

  /**
   * 二人が見る先。優先は、動かしたばかりのポインタ、タップしたばかりの小物、しゃべっている相手の順。
   * 動く小物が出ているあいだは、話していない方がそれをやんわり目で追い、話している方もときどき目をやる。
   */
  private lookTargets(t: number, now: number): Partial<Record<Who, readonly [number, number]>> {
    if (this.pointer && now - this.pointer.at < POINTER_HOLD) {
      const shared = this.toStage(this.pointer.x, this.pointer.y);
      if (shared) return { ryopon: shared, mui: shared };
    }
    if (this.propAttention && now < this.propAttention.until) {
      const pos = this.propAttention.pos;
      return { ryopon: pos, mui: pos };
    }
    const speaker = activeAt(this.episode.tracks.subtitle, t)?.who;
    const partner = (who: Who): readonly [number, number] => this.chars[who === 'ryopon' ? 'mui' : 'ryopon'].faceCenter;
    const roaming = this.props?.roamingAt;
    const follow = (who: Who): readonly [number, number] => {
      if (!roaming) return partner(who);
      const from = partner(who);
      return [from[0] + (roaming[0] - from[0]) * PROP_FOLLOW, from[1] + (roaming[1] - from[1]) * PROP_FOLLOW];
    };
    const glance = roaming !== undefined && t % GLANCE_EVERY < GLANCE_FOR;
    if (speaker === 'ryopon') return { ryopon: glance ? roaming : undefined, mui: follow('mui') };
    if (speaker === 'mui') return { ryopon: follow('ryopon'), mui: glance ? roaming : undefined };
    // 誰も話していないときは、向き合ったまま相手を見る（動く小物があれば、二人とも目で追う）。
    return { ryopon: follow('ryopon'), mui: follow('mui') };
  }

  /** 再生位置 t の画面にする。playing は再生中か（仕掛けの応答の監視に使う）。 */
  render(t: number, now: number, playing = true): void {
    const tracks = this.episode.tracks;
    this.custom?.render(t, playing);
    this.props?.render(t);
    this.cards?.render(t);
    const override = (who: Who): string | undefined => {
      const o = this.overrides[who];
      return o && now < o.until ? o.face : undefined;
    };
    const look = this.lookTargets(t, now);

    // 番組の最後（区間の終わりちょうど）を過ぎても、最後の場面の背景を出したままにする。
    const scenes = tracks.scene ?? [];
    const scene = activeAt(scenes, t) ?? [...scenes].reverse().find((seg) => seg.start <= t);
    const procedural = this.procedural;
    const spec = procedural && !procedural.lost ? scene?.procedural : undefined;
    if (procedural) procedural.el.hidden = !spec;
    if (procedural && spec) {
      procedural.set(spec, this.episode.date, this.shadows);
      procedural.render(this.inner.getBoundingClientRect(), now);
    }
    const backgroundUrl = !spec && scene?.background ? new URL(scene.background, this.base).href : '';
    if (this.background.dataset.url !== backgroundUrl) {
      this.background.dataset.url = backgroundUrl;
      if (backgroundUrl) this.background.src = backgroundUrl;
      this.background.hidden = !backgroundUrl;
    }

    this.chars.ryopon.render(
      {
        face: override('ryopon') ?? activeAt(tracks.ryoponFace, t)?.face ?? 'neutral',
        pose: activeAt(tracks.ryoponPose, t)?.pose ?? 'default',
        mouth: activeAt(tracks.ryoponMouth, t)?.shape ?? 'closed',
        lookAt: look.ryopon,
      },
      now,
    );
    this.chars.mui.render(
      {
        face: override('mui') ?? activeAt(tracks.muiFace, t)?.face ?? 'neutral',
        pose: activeAt(tracks.muiPose, t)?.pose ?? 'default',
        mouth: 'closed',
        lookAt: look.mui,
      },
      now,
    );

    for (const who of WHOS) {
      const seg = activeAt(this.emoteTracks[who], t);
      if (seg === this.shownEmote[who]) continue;
      this.shownEmote[who] = seg;
      const el = this.emoteEls[who];
      el.classList.remove('show');
      if (seg) {
        const image = this.emoteImages.get(seg.symbol);
        if (image) {
          const img = document.createElement('img');
          img.src = image;
          img.alt = '';
          img.draggable = false;
          el.replaceChildren(img);
        } else {
          el.textContent = EMOTE_GLYPHS[seg.symbol] ?? seg.symbol;
        }
        void el.offsetWidth; // アニメーションを最初からやり直す
        el.classList.add('show');
      }
    }

    // muiの吹き出し。つついた直後の心の声だけ。
    const text = now < this.muiPokeUntil ? this.muiPokeText : '';
    if (text !== this.shownBubble) {
      this.shownBubble = text;
      this.bubble.classList.remove('show');
      if (text) {
        this.bubble.textContent = text;
        void this.bubble.offsetWidth;
        this.bubble.classList.add('show');
      }
    }
  }
}

/** muiの台詞は（ ）で囲んで出す。台本がすでに囲んでいれば、そのまま。 */
export function muiText(text: string): string {
  const trimmed = text.trim();
  return trimmed.startsWith('（') && trimmed.endsWith('）') ? trimmed : `（${trimmed}）`;
}
