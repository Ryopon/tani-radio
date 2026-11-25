import type { Seg } from './timeline';

export type Who = 'ryopon' | 'mui';
export type MouthShape = 'closed' | 'half' | 'open';

export interface ChapterItem {
  title: string;
  start: number;
}

export interface Chapter {
  id: string;
  title: string;
  /** 進み具合のバーと話題の帯に出す短い名前（OP、ニュース、雑学など）。省くと id から決め、それもなければ title。 */
  short?: string;
  start: number;
  items?: ChapterItem[];
}

export interface SubtitleSeg extends Seg {
  who: Who;
  text: string;
}

export interface CardSeg extends Seg {
  kind: string;
  title: string;
  body: string;
  image: string | null;
  source?: { name: string; url: string };
}

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

/**
 * エンジンが WebGL で描く背景の指定。台本で選ぶのはこの値だけで、絵そのものはエンジンの版に含まれる。
 * season を省くと、その回の日付の季節になる。
 */
export interface SceneSpec {
  kind: 'valley';
  season?: Season;
  time?: 'morning' | 'noon' | 'evening';
  weather?: 'clear' | 'cloudy' | 'rain' | 'snow';
}

/**
 * 背景の区間。procedural があればそれを描き、WebGL が使えないときは background の静止画を使う。
 * どちらか一方だけでもよい。
 */
export interface SceneSeg extends Seg {
  background?: string;
  procedural?: SceneSpec;
}

export interface Tracks {
  subtitle?: SubtitleSeg[];
  ryoponMouth?: (Seg & { shape: MouthShape })[];
  ryoponFace?: (Seg & { face: string })[];
  ryoponPose?: (Seg & { pose: string })[];
  muiFace?: (Seg & { face: string })[];
  muiPose?: (Seg & { pose: string })[];
  /** 記号演出。symbol は記号名（exclaim、question など。一覧は tasks/04-poses.md）。 */
  emote?: (Seg & { who: Who; symbol: string })[];
  scene?: SceneSeg[];
  card?: CardSeg[];
  /** その回だけの仕掛け（src/engine/custom.ts）。 */
  custom?: CustomSeg[];
  /** 小物（src/engine/props.ts）。 */
  prop?: PropSeg[];
}

/**
 * 小物の区間（docs/props.md）。images はその回のフォルダの img/ の画像。
 * kind が roam（動く小物）なら、images は2コマで、area（範囲の名前）の中を動き回る。
 * toggle（静かな小物）なら、images は2つの状態で、spot（置き場所の名前）に置く。絵が1枚のときは flip で2つ目の状態を作る。
 * size は幅（舞台座標）で、省くと範囲や置き場所の既定の幅。
 */
export interface PropSeg extends Seg {
  id: string;
  kind: 'roam' | 'toggle';
  images: string[];
  area?: string;
  spot?: string;
  flip?: 'rotate' | 'mirror';
  size?: number;
}

/**
 * その回だけの仕掛けの区間。module は回のフォルダの custom/*.js、images は仕掛けが使う回のフォルダの img/ の画像。
 * rect は枠の位置（舞台座標の [x, y, 幅, 高さ]、省くと舞台全体）。interactive が true のときだけ枠がタップを受ける。
 */
export interface CustomSeg extends Seg {
  module: string;
  images?: string[];
  rect?: [number, number, number, number];
  interactive?: boolean;
}

export interface Episode {
  schema: number;
  /** この回を再生するエンジン（/engine/<ハッシュ>/）。固定する前に公開した回にはない（殻が LEGACY_ENGINE で再生する）。 */
  engine?: string;
  date: string;
  /** 回の番号（「第18回」）。休止の日は数えない。 */
  number?: number;
  title: string;
  duration: number;
  audio: string;
  characters: Record<Who, string>;
  /** 記号演出の素材のフォルダ。emotes.json（記号名 → 画像）を置く。なければ記号を文字で出す。 */
  emotes?: string;
  chapters: Chapter[];
  tracks: Tracks;
  sources?: { title: string; name: string; url: string }[];
  credits?: string[];
}

/** レイヤーにかける変形。単位はリグの元サイズでのピクセルと度。 */
export interface LayerPose {
  image?: string;
  rotate?: number;
  scale?: [number, number];
  translate?: [number, number];
}

export interface Rig {
  width: number;
  height: number;
  /**
   * 古い配置の指定。今は使わない。舞台での位置は画面の設計（docs/ui-design.md の「舞台の配置」）で決まっていて、
   * エンジンが ryopon を左、mui を右の枠に、縦横比を保って足元をそろえて収める。
   */
  stage?: { cx: number; bottom: number; height: number };
  /**
   * 下から順に重ねる。全レイヤーの画像はキャンバス全体と同じサイズで書き出す。
   * depth は視線でずれる割合。0（省略）は動かず、1 は look.range いっぱいに動く。負の値は逆へ動く（頭の後ろにあるもの）。
   * sway は揺れやすさ（度）。origin を付け根にして、顔の動き・切り替えの弾み・つつきに遅れて揺れる。耳や髪に付ける。
   */
  layers: { id: string; image?: string; origin?: [number, number]; depth?: number; sway?: number }[];
  /** 表情名 → レイヤーID → 画像 */
  faces: Record<string, Record<string, string>>;
  talk?: { layer: string; half: string; open: string };
  /** image は閉じた目。half（半目）があると、半目→閉じ→半目の順に出す。 */
  blink?: { layer: string; image: string; half?: string; faces?: string[] };
  /**
   * 視線。range は depth 1 のレイヤーが動く最大幅（リグの元サイズでのピクセル、[横, 縦]）。
   * origin は顔の中心（キャンバスに対する割合）で、省略すると [0.5, 0.35]。
   */
  look?: { range: [number, number]; origin?: [number, number] };
  /**
   * 呼吸。layers に挙げたレイヤー（胴体）だけが、足元を基準に伸び縮みする。
   * ほかのレイヤーは形を変えず、ride の高さ（リグの元サイズでの y）で胴体に乗っているものとして上下する。
   * amount は胴体が縦に伸びる割合（省略すると 0.015）、period は1往復のミリ秒（省略すると 3600）。
   * breath がないリグは、全体をまとめて伸び縮みさせる。
   */
  breath?: { layers: string[]; ride: number; amount?: number; period?: number };
  /** ポーズ名 → レイヤーID（全体は "_root"）→ 変形 */
  poses: Record<string, Record<string, LayerPose>>;
  /**
   * つつかれたときの反応。足元を基準にぴょこっと伸び、faces からランダムに選んだ表情を duration ミリ秒（省略すると 800）だけ出す。
   * 表情の画像は faces に、ほかの表情と同じ形で入れる。
   */
  poke?: { faces?: string[]; duration?: number };
  /** 記号演出を出す位置（記号の中心、キャンバスに対する割合）。省略すると [0.85, 0.02]。 */
  emote?: [number, number];
}
