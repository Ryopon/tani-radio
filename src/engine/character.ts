import type { LayerPose, MouthShape, Rig } from './types';

/** 舞台座標の矩形。 */
export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** 立ち絵の枠に、縦横比を保って足元をそろえて収めた位置。 */
export function fitBox(slot: Box, width: number, height: number): Box {
  const scale = Math.min(slot.width / width, slot.height / height);
  const w = width * scale;
  const h = height * scale;
  return { left: slot.left + (slot.width - w) / 2, top: slot.top + slot.height - h, width: w, height: h };
}

export interface CharacterState {
  face: string;
  pose: string;
  mouth: MouthShape;
  /** 見る先（舞台座標）。なければ正面を向いて、ゆっくり首を振る。 */
  lookAt?: readonly [number, number];
}

/** 口の形を保つ最短時間（ミリ秒）。これより速く切り替えると、口がばたついて見える。 */
const MOUTH_HOLD = 80;
const MOUTH_SHAPES: readonly MouthShape[] = ['closed', 'half', 'open'];
/** 二度まばたきになる確率と、その間隔（ミリ秒）。 */
const DOUBLE_BLINK_CHANCE = 0.15;
const DOUBLE_BLINK_GAP = 260;
/** 顔からこの距離（舞台座標）だけ離れた先を見ると、視線が端まで振れる。 */
const LOOK_REACH = 400;
/** 視線が見る先へ寄っていく速さ（ミリ秒）。小さいほど速い。 */
const LOOK_EASE = 230;
/** 呼吸の既定値。1往復の時間（ミリ秒）と、胴体が縦に伸びる割合。 */
const BREATH_PERIOD = 3600;
const BREATH_AMOUNT = 0.015;
/** 揺れるパーツのばね。戻る強さと、揺れが収まる速さ。 */
const SWAY_STIFFNESS = 100;
const SWAY_DAMPING = 6;
/** 顔が動く速さに対して、揺れるパーツがどれだけ後ろへ残るか。 */
const SWAY_DRAG = 0.5;
/** つつきや切り替えの弾みで、揺れるパーツに与える勢い。 */
const SWAY_KICK = 25;

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v: number, limit = 1): number => Math.max(-limit, Math.min(limit, v));

/** 台本の指定とは別に、毎フレーム動かすレイヤーの状態。 */
interface Part {
  img: HTMLImageElement;
  depth: number;
  /** 呼吸で伸び縮みする胴体か。 */
  body: boolean;
  /** 基準点（リグの元サイズでのピクセル）。 */
  origin: readonly [number, number];
  sway: number;
  /** 弾みで倒れる向き。基準点が中心より左なら左（-1）、右なら右（1）。 */
  side: number;
  phase: number;
  angle: number;
  speed: number;
  shown: string;
}

function toTransform(pose: LayerPose | undefined): string {
  if (!pose) return '';
  const parts: string[] = [];
  if (pose.translate) parts.push(`translate(${pose.translate[0]}px, ${pose.translate[1]}px)`);
  if (pose.rotate) parts.push(`rotate(${pose.rotate}deg)`);
  if (pose.scale) parts.push(`scale(${pose.scale[0]}, ${pose.scale[1]})`);
  return parts.join(' ');
}

/** 画像を先に読んでおく。読めなくても止めない。 */
export function preload(url: string): Promise<void> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = img.onerror = () => resolve();
    img.src = url;
  });
}

/** パーツを重ねて表示するキャラクター。表情・ポーズ・口の形・見る先を受け取り、まばたき・呼吸・揺れ・つつきは自前で動かす。 */
export class Character {
  readonly el = document.createElement('div');
  /** 舞台上の位置（舞台座標）。記号演出の配置に使う。 */
  readonly box: Box;
  /** 顔の中心（舞台座標）。視線の起点で、相手がこちらを見るときの的にもなる。 */
  readonly faceCenter: readonly [number, number];
  /** 記号演出を出す位置（舞台座標、記号の中心）。 */
  readonly emoteAt: readonly [number, number];
  onPoke?: () => void;

  /** 台本や仕掛けで指定できる表情の名前（つつき専用の表情を除く）。 */
  get faceNames(): string[] {
    const poke = new Set(this.rig.poke?.faces ?? []);
    return Object.keys(this.rig.faces).filter((face) => !poke.has(face));
  }

