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
  emote?: (Seg & { who: Who; symbol: string })[];
  scene?: SceneSeg[];
  card?: CardSeg[];
}

export interface Episode {
  schema: number;
  date: string;
  title: string;
  duration: number;
  audio: string;
  characters: Record<Who, string>;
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
  /** 舞台（1000×1000）上の配置。cx は中心の x、bottom は足元の y。 */
  stage: { cx: number; bottom: number; height: number };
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
   * つつかれたときの反応。faces は表情の上書き、reactions は一枚絵（目と口も描き込んだ、キャンバス全体の画像）。
   * 両方を合わせた中から毎回ランダムに1つ選ぶ。一枚絵のあいだは、ほかのレイヤーを隠し、まばたきと口パクも止める。
   * duration は反応を見せるミリ秒（省略すると 800）。
   */
  poke?: { faces?: string[]; reactions?: string[]; duration?: number };
}
