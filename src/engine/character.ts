import type { LayerPose, MouthShape, Rig } from './types';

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

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v: number): number => Math.max(-1, Math.min(1, v));

function toTransform(pose: LayerPose | undefined): string {
  if (!pose) return '';
  const parts: string[] = [];
  if (pose.translate) parts.push(`translate(${pose.translate[0]}px, ${pose.translate[1]}px)`);
  if (pose.rotate) parts.push(`rotate(${pose.rotate}deg)`);
  if (pose.scale) parts.push(`scale(${pose.scale[0]}, ${pose.scale[1]})`);
  return parts.join(' ');
}

function preload(url: string): Promise<void> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = img.onerror = () => resolve();
    img.src = url;
  });
}

/** パーツを重ねて表示するキャラクター。表情・ポーズ・口の形・見る先を受け取り、まばたきとつつきは自前で動かす。 */
export class Character {
  readonly el = document.createElement('div');
  /** 舞台上の位置（舞台座標）。記号演出の配置に使う。 */
  readonly box: { left: number; top: number; width: number; height: number };
  /** 顔の中心（舞台座標）。視線の起点で、相手がこちらを見るときの的にもなる。 */
  readonly faceCenter: readonly [number, number];
  onPoke?: () => void;

  private readonly poseRoot = document.createElement('div');
  private readonly bump = document.createElement('div');
  private readonly layers = new Map<string, HTMLImageElement>();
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
  private shownLook = '';
  private pokeUntil = 0;
  private pokeFace = '';

  static async load(base: URL): Promise<Character> {
    const rig = (await (await fetch(new URL('rig.json', base))).json()) as Rig;
    const images = new Set<string>();
    for (const layer of rig.layers) if (layer.image) images.add(layer.image);
    for (const face of Object.values(rig.faces)) for (const image of Object.values(face)) images.add(image);
    for (const pose of Object.values(rig.poses)) for (const layer of Object.values(pose)) if (layer.image) images.add(layer.image);
    if (rig.talk) images.add(rig.talk.half).add(rig.talk.open);
    if (rig.blink) images.add(rig.blink.image);
    if (rig.blink?.half) images.add(rig.blink.half);
    await Promise.all([...images].map((image) => preload(new URL(image, base).href)));
    return new Character(rig, base);
  }

  private constructor(
    private readonly rig: Rig,
    private readonly base: URL,
  ) {
    const scale = rig.stage.height / rig.height;
    const width = rig.width * scale;
    this.box = { left: rig.stage.cx - width / 2, top: rig.stage.bottom - rig.stage.height, width, height: rig.stage.height };
    const origin = rig.look?.origin ?? [0.5, 0.35];
    this.faceCenter = [this.box.left + this.box.width * origin[0], this.box.top + this.box.height * origin[1]];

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
    breath.className = 'char-breath';
    this.poseRoot.className = 'char-pose';
    this.bump.className = 'char-bump';

    for (const layer of rig.layers) {
      const img = document.createElement('img');
      img.className = 'char-layer';
      img.alt = '';
      img.draggable = false;
      if (layer.origin) img.style.transformOrigin = `${layer.origin[0] * 100}% ${layer.origin[1] * 100}%`;
      this.layers.set(layer.id, img);
      this.bump.append(img);
    }
    this.poseRoot.append(this.bump);
    breath.append(this.poseRoot);
    native.append(breath);
    this.el.append(native);

    this.el.addEventListener('click', () => this.poke());
  }

  /** つつかれたときの反応。番組の状態は変えず、少しの間だけ表情を上書きする。 */
  poke(): void {
    const faces = this.rig.poke?.faces ?? [];
    if (faces.length > 0) {
      this.pokeFace = faces[Math.floor(Math.random() * faces.length)];
      this.pokeUntil = performance.now() + 800;
    }
    this.bump.animate(
      [{ transform: 'translateY(0)' }, { transform: 'translateY(-7%) scale(1.03, 0.97)' }, { transform: 'translateY(0)' }],
      { duration: 380, easing: 'ease-out' },
    );
    this.onPoke?.();
  }

  render(state: CharacterState, now: number): void {
    const rig = this.rig;
    const face = now < this.pokeUntil ? this.pokeFace : state.face;
    const pose = rig.poses[state.pose] ?? {};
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

    this.renderLook(state.lookAt, pose, now, elapsed);

    const key = `${face}|${state.pose}|${mouth}|${eyelid}`;
    if (key === this.lastKey) return;
    this.lastKey = key;

    const faceImages = rig.faces[face] ?? rig.faces.neutral ?? {};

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
    if (this.lastFace && (face !== this.lastFace || state.pose !== this.lastPose)) {
      this.bump.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.05, 0.95)' }, { transform: 'scale(1)' }], {
        duration: 200,
        easing: 'ease-out',
      });
    }
    this.lastFace = face;
    this.lastPose = state.pose;
  }

  /**
   * 視線。見る先へ少しずつ寄せ、奥行き（depth）の大きいレイヤーほど大きくずらして、顔が向いたように見せる。
   * ポーズの変形（transform）とは別の translate プロパティに書くので、ポーズ切り替えの弾みと混ざらない。
   */
  private renderLook(lookAt: readonly [number, number] | undefined, pose: Record<string, LayerPose>, now: number, elapsed: number): void {
    const range = this.rig.look?.range;
    if (!range) return;

    let target: readonly [number, number] = [0, 0];
    if (!reducedMotion.matches) {
      target = lookAt
        ? [clamp((lookAt[0] - this.faceCenter[0]) / LOOK_REACH), clamp((lookAt[1] - this.faceCenter[1]) / LOOK_REACH)]
        : [Math.sin(now / 2300 + this.swayPhase) * 0.25, Math.sin(now / 3100 + this.swayPhase) * 0.15];
    }
    const ease = 1 - Math.exp(-elapsed / LOOK_EASE);
    this.look[0] += (target[0] - this.look[0]) * ease;
    this.look[1] += (target[1] - this.look[1]) * ease;

    // 左右を裏返すポーズでは、画面上の向きが合うように左右を入れ替える。
    const flip = (pose._root?.scale?.[0] ?? 1) < 0 ? -1 : 1;
    const x = this.look[0] * range[0] * flip;
    const y = this.look[1] * range[1];
    const shown = `${x.toFixed(1)},${y.toFixed(1)}`;
    if (shown === this.shownLook) return;
    this.shownLook = shown;
    for (const layer of this.rig.layers) {
      if (!layer.depth) continue;
      this.layers.get(layer.id)!.style.translate = `${(x * layer.depth).toFixed(2)}px ${(y * layer.depth).toFixed(2)}px`;
    }
  }
}