  private readonly poseRoot = document.createElement('div');
  private readonly bump = document.createElement('div');
  private readonly layers = new Map<string, HTMLImageElement>();
  private readonly parts: Part[] = [];
  private lastKey = '';
  private lastFace = '';
  private lastPose = '';
  private lastNow = 0;
  private nextBlink = 0;
  private blinkAt = -Infinity;
  private blinkAgain = false;
  private mouthLevel = 0;
  private mouthAt = 0;
  private readonly look: [number, number] = [0, 0];
  private readonly swayPhase = Math.random() * 1000;
  private lastLookX = 0;
  /** 次のフレームで揺れるパーツに与える弾み（0 はなし、1 はつつき）。 */
  private kick = 0;
  private pokeUntil = 0;
  private pokeFace = '';

  /** slot は舞台上の枠（舞台座標）。縦横比を保ったまま収め、足元を枠の下端にそろえる。 */
  static async load(base: URL, slot: Box): Promise<Character> {
    const rig = (await (await fetch(new URL('rig.json', base))).json()) as Rig;
    const images = new Set<string>();
    for (const layer of rig.layers) if (layer.image) images.add(layer.image);
    for (const face of Object.values(rig.faces)) for (const image of Object.values(face)) images.add(image);
    for (const pose of Object.values(rig.poses)) for (const layer of Object.values(pose)) if (layer.image) images.add(layer.image);
    if (rig.talk) images.add(rig.talk.half).add(rig.talk.open);
    if (rig.blink) images.add(rig.blink.image);
    if (rig.blink?.half) images.add(rig.blink.half);
    await Promise.all([...images].map((image) => preload(new URL(image, base).href)));
    return new Character(rig, base, slot);
  }

  private constructor(
    private readonly rig: Rig,
    private readonly base: URL,
    slot: Box,
  ) {
    this.box = fitBox(slot, rig.width, rig.height);
    const scale = this.box.width / rig.width;
    const origin = rig.look?.origin ?? [0.5, 0.35];
    this.faceCenter = [this.box.left + this.box.width * origin[0], this.box.top + this.box.height * origin[1]];
    const emote = rig.emote ?? [0.85, 0.02];
    this.emoteAt = [this.box.left + this.box.width * emote[0], this.box.top + this.box.height * emote[1]];

    this.el.className = 'char';
    Object.assign(this.el.style, {
      left: `${this.box.left}px`,
      top: `${this.box.top}px`,
      width: `${this.box.width}px`,
      height: `${this.box.height}px`,
    });

    // 入れ子の順: 位置 > 元サイズへの拡縮 > 呼吸 > ポーズ全体の変形 > 切り替え時の弾み > レイヤー
    const native = document.createElement('div');
    native.className = 'char-native';
    Object.assign(native.style, { width: `${rig.width}px`, height: `${rig.height}px`, transform: `scale(${scale})` });
    const breath = document.createElement('div');
    // 胴体の指定がないリグは、全体をまとめて伸び縮みさせる。
    breath.className = rig.breath ? 'char-breath' : 'char-breath whole';
    this.poseRoot.className = 'char-pose';
    this.bump.className = 'char-bump';

    for (const layer of rig.layers) {
      const img = document.createElement('img');
      img.className = 'char-layer';
      img.alt = '';
      img.draggable = false;
      const at = layer.origin ?? [0.5, 0.5];
      if (layer.origin) img.style.transformOrigin = `${at[0] * 100}% ${at[1] * 100}%`;
      this.layers.set(layer.id, img);
      this.parts.push({
        img,
        depth: layer.depth ?? 0,
        body: rig.breath?.layers.includes(layer.id) ?? false,
        origin: [at[0] * rig.width, at[1] * rig.height],
        sway: layer.sway ?? 0,
        side: at[0] === 0.5 ? (Math.random() < 0.5 ? -1 : 1) : Math.sign(at[0] - 0.5),
        phase: this.parts.length * 1.3,
        angle: 0,
        speed: 0,
        shown: '',
      });
      this.bump.append(img);
    }
    this.poseRoot.append(this.bump);
    breath.append(this.poseRoot);
    native.append(breath);
    this.el.append(native);

    this.el.addEventListener('click', () => this.poke());
  }

