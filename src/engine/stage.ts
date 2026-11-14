import { ProceduralBackground, type Shadow } from './background';
import { Character, preload } from './character';
import { activeAt, type Seg } from './timeline';
import type { Episode, Who } from './types';

const STAGE_SIZE = 1000;
const WHOS: Who[] = ['ryopon', 'mui'];

/** ポインタが止まってから、そちらを見続ける時間（ミリ秒）。 */
const POINTER_HOLD = 4000;
/** カードが出てから、カードのほうを見る時間（秒）。 */
const CARD_GLANCE = 2.5;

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

/** 舞台。1000×1000 の固定座標で組み、表示サイズに合わせて拡縮する。 */
export class Stage {
  readonly el = document.createElement('div');
  onPoke?: (who: Who) => void;
  /** ニュースなどのカードを出す要素。出た直後に、キャラクターがそちらを見る。 */
  cardEl?: HTMLElement;

  private readonly inner = document.createElement('div');
  /** 最後にポインタが動いた位置（画面座標）と時刻。 */
  private pointer?: { x: number; y: number; at: number };
  private readonly background = document.createElement('img');
  /** WebGL で描く背景。使えない環境では undefined で、静止画の背景だけを使う。 */
  private readonly procedural = ProceduralBackground.create();
  /** キャラクターの足元の影（背景座標）。 */
  private readonly shadows: Shadow[];
  private readonly emoteEls = {} as Record<Who, HTMLDivElement>;
  private readonly emoteTracks = {} as Record<Who, EmoteSeg[]>;
  private readonly shownEmote: Partial<Record<Who, EmoteSeg>> = {};

  static async create(episode: Episode, base: URL): Promise<Stage> {
    const [[ryopon, mui], emotes] = await Promise.all([
      Promise.all(WHOS.map((who) => Character.load(new URL(episode.characters[who], base)))),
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
    // 背景の座標は、舞台の左上が (900, 400) に来る
    this.shadows = WHOS.map((who) => {
      const box = chars[who].box;
      return [box.left + box.width / 2 + 900, box.top + box.height + 400 - 6, box.width * 0.36] as const;
    });

    for (const who of WHOS) {
      const char = chars[who];
      char.el.setAttribute('role', 'button');
      char.el.setAttribute('aria-label', who === 'ryopon' ? 'りょぽんをつつく' : 'むいちゃんをつつく');
      char.onPoke = () => this.onPoke?.(who);
      inner.append(char.el);

      const emote = document.createElement('div');
      emote.className = 'emote';
      emote.style.left = `${char.emoteAt[0]}px`;
      emote.style.top = `${char.emoteAt[1]}px`;
      this.emoteEls[who] = emote;
      this.emoteTracks[who] = (episode.tracks.emote ?? []).filter((seg) => seg.who === who);
      inner.append(emote);
    }
    this.el.append(inner);

    new ResizeObserver(([entry]) => {
      inner.style.transform = `scale(${entry.contentRect.width / STAGE_SIZE})`;
    }).observe(this.el);

    const track = (event: PointerEvent): void => {
      this.pointer = { x: event.clientX, y: event.clientY, at: performance.now() };
    };
    document.addEventListener('pointermove', track, { passive: true });
    document.addEventListener('pointerdown', track, { passive: true });
  }

  /** 画面座標を舞台座標に直す。 */
  private toStage(x: number, y: number): [number, number] | undefined {
    const rect = this.inner.getBoundingClientRect();
    if (rect.width === 0) return undefined;
    return [((x - rect.left) / rect.width) * STAGE_SIZE, ((y - rect.top) / rect.height) * STAGE_SIZE];
  }

  /**
   * 二人が見る先。優先順は、動かしたばかりのポインタ、出たばかりのカード、しゃべっている相手。
   * どれもなければ undefined で、キャラクターは正面を向く。
   */
  private lookTargets(t: number, now: number): Partial<Record<Who, readonly [number, number]>> {
    let shared: [number, number] | undefined;
    if (this.pointer && now - this.pointer.at < POINTER_HOLD) {
      shared = this.toStage(this.pointer.x, this.pointer.y);
    } else {
      const card = activeAt(this.episode.tracks.card, t);
      if (card && t - card.start < CARD_GLANCE && this.cardEl && !this.cardEl.hidden) {
        const rect = this.cardEl.getBoundingClientRect();
        if (rect.width > 0) shared = this.toStage(rect.left + rect.width / 2, rect.top + rect.height / 2);
      }
    }
    if (shared) return { ryopon: shared, mui: shared };
    const speaker = activeAt(this.episode.tracks.subtitle, t)?.who;
    if (speaker === 'ryopon') return { mui: this.chars.ryopon.faceCenter };
    if (speaker === 'mui') return { ryopon: this.chars.mui.faceCenter };
    return {};
  }

  render(t: number, now: number): void {
    const tracks = this.episode.tracks;
    const look = this.lookTargets(t, now);

    const scene = activeAt(tracks.scene, t);
    const procedural = this.procedural;
    const spec = procedural && !procedural.lost ? scene?.procedural : undefined;
    if (procedural) procedural.el.hidden = !spec;
    if (procedural && spec) {
      procedural.set(spec, this.episode.date, this.shadows);
      procedural.render(this.el.getBoundingClientRect(), now);
    }
    const backgroundUrl = !spec && scene?.background ? new URL(scene.background, this.base).href : '';
    if (this.background.dataset.url !== backgroundUrl) {
      this.background.dataset.url = backgroundUrl;
      if (backgroundUrl) this.background.src = backgroundUrl;
      this.background.hidden = !backgroundUrl;
    }

    this.chars.ryopon.render(
      {
        face: activeAt(tracks.ryoponFace, t)?.face ?? 'neutral',
        pose: activeAt(tracks.ryoponPose, t)?.pose ?? 'default',
        mouth: activeAt(tracks.ryoponMouth, t)?.shape ?? 'closed',
        lookAt: look.ryopon,
      },
      now,
    );
    this.chars.mui.render(
      {
        face: activeAt(tracks.muiFace, t)?.face ?? 'neutral',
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
  }
}
