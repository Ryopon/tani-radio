import { ProceduralBackground } from '../engine/background';
import type { SceneSpec } from '../engine/types';
import { safeUrl } from '../engine/ui';

/** /episodes.json の1回分。休止の日は title を持たない。 */
export interface EpisodeEntry {
  date: string;
  /** 回の番号（「第18回」）。休止の日は数えない。 */
  number?: number;
  title?: string;
  /** 長さ（秒）。 */
  duration?: number;
  /** サムネイルの画像（一覧からの相対URL）。背景シェーダから書き出した静止画を置く想定。 */
  thumbnail?: string;
  /** 回ごとの共有用の画像（一覧からの相対URL。tools/episode-og.mjs）。Worker がその回の URL の og:image にする。 */
  og?: string;
  /** その画像の代替テキスト（画像の中の文字）。Worker が og:image:alt にする。 */
  ogAlt?: string;
  /** 公開フラグ。false の回は一覧にも出さず、直接開いても見つからない扱いにする。 */
  public?: boolean;
  /** サムネイルの画像がないとき、この場面を背景シェーダでその場に描く。省くと日付の季節の朝・晴れ。 */
  scene?: SceneSpec;
}

/** 放送した回か（休止の日でない）。 */
export const aired = (entry: EpisodeEntry): entry is EpisodeEntry & { title: string } => !!entry.title;

/** 一覧を読み、非公開の回を除いて日付の古い順に並べる。 */
export async function loadEpisodes(url: URL): Promise<EpisodeEntry[]> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`episodes.json を読めませんでした（${response.status}）`);
  const list = (await response.json()) as EpisodeEntry[];
  return list.filter((entry) => entry.public !== false && /^\d{4}-\d{2}-\d{2}$/.test(entry.date)).sort((a, b) => a.date.localeCompare(b.date));
}

let renderer: ProceduralBackground | null | undefined;
const thumbnails = new Map<string, string>();

/** サムネイルのURL。画像がなければ背景シェーダで描く（WebGL が使えなければ undefined）。 */
export function thumbnailOf(entry: EpisodeEntry, listUrl: URL): string | undefined {
  if (entry.thumbnail) return safeUrl(entry.thumbnail, listUrl) ?? undefined;
  const spec: SceneSpec = entry.scene ?? { kind: 'valley' };
  const key = `${entry.date}|${JSON.stringify(spec)}`;
  const cached = thumbnails.get(key);
  if (cached) return cached;
  renderer ??= ProceduralBackground.create() ?? null;
  if (!renderer || renderer.lost) return undefined;
  const url = renderer.snapshot(spec, entry.date, 320, 180);
  thumbnails.set(key, url);
  return url;
}