  /** つつかれたときの反応。ぴょこっと伸びて、少しの間だけ表情を上書きする。番組の状態は変えない。 */
  poke(): void {
    const { faces = [], duration = 800 } = this.rig.poke ?? {};
    if (faces.length > 0) {
      this.pokeFace = faces[Math.floor(Math.random() * faces.length)];
      this.pokeUntil = performance.now() + duration;
    }
    // 足元を基準に、一瞬つぶれてから縦に伸び、行き過ぎて戻る。
    if (!reducedMotion.matches) this.bump.animate(
      [
        { transform: 'scale(1, 1)' },
        { transform: 'scale(1.1, 0.88)', offset: 0.18 },
        { transform: 'scale(0.9, 1.16)', offset: 0.45 },
        { transform: 'scale(1.04, 0.97)', offset: 0.72 },
        { transform: 'scale(1, 1)' },
      ],
      { duration: 520, easing: 'ease-out' },
    );
    this.kick = 1;
    this.onPoke?.();
  }

  render(state: CharacterState, now: number): void {
    const rig = this.rig;
    const face = now < this.pokeUntil ? this.pokeFace : state.face;
    const pose = Object.hasOwn(rig.poses, state.pose) ? rig.poses[state.pose] : {};
    const elapsed = this.lastNow ? Math.min(now - this.lastNow, 100) : 0;
    this.lastNow = now;

    // 口: 今の形を少し保ってから、閉じ↔半開き↔開きを1段ずつ動かす。
    const want = MOUTH_SHAPES.indexOf(state.mouth);
    if (want !== this.mouthLevel && now - this.mouthAt >= MOUTH_HOLD) {
      this.mouthLevel += Math.sign(want - this.mouthLevel);
      this.mouthAt = now;
    }
    const mouth = MOUTH_SHAPES[this.mouthLevel];

    // まばたき: 半目→閉じ→半目。半目の絵がなければ閉じだけ。ときどき二度まばたきする。
    if (now >= this.nextBlink) {
      const first = this.nextBlink === 0;
      if (!first) this.blinkAt = now;
      // 二度まばたきの直後は必ず間を空ける（三度以上は続けない）。
      this.blinkAgain = !first && !this.blinkAgain && Math.random() < DOUBLE_BLINK_CHANCE;
      this.nextBlink = now + (this.blinkAgain ? DOUBLE_BLINK_GAP : 2000 + Math.random() * 4000);
    }
    let eyelid: 'open' | 'half' | 'closed' = 'open';
    if (rig.blink && (!rig.blink.faces || rig.blink.faces.includes(face))) {
      const since = now - this.blinkAt;
      if (rig.blink.half) eyelid = since < 40 ? 'half' : since < 120 ? 'closed' : since < 170 ? 'half' : 'open';
      else if (since < 120) eyelid = 'closed';
    }

    // 台本の表情かポーズが変わった瞬間は、揺れるパーツにも弱い弾みを与える。
    // つつきの表情の出入りは数えない（つつきの伸びを、切り替えの弾みで打ち消さないため）。
    const changed = !!this.lastFace && (state.face !== this.lastFace || state.pose !== this.lastPose);
    if (changed) this.kick = Math.max(this.kick, 0.5);
    this.renderMotion(state.lookAt, pose, now, elapsed);

    const key = `${face}|${state.pose}|${mouth}|${eyelid}`;
    if (key === this.lastKey) return;
    this.lastKey = key;

    const faceImages = (Object.hasOwn(rig.faces, face) ? rig.faces[face] : rig.faces.neutral) ?? {};

    for (const layer of rig.layers) {
      let image = pose[layer.id]?.image ?? faceImages[layer.id] ?? layer.image;
      if (rig.talk && layer.id === rig.talk.layer && mouth !== 'closed') image = rig.talk[mouth];
      if (rig.blink && layer.id === rig.blink.layer && eyelid !== 'open') {
        image = eyelid === 'half' && rig.blink.half ? rig.blink.half : rig.blink.image;
      }

      const img = this.layers.get(layer.id)!;
      const url = image ? new URL(image, this.base).href : '';
      if (img.dataset.url !== url) {
        img.dataset.url = url;
        if (url) img.src = url;
        img.hidden = !url;
      }
      img.style.transform = toTransform(pose[layer.id]);
    }
    this.poseRoot.style.transform = toTransform(pose._root);

    // 表情かポーズが変わった瞬間だけ、小さく弾ませる。
    if (changed) {
      this.bump.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.05, 0.95)' }, { transform: 'scale(1)' }], {
        duration: 200,
        easing: 'ease-out',
      });
    }
    this.lastFace = state.face;
    this.lastPose = state.pose;
  }

  /**
   * 台本の指定とは別に、毎フレーム付ける動き。視線、呼吸、遅れて揺れるパーツの3つ。
   * ポーズの変形（transform）とは別の translate・rotate・scale プロパティに書くので、ポーズ切り替えの弾みと混ざらない。
   */
  private renderMotion(lookAt: readonly [number, number] | undefined, pose: Record<string, LayerPose>, now: number, elapsed: number): void {
    const rig = this.rig;
    const still = reducedMotion.matches;
    const seconds = elapsed / 1000;

    // 視線: 見る先へ少しずつ寄せる。奥行き（depth）の大きいレイヤーほど大きくずらして、顔が向いたように見せる。
    let x = 0;
    let y = 0;
    let lookSpeed = 0;
    const range = rig.look?.range;
    if (range) {
      let target: readonly [number, number] = [0, 0];
      if (!still) {
        target = lookAt
          ? [clamp((lookAt[0] - this.faceCenter[0]) / LOOK_REACH), clamp((lookAt[1] - this.faceCenter[1]) / LOOK_REACH)]
          : [Math.sin(now / 2300 + this.swayPhase) * 0.25, Math.sin(now / 3100 + this.swayPhase) * 0.15];
      }
      const ease = 1 - Math.exp(-elapsed / LOOK_EASE);
      this.look[0] += (target[0] - this.look[0]) * ease;
      this.look[1] += (target[1] - this.look[1]) * ease;
      // 左右を裏返すポーズでは、画面上の向きが合うように左右を入れ替える。
      const flip = (pose._root?.scale?.[0] ?? 1) < 0 ? -1 : 1;
      x = this.look[0] * range[0] * flip;
      y = this.look[1] * range[1];
      if (seconds > 0) lookSpeed = clamp((x - this.lastLookX) / range[0] / seconds, 6);
      this.lastLookX = x;
    }

    // 呼吸: 胴体だけが足元を基準に伸び縮みする。ほかのパーツは形を変えず、胴体に乗って上下する。
    let wide = 1;
    let tall = 1;
    let lift = 0;
    if (rig.breath && !still) {
      const inhale = (1 - Math.cos((now / (rig.breath.period ?? BREATH_PERIOD)) * 2 * Math.PI)) / 2;
      const amount = (rig.breath.amount ?? BREATH_AMOUNT) * inhale;
      tall = 1 + amount;
      wide = 1 + amount * 0.3;
      lift = (rig.height - rig.breath.ride) * amount;
    }

    const kick = this.kick;
    this.kick = 0;

    for (const part of this.parts) {
      let tx = x * part.depth;
      let ty = y * part.depth;
      let scale = '';
      if (part.body) {
        // scale は基準点を中心に効くので、足元の中央が動かないようにずらす。
        tx += (rig.width / 2 - part.origin[0]) * (1 - wide);
        ty += (rig.height - part.origin[1]) * (1 - tall);
        scale = `${wide.toFixed(4)} ${tall.toFixed(4)}`;
      } else {
        ty -= lift;
      }

      // 揺れ: 付け根を軸にしたばね。顔が動くと後ろへ残り、弾みを受けると倒れて、揺れながら戻る。
      let rotate = '';
      if (part.sway) {
        if (still) {
          part.angle = part.speed = 0;
        } else {
          const rest = part.sway * (0.5 * Math.sin(now / 1900 + part.phase) - SWAY_DRAG * lookSpeed);
          part.speed += kick * part.sway * SWAY_KICK * part.side;
          for (let left = seconds; left > 0; left -= 0.016) {
            const step = Math.min(left, 0.016);
            part.speed += (-SWAY_STIFFNESS * (part.angle - rest) - SWAY_DAMPING * part.speed) * step;
            part.angle = clamp(part.angle + part.speed * step, part.sway * 4);
          }
        }
        rotate = `${part.angle.toFixed(2)}deg`;
      }

      const shown = `${tx.toFixed(1)}px ${ty.toFixed(1)}px|${scale}|${rotate}`;
      if (shown === part.shown) continue;
      part.shown = shown;
      part.img.style.translate = `${tx.toFixed(1)}px ${ty.toFixed(1)}px`;
      if (scale) part.img.style.scale = scale;
      if (rotate) part.img.style.rotate = rotate;
    }
  }
}
